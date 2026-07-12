import Database from 'better-sqlite3';
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  setLogLevel, 
  onSnapshot,
  writeBatch,
  getDocs
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import fs from 'fs';

let rawDb: Database.Database;

function deleteDatabaseFiles() {
  const filesToDelete = ['database.sqlite', 'database.sqlite-journal', 'database.sqlite-wal', 'database.sqlite-shm'];
  for (const file of filesToDelete) {
    try {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
        console.log(`Deleted SQLite file: ${file}`);
      }
    } catch (err) {
      console.error(`Failed to delete cache file ${file}:`, err);
    }
  }
}

function connectRawDb() {
  try {
    rawDb = new Database('database.sqlite');
    rawDb.pragma('foreign_keys = ON');
  } catch (err: any) {
    console.error("Failed to connect to SQLite database. Checking for corruption...", err);
    const errMsg = String(err?.message || err).toLowerCase();
    if (errMsg.includes("malformed") || errMsg.includes("unsupported file format") || errMsg.includes("unsupported")) {
      console.warn("Detected corrupted or unsupported SQLite file on startup! Deleting and recreating...");
      deleteDatabaseFiles();
      rawDb = new Database('database.sqlite');
      rawDb.pragma('foreign_keys = ON');
    } else {
      throw err;
    }
  }
}

function handleDatabaseCorruption(err: any): boolean {
  const errMsg = String(err?.message || err).toLowerCase();
  if (
    errMsg.includes("malformed") || 
    errMsg.includes("database disk image is malformed") || 
    errMsg.includes("unsupported file format") || 
    errMsg.includes("unsupported")
  ) {
    console.error("⚠️ CRITICAL: SQLite database disk image is malformed or unsupported! Attempting self-healing recovery...", err);
    try {
      rawDb.close();
    } catch (closeErr) {
      console.error("Error closing corrupted database:", closeErr);
    }

    deleteDatabaseFiles();

    try {
      connectRawDb();
      console.log("Successfully recreated fresh SQLite database in self-healing.");
      
      console.log("Triggering initDb() to rebuild database schema and restore data from Firestore...");
      initDb().then(() => {
        console.log("Database schema successfully restored from Firestore during self-healing!");
      }).catch(initErr => {
        console.error("Failed to re-initialize SQLite schema during self-healing:", initErr);
      });
      
      return true;
    } catch (recreateErr) {
      console.error("Critical failure during database self-healing recreation:", recreateErr);
    }
  }
  return false;
}

// Initial connection
connectRawDb();

// Initialize persistent local SQLite database cache.
// It uses a local file as a micro-cached fast localized query engine, synced to Firestore in background.
const db = new Proxy({}, {
  get(target, prop, receiver) {
    const value = Reflect.get(rawDb, prop, rawDb);
    if (typeof value === 'function') {
      return function(this: any, ...args: any[]) {
        try {
          const res = value.apply(rawDb, args);
          if (typeof res === 'function') {
            return function(this: any, ...funcArgs: any[]) {
              try {
                return res.apply(this, funcArgs);
              } catch (innerErr: any) {
                if (handleDatabaseCorruption(innerErr)) {
                  const newTxCreator = Reflect.get(rawDb, prop, rawDb);
                  const newTx = newTxCreator.apply(rawDb, args);
                  return newTx.apply(this, funcArgs);
                }
                throw innerErr;
              }
            };
          }
          return res;
        } catch (err: any) {
          if (handleDatabaseCorruption(err)) {
            const newValue = Reflect.get(rawDb, prop, rawDb);
            if (typeof newValue === 'function') {
              return newValue.apply(rawDb, args);
            }
          }
          throw err;
        }
      };
    }
    return value;
  },
  set(target, prop, value, receiver) {
    return Reflect.set(rawDb, prop, value, rawDb);
  }
}) as any;

// Initialize Firebase SDK
const firebaseApp = initializeApp(firebaseConfig);

// Set Firestore log level to 'error' to avoid verbose connection/stream warning messages
setLogLevel("error");

const firestoreDb = getFirestore(firebaseApp, (firebaseConfig as any).firestoreDatabaseId);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Flag to disable up-syncing to Firestore during initial data pre-loading or backup imports
let isPreloading = false;

export function setIsPreloading(state: boolean) {
  isPreloading = state;
  try {
    db.prepare("UPDATE _sync_state SET disabled = ?").run(state ? 1 : 0);
  } catch (err) {
    // Might fail during initial database setup, which is fine
  }
}

// Track table sync states
export const preloadedTables = new Set<string>();

const monitoredTables = [
  "usuarios_sistema",
  "configuracao_relatorios_email",
  "destinatarios_relatorios_email",
  "relatorios_enviados_log",
  "viagens",
  "viagens_excluidas",
  "produtos",
  "motoristas",
  "clientes",
  "contatos_cliente",
  "tarifas_br",
  "faturas_receber",
  "viagem_historico",
  "historico_status",
  "infracoes",
  "alertas",
  "grupos_economicos",
  "filiais"
];

/**
 * Triggers background synchronization of all table items as SAVE operations.
 * Maintained for backward compatibility (e.g., used during backup restores).
 */
export function triggerTableSync(tableName: string) {
  try {
    const rows = db.prepare(`SELECT id FROM ${tableName}`).all() as { id: any }[];
    db.transaction(() => {
      for (const row of rows) {
        db.prepare(`
          INSERT OR REPLACE INTO _sync_queue (table_name, record_id, operation) 
          VALUES (?, ?, 'SAVE')
        `).run(tableName, String(row.id));
      }
    })();
    console.log(`[Firebase Compatibility Sync] Queued full table sync for "${tableName}" (${rows.length} rows).`);
  } catch (err) {
    console.error(`[Firebase Compatibility Sync Error] Failed queueing table sync for "${tableName}":`, err);
  }
}

// Schema cache to filter out non-existent columns during snapshot sync
const tableColumnsCache: Record<string, string[]> = {};

function getValidColumnsForTable(tableName: string): string[] {
  if (!tableColumnsCache[tableName]) {
    try {
      const info = db.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string }[];
      tableColumnsCache[tableName] = info.map(col => col.name);
    } catch (err) {
      console.error(`[Schema Error] Failed fetching columns for table ${tableName}:`, err);
      return [];
    }
  }
  return tableColumnsCache[tableName];
}

/**
 * Subscribes to all monitored collections in Firestore in parallel.
 * This establishes real-time synchronization from Firestore back down to the local SQLite database.
 * The promise resolves when the initial snapshot for all tables has loaded and populated the RAM DB.
 */
async function subscribeToFirestore() {
  console.log("[Firebase Replicator] Initializing real-time Firestore subscriptions in parallel...");
  
  const promises = monitoredTables.map((tableName) => {
    return new Promise<void>((resolve) => {
      let isFirst = true;
      const colRef = collection(firestoreDb, tableName);
      
      onSnapshot(colRef, (snapshot) => {
        // Temporarily disable SQLite-to-Firestore triggers during replication writes
        db.prepare("UPDATE _sync_state SET disabled = 1").run();
        // Disable foreign keys temporarily during replication writes to avoid parallel out-of-order reference checks failing
        db.pragma('foreign_keys = OFF');
        
        try {
          db.transaction(() => {
            snapshot.docChanges().forEach((change) => {
              const docId = change.doc.id;
              const data = change.doc.data();
              
              if (change.type === "added" || change.type === "modified") {
                const validCols = getValidColumnsForTable(tableName);
                if (validCols.length === 0) return;

                // Build a clean dictionary with only valid columns that exist in target SQLite table layout
                const cleanDataObj: Record<string, any> = {};
                
                // Ensure 'id' is mapped and converted back to standard numeric ID if applicable
                const numericDocId = isNaN(Number(docId)) ? docId : Number(docId);
                cleanDataObj.id = data.hasOwnProperty("id") ? data.id : numericDocId;

                for (const col of validCols) {
                  if (col === "id") continue;
                  if (data.hasOwnProperty(col)) {
                    const val = data[col];
                    if (typeof val === 'object' && val !== null) {
                      cleanDataObj[col] = JSON.stringify(val);
                    } else {
                      cleanDataObj[col] = val;
                    }
                  }
                }

                const columns = Object.keys(cleanDataObj);
                if (columns.length > 0) {
                  const placeholders = columns.map(() => "?").join(", ");
                  const updateString = columns.filter(col => col !== "id").map(col => `${col} = excluded.${col}`).join(", ");
                  
                  // Use robust ON CONFLICT DO UPDATE syntax to avoid clearing unspecified non-mutated columns to NULL
                  const sql = updateString
                    ? `INSERT INTO ${tableName} (${columns.join(", ")}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updateString}`
                    : `INSERT OR IGNORE INTO ${tableName} (${columns.join(", ")}) VALUES (${placeholders})`;
                  
                  const values = columns.map(col => cleanDataObj[col]);
                  try {
                    db.prepare(sql).run(...values);
                  } catch (err) {
                    console.error(`[Replicator Error] Failed updating SQLite table "${tableName}" doc "${docId}":`, err);
                  }
                }
              } else if (change.type === "removed") {
                const numericDocId = isNaN(Number(docId)) ? null : Number(docId);
                try {
                  if (numericDocId !== null) {
                    db.prepare(`DELETE FROM ${tableName} WHERE id = ? OR id = ?`).run(numericDocId, docId);
                  } else {
                    db.prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(docId);
                  }
                } catch (err) {
                  console.error(`[Replicator Error] Failed deleting row from SQLite table "${tableName}" doc "${docId}":`, err);
                }
              }
            });
          })();
          
          if (isFirst) {
            console.log(`[Firebase Replicator] Table "${tableName}" preloaded successfully: ${snapshot.size} records.`);
          }
          preloadedTables.add(tableName);
        } catch (err) {
          console.error(`[Replicator Error] Critical error processing sync changes for "${tableName}":`, err);
        } finally {
          // Re-enable foreign keys and local triggers
          db.pragma('foreign_keys = ON');
          db.prepare("UPDATE _sync_state SET disabled = 0").run();
        }
        
        if (isFirst) {
          isFirst = false;
          resolve();
        }
      }, (error) => {
        console.error(`[Replicator Error] Firestore subscription error for "${tableName}":`, error);
        if (isFirst) {
          isFirst = false;
          resolve(); // Resolve on error so startup isn't blocked completely
        }
      });
    });
  });
  
  await Promise.all(promises);
  console.log("[Firebase Replicator] All tables synchronized and listening for live updates!");
}

/**
 * Clears selected Firestore collections securely in atomic chunks of 500 documents.
 * This ensures resets or backup restorations wipe outdated Firestore data completely
 * before loading clean records, avoiding obsolete record reappearances or merges across multi-user devices.
 */
export async function clearFirestoreCollections(tables: string[]) {
  console.log(`[Firebase Cleanup] Clearing Firestore collections: ${tables.join(", ")}...`);
  for (const table of tables) {
    try {
      const colRef = collection(firestoreDb, table);
      const snapshot = await getDocs(colRef);
      if (snapshot.size === 0) {
        console.log(`[Firebase Cleanup] Collection "${table}" is already empty.`);
        continue;
      }
      
      let batch = writeBatch(firestoreDb);
      let count = 0;
      
      for (const snapshotDoc of snapshot.docs) {
        batch.delete(snapshotDoc.ref);
        count++;
        if (count >= 500) {
          await batch.commit();
          batch = writeBatch(firestoreDb);
          count = 0;
        }
      }
      if (count > 0) {
        await batch.commit();
      }
      console.log(`[Firebase Cleanup] Successfully cleared all ${snapshot.size} docs from live collection "${table}".`);
    } catch (err) {
      console.error(`[Firebase Cleanup Error] Failed to clear collection "${table}":`, err);
    }
  }
}

/**
 * Initializes and increments SQLite's internal autoincrement sequence counters.
 * Setting the starting sequence to Date.now() ensures that separate container
 * instances/sessions generate globally unique, non-colliding integer IDs.
 */
function randomizeSequences() {
  const timestampPrefix = Date.now();
  console.log(`[Sequence Setup] Initializing SQLite sequences to prevent conflicts (base prefix: ${timestampPrefix})...`);
  
  for (const table of monitoredTables) {
    try {
      // Find current max ID in table
      const row = db.prepare(`SELECT MAX(id) as maxId FROM ${table}`).get() as { maxId: number | null };
      const currentMax = row?.maxId || 0;
      
      // Sequence must always be higher than existing rows and unique to this container's startup millisecond
      const startSeq = Math.max(currentMax, timestampPrefix);
      
      db.prepare(`INSERT OR REPLACE INTO sqlite_sequence (name, seq) VALUES (?, ?)`).run(table, startSeq);
    } catch (e) {
      console.error(`[Sequence Setup Error] Failed to set sequence for table "${table}":`, e);
    }
  }
}

export let firestoreQuotaExceeded = false;
let syncWorkerDelayUntil = 0;
let isProcessingQueue = false;

export function getSyncStatus() {
  let pendingCount = 0;
  try {
    const row = db.prepare("SELECT COUNT(*) as count FROM _sync_queue").get() as { count: number };
    pendingCount = row?.count || 0;
  } catch (err) {}
  return {
    quotaExceeded: firestoreQuotaExceeded,
    pendingCount,
    delayUntil: syncWorkerDelayUntil
  };
}

/**
 * Periodically processes the SQLite-to-Firestore replication queue.
 * Performs fine-grained incremental updates on a tiny set of mutations.
 */
async function processSyncQueue() {
  if (isProcessingQueue) return;
  if (Date.now() < syncWorkerDelayUntil) return;
  isProcessingQueue = true;
  
  try {
    const pendingList = db.prepare("SELECT * FROM _sync_queue WHERE retry_count < 5 ORDER BY id ASC LIMIT 50").all() as any[];
    if (pendingList.length === 0) {
      isProcessingQueue = false;
      return;
    }
    
    for (const item of pendingList) {
      const { id, table_name, record_id, operation } = item;
      
      try {
        if (operation === 'SAVE') {
          // Robust query handling to fetch by either numeric or text ID to prevent mismatch skipping the save
          const numericId = isNaN(Number(record_id)) ? null : Number(record_id);
          const row = numericId !== null
            ? (db.prepare(`SELECT * FROM ${table_name} WHERE id = ?`).get(numericId) || db.prepare(`SELECT * FROM ${table_name} WHERE id = ?`).get(record_id))
            : db.prepare(`SELECT * FROM ${table_name} WHERE id = ?`).get(record_id);
            
          if (row) {
            // Clean payload
            const cleanData: any = {};
            for (const [key, val] of Object.entries(row)) {
              if (val !== undefined && val !== null) {
                let parsedVal = val;
                if (typeof val === 'string' && (val.startsWith('[') || val.startsWith('{'))) {
                  try {
                    parsedVal = JSON.parse(val);
                  } catch (e) {
                    // keep as is
                  }
                }
                cleanData[key] = parsedVal;
              }
            }
            // Upload to Firestore
            await setDoc(doc(firestoreDb, table_name, record_id), cleanData);
          }
        } else if (operation === 'DELETE') {
          // Deleting from Firestore
          await deleteDoc(doc(firestoreDb, table_name, record_id));
        }
        
        // Remove completed item from queue
        db.prepare("DELETE FROM _sync_queue WHERE id = ?").run(id);

        if (firestoreQuotaExceeded) {
          firestoreQuotaExceeded = false;
          console.log(`[Firebase Sync] Cloud synchronization resumed successfully!`);
        }
      } catch (err: any) {
        const errMsg = String(err.message || err);
        console.error(`[Sync Worker Error] Failed processing queue ID ${id} (${table_name}:${record_id}):`, errMsg);
        
        const isQuotaError = errMsg.includes("resource-exhausted") || 
                           errMsg.includes("RESOURCE_EXHAUSTED") || 
                           errMsg.includes("quota") || 
                           errMsg.includes("Quota");

        if (isQuotaError) {
          firestoreQuotaExceeded = true;
          // Pause execution of sync queue for 5 minutes (300,000 ms) to avoid tight hitting the API when quota is exhausted
          syncWorkerDelayUntil = Date.now() + 5 * 60 * 1000;
          console.warn(`[Firebase Sync] Firestore Daily Free Tier Quota has been reached/exceeded. Pausing cloud synchronization for 5 minutes.`);
          // Break the loop so we retry this same item when the limit is relaxed
          break;
        } else {
          // Increment retry count for non-quota errors (e.g., permission-denied or schema validation error)
          // This keeps a single malformed/unauthorized document write from blocking all other sync operations forever!
          db.prepare("UPDATE _sync_queue SET retry_count = retry_count + 1 WHERE id = ?").run(id);
          
          console.warn(`[Sync Worker Warning] Incremented retry count for queue item ${id}. It will be skipped after 5 persistent failures.`);
          
          // Back off briefly for 5 seconds for normal transients
          syncWorkerDelayUntil = Date.now() + 5 * 1000;
          
          const checkRow = db.prepare("SELECT retry_count FROM _sync_queue WHERE id = ?").get(id) as { retry_count: number } | undefined;
          if (checkRow && checkRow.retry_count >= 5) {
            console.error(`[Sync Worker Permanent Failure] Skipping and deleting queue item ID ${id} (${table_name}:${record_id}) after 5 failed attempts.`);
            db.prepare("DELETE FROM _sync_queue WHERE id = ?").run(id);
          }
          
          // Do not break the loop; continue with the other items in the queue so one failure doesn't block the rest!
        }
      }
    }
  } catch (err) {
    console.error("[Sync Worker Error] Failure in sync queue worker:", err);
  } finally {
    isProcessingQueue = false;
  }
}

// Start recurring sync worker at 1 second intervals
setInterval(processSyncQueue, 1000);

export async function initDb() {
  // 1. Create schemas inside the in-memory SQLite database
  db.exec(`
    CREATE TABLE IF NOT EXISTS viagens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data_nf DATE NOT NULL,
      nota_fiscal VARCHAR(50),
      cte INTEGER,
      chave_cte VARCHAR(100),
      parent_cte_id INTEGER REFERENCES viagens(id) ON DELETE SET NULL,
      status VARCHAR(50) DEFAULT 'PENDENTE',
      motorista_id INTEGER REFERENCES motoristas(id),
      cm VARCHAR(20),
      placas_carretas VARCHAR(50),
      cliente_id INTEGER REFERENCES clientes(id),
      coleta VARCHAR(100),
      destino VARCHAR(100),
      produto VARCHAR(50),
      quantidade DECIMAL(10,3),
      tarifa_m3 DECIMAL(10,4),
      frete DECIMAL(12,4),
      icms DECIMAL(12,4),
      total DECIMAL(12,4),
      percentual_icms DECIMAL(5,4),
      filial VARCHAR(20),
      ref_mes VARCHAR(30),
      vencimento DATE,
      data_emissao_cte DATE,
      data_recebimento DATE,
      data_pagamento DATE,
      previsao_antecipada DATE,
      observacoes TEXT,
      antecipado INTEGER DEFAULT 0,
      banco_antecipacao VARCHAR(100),
      taxa_banco DECIMAL(5,2),
      data_antecipacao DATE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS viagens_excluidas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      viagem_original_id INTEGER,
      nota_fiscal VARCHAR(50),
      cte INTEGER,
      motorista_nome VARCHAR(100),
      cliente_nome VARCHAR(150),
      valor_total DECIMAL(12,4),
      motivo TEXT NOT NULL,
      data_exclusao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      dados_completos TEXT
    );

    CREATE TABLE IF NOT EXISTS produtos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(100) NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS filiais (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(100) NOT NULL UNIQUE,
      ativo BOOLEAN DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS motoristas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(100) NOT NULL UNIQUE,
      cm VARCHAR(20),
      placas_carretas VARCHAR(50),
      filial VARCHAR(50) DEFAULT 'WORK-ES',
      ativo BOOLEAN DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      razao_social VARCHAR(150) NOT NULL,
      cnpj VARCHAR(18),
      filial VARCHAR(100),
      dias_vencimento INTEGER,
      tipo_vencimento VARCHAR(20) DEFAULT "DIAS",
      quinzena_dia_15 INTEGER,
      quinzena_dia_31 INTEGER,
      pagamento_quinzenal INTEGER DEFAULT 0,
      personalizado_inicio INTEGER,
      personalizado_fim INTEGER,
      personalizado_vencimento INTEGER,
      regras_personalizadas TEXT,
      vencimento_igual_previsao INTEGER DEFAULT 0,
      ativo BOOLEAN DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS contatos_cliente (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER REFERENCES clientes(id) ON DELETE CASCADE,
      nome VARCHAR(100),
      email VARCHAR(150)
    );

    CREATE TABLE IF NOT EXISTS tarifas_br (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      versao VARCHAR(20),
      origem_codigo VARCHAR(20),
      origem_municipio VARCHAR(100),
      destino_codigo VARCHAR(20),
      destino_sigla VARCHAR(20),
      tarifa DECIMAL(10,2),
      estado_de CHAR(2),
      estado_para CHAR(2),
      tipo_operacao VARCHAR(30),
      vigente BOOLEAN DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS faturas_receber (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente VARCHAR(150),
      fatura VARCHAR(50),
      valor DECIMAL(12,2),
      vencimento DATE,
      pago DECIMAL(12,2) DEFAULT 0,
      observacao TEXT,
      status_fatura INTEGER DEFAULT 1,
      mes_ref VARCHAR(20)
    );

    CREATE TABLE IF NOT EXISTS viagem_historico (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      viagem_id INTEGER REFERENCES viagens(id) ON DELETE CASCADE,
      motivo TEXT NOT NULL,
      detalhes TEXT,
      data_alteracao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS historico_status (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      viagem_id INTEGER REFERENCES viagens(id) ON DELETE CASCADE,
      status_anterior VARCHAR(50),
      status_novo VARCHAR(50),
      data_alteracao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      usuario VARCHAR(100),
      observacao TEXT
    );

    CREATE TABLE IF NOT EXISTS configuracao_relatorios_email (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meta_faturamento DECIMAL(12,2) DEFAULT 6000000.00,
      horario_envio_1 VARCHAR(5) DEFAULT '12:00',
      horario_envio_2 VARCHAR(5) DEFAULT '18:00',
      ativo BOOLEAN DEFAULT 1,
      incluir_resumo_metas INTEGER DEFAULT 1,
      incluir_evolucao_diaria INTEGER DEFAULT 1,
      incluir_faturamento_motorista INTEGER DEFAULT 1,
      incluir_faturamento_cliente INTEGER DEFAULT 1,
      smtp_host VARCHAR(150),
      smtp_port INTEGER,
      smtp_user VARCHAR(150),
      smtp_pass VARCHAR(250),
      smtp_from_email VARCHAR(150)
    );

    CREATE TABLE IF NOT EXISTS destinatarios_relatorios_email (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(100),
      email VARCHAR(150) NOT NULL UNIQUE,
      ativo BOOLEAN DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS relatorios_enviados_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data_envio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      destinatarios TEXT,
      assunto VARCHAR(250),
      status VARCHAR(50),
      erro TEXT,
      html_corpo TEXT
    );

    CREATE TABLE IF NOT EXISTS usuarios_sistema (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username VARCHAR(100) NOT NULL UNIQUE,
      senha VARCHAR(100) DEFAULT '123',
      nome VARCHAR(100),
      role VARCHAR(100) DEFAULT 'OPERADOR',
      visualizar_dashboard INTEGER DEFAULT 1,
      visualizar_calendario INTEGER DEFAULT 1,
      gerenciar_viagens INTEGER DEFAULT 1,
      gerenciar_clientes INTEGER DEFAULT 1,
      gerenciar_motoristas INTEGER DEFAULT 1,
      gerenciar_tarifas INTEGER DEFAULT 1,
      gerenciar_faturas INTEGER DEFAULT 1,
      ver_exclusoes INTEGER DEFAULT 1,
      gerenciar_configuracoes INTEGER DEFAULT 1,
      ativo INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS infracoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      motorista_id INTEGER REFERENCES motoristas(id) ON DELETE CASCADE,
      motorista_nome VARCHAR(100) NOT NULL,
      cm VARCHAR(20),
      placas_carretas VARCHAR(50),
      valor DECIMAL(10,2) NOT NULL,
      data_infracao DATE,
      observacao TEXT,
      pdf_url TEXT,
      pdf_drive_id TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS alertas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      viagem_id INTEGER REFERENCES viagens(id) ON DELETE CASCADE,
      cte_numero VARCHAR(50),
      motivo TEXT NOT NULL,
      filial VARCHAR(50) NOT NULL,
      centro_operador VARCHAR(100),
      status VARCHAR(20) DEFAULT 'PENDENTE',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      resolvido_em TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS grupos_economicos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(150) NOT NULL,
      cnpjs TEXT,
      ativo BOOLEAN DEFAULT 1,
      observacoes TEXT,
      criadoEm VARCHAR(50),
      atualizadoEm VARCHAR(50),
      criadoPor VARCHAR(100)
    );

    -- Setup Replication Control Schema
    CREATE TABLE IF NOT EXISTS _sync_state (
      disabled INTEGER DEFAULT 0
    );
    INSERT OR IGNORE INTO _sync_state (rowid, disabled) VALUES (1, 0);
    
    CREATE TABLE IF NOT EXISTS _sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name VARCHAR(100) NOT NULL,
      record_id VARCHAR(100) NOT NULL,
      operation VARCHAR(10) NOT NULL, -- 'SAVE', 'DELETE'
      retry_count INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(table_name, record_id) ON CONFLICT REPLACE
    );
  `);

  // Add retry_count column if it does not exist (for existing databases)
  try {
    db.exec("ALTER TABLE _sync_queue ADD COLUMN retry_count INTEGER DEFAULT 0");
  } catch (e) {
    // Column already exists, safe to ignore
  }

  // Add regras_personalizadas column to clientes if it does not exist (for existing databases)
  try {
    db.exec("ALTER TABLE clientes ADD COLUMN regras_personalizadas TEXT");
  } catch (e) {
    // Column already exists, safe to ignore
  }

  // Add vencimento_igual_previsao column to clientes if it does not exist
  try {
    db.exec("ALTER TABLE clientes ADD COLUMN vencimento_igual_previsao INTEGER DEFAULT 0");
  } catch (e) {
    // Column already exists, safe to ignore
  }

  // Add filial column to motoristas if it does not exist (for existing databases)
  try {
    db.exec("ALTER TABLE motoristas ADD COLUMN filial VARCHAR(50)");
  } catch (e) {
    // Column already exists, safe to ignore
  }

  // Add centro_operador column to alertas if it does not exist
  try {
    db.exec("ALTER TABLE alertas ADD COLUMN centro_operador VARCHAR(100)");
  } catch (e) {
    // Column already exists, safe to ignore
  }

  // Update existing motoristas who don't have a filial (or empty) to WORK-ES as standard
  try {
    db.exec("UPDATE motoristas SET filial = 'WORK-ES' WHERE filial IS NULL OR filial = ''");
  } catch (e) {
    console.error("Erro ao atualizar filiais dos motoristas padrão:", e);
  }

  // Add SMTP configuration columns to configuracao_relatorios_email if they do not exist
  const smtpColumns = [
    { name: "smtp_host", type: "VARCHAR(150)" },
    { name: "smtp_port", type: "INTEGER" },
    { name: "smtp_user", type: "VARCHAR(150)" },
    { name: "smtp_pass", type: "VARCHAR(250)" },
    { name: "smtp_from_email", type: "VARCHAR(150)" }
  ];
  for (const col of smtpColumns) {
    try {
      db.exec(`ALTER TABLE configuracao_relatorios_email ADD COLUMN ${col.name} ${col.type}`);
    } catch (e) {
      // Column already exists or table is being created fresh
    }
  }

  // Setup SQLite native replication triggers
  for (const table of monitoredTables) {
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS t_${table}_sync_insert AFTER INSERT ON ${table}
      WHEN (SELECT COALESCE(disabled, 0) FROM _sync_state LIMIT 1) = 0
      BEGIN
        INSERT OR REPLACE INTO _sync_queue (table_name, record_id, operation) 
        VALUES ('${table}', CAST(NEW.id AS TEXT), 'SAVE');
      END;
      
      CREATE TRIGGER IF NOT EXISTS t_${table}_sync_update AFTER UPDATE ON ${table}
      WHEN (SELECT COALESCE(disabled, 0) FROM _sync_state LIMIT 1) = 0
      BEGIN
        INSERT OR REPLACE INTO _sync_queue (table_name, record_id, operation) 
        VALUES ('${table}', CAST(NEW.id AS TEXT), 'SAVE');
      END;
      
      CREATE TRIGGER IF NOT EXISTS t_${table}_sync_delete AFTER DELETE ON ${table}
      WHEN (SELECT COALESCE(disabled, 0) FROM _sync_state LIMIT 1) = 0
      BEGIN
        INSERT OR REPLACE INTO _sync_queue (table_name, record_id, operation) 
        VALUES ('${table}', CAST(OLD.id AS TEXT), 'DELETE');
      END;
    `);
  }

  // 2. Load and synchronize from Firestore in real-time
  await subscribeToFirestore();

  // 3. Initialize sequences dynamically to prevent cross-container insert conflicts
  randomizeSequences();

  // 4. Seed fallback if table is empty after preload
  let seeded = false;
  try {
    const row = db.prepare("SELECT COUNT(*) as count FROM usuarios_sistema").get() as { count: number };
    if (row.count === 0) {
      db.prepare(`
        INSERT INTO usuarios_sistema (
          username, senha, nome, role, 
          visualizar_dashboard, visualizar_calendario, gerenciar_viagens, gerenciar_clientes, 
          gerenciar_motoristas, gerenciar_tarifas, gerenciar_faturas, 
          ver_exclusoes, gerenciar_configuracoes, ativo
        ) VALUES (
          'admin', 'admin', 'Administrador Padrão', 'ADMIN',
          1, 1, 1, 1, 1, 1, 1, 1, 1, 1
        )
      `).run();
      seeded = true;
    }
  } catch (e) {
    console.error("Failed to seed default admin: ", e);
  }

  try {
    const row = db.prepare("SELECT COUNT(*) as count FROM configuracao_relatorios_email").get() as { count: number };
    if (row.count === 0) {
      db.prepare("INSERT INTO configuracao_relatorios_email (meta_faturamento, horario_envio_1, horario_envio_2, ativo) VALUES (6000000.00, '12:00', '18:00', 1)").run();
      seeded = true;
    }
  } catch (e) {}

  try {
    const row = db.prepare("SELECT COUNT(*) as count FROM destinatarios_relatorios_email WHERE email = ?").get("coyotecaj@gmail.com") as { count: number };
    if (row.count === 0) {
      db.prepare("INSERT INTO destinatarios_relatorios_email (nome, email, ativo) VALUES (?, ?, ?)")
        .run("Gerência - Coyote", "coyotecaj@gmail.com", 1);
      seeded = true;
    }
  } catch (e) {}

  try {
    const row = db.prepare("SELECT COUNT(*) as count FROM destinatarios_relatorios_email WHERE email = ?").get("contato@flipbooks.com.br") as { count: number };
    if (row.count === 0) {
      db.prepare("INSERT INTO destinatarios_relatorios_email (nome, email, ativo) VALUES (?, ?, ?)")
        .run("Suporte - Flipbooks", "contato@flipbooks.com.br", 1);
      seeded = true;
    }
  } catch (e) {}

  try {
    const row = db.prepare("SELECT COUNT(*) as count FROM filiais").get() as { count: number };
    if (row.count === 0) {
      const defaultFiliais = ["WORK-ES", "WORK-MG", "CVA-MG", "OMX-SP"];
      for (const f of defaultFiliais) {
        db.prepare("INSERT INTO filiais (nome, ativo) VALUES (?, 1)").run(f);
      }
      seeded = true;
    }
  } catch (e) {
    console.error("Failed to seed default filiais:", e);
  }

  // Backfill CM and placas_carretas from index
  try {
    db.prepare(`
      UPDATE motoristas
      SET cm = COALESCE(
        cm,
        (SELECT cm FROM viagens WHERE viagens.motorista_id = motoristas.id AND viagens.cm IS NOT NULL AND viagens.cm != '' ORDER BY id DESC LIMIT 1)
      ),
      placas_carretas = COALESCE(
        placas_carretas,
        (SELECT placas_carretas FROM viagens WHERE viagens.motorista_id = motoristas.id AND viagens.placas_carretas IS NOT NULL AND viagens.placas_carretas != '' ORDER BY id DESC LIMIT 1)
      )
    `).run();
  } catch (e) {}

  // Migrate any existing complementary observacoes in SQLite table to 'COMPLEMENTO DO CT-E'
  try {
    const rows = db.prepare("SELECT id, observacoes FROM viagens WHERE observacoes LIKE '%COMPLEMENTO%'").all() as { id: number; observacoes: string }[];
    const regex = /\[COMPLEMENTO DO CT-E ORIGINAL nº \d+\](:\s*Pagamento parcial complementar\.?)?/gi;
    let migrou = false;
    for (const row of rows) {
      if (row.observacoes) {
         const novaObs = row.observacoes.replace(regex, "COMPLEMENTO DO CT-E");
         if (novaObs !== row.observacoes) {
           db.prepare("UPDATE viagens SET observacoes = ? WHERE id = ?").run(novaObs, row.id);
           migrou = true;
         }
      }
    }
    if (migrou) {
      console.log("[Firebase Migration] Migrated existing complementary observations in database.");
    }
  } catch (e) {
    console.error("Erro ao migrar observacoes de complemento:", e);
  }

  // If seeds were inserted, immediately trigger their synchronization
  if (seeded) {
    console.log("[Firebase Setup] Seed data detected, queueing synchronization...");
    const seedTables = [
      "usuarios_sistema",
      "configuracao_relatorios_email",
      "destinatarios_relatorios_email",
      "motoristas"
    ];
    for (const t of seedTables) {
      triggerTableSync(t);
    }
  }
}

export default db;
