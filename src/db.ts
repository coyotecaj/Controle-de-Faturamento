import Database from 'better-sqlite3';
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc, setLogLevel } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Initialize in-memory SQLite database.
// It resides purely in RAM - no local physical files or local persistent storage.
const db = new Database(':memory:');

// Initialize Firebase SDK
const firebaseApp = initializeApp(firebaseConfig);

// Set Firestore log level to 'error' to avoid verbose connection/stream warning messages
setLogLevel("error");

const firestoreDb = getFirestore(firebaseApp, (firebaseConfig as any).firestoreDatabaseId);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Flag to disable up-syncing to Firestore during initial data pre-loading
let isPreloading = false;

export function setIsPreloading(state: boolean) {
  isPreloading = state;
}

// Set of tables that have been successfully preloaded from Firestore to ensure we don't wipe collections on start failures
export const preloadedTables = new Set<string>();

// Queue and lock mechanism to serialize Firestore synchronization for each table
const syncQueue: { [tableName: string]: { isSyncing: boolean; pending: boolean; timeout?: any } } = {};

/**
 * Triggers background synchronization of an in-memory SQLite table to Firestore with a debounce.
 */
export function triggerTableSync(tableName: string) {
  if (isPreloading) return;

  if (!syncQueue[tableName]) {
    syncQueue[tableName] = { isSyncing: false, pending: false };
  }

  // Debouncing: If standard database writes happen in quick succession (e.g. loops or updates),
  // we clear the previous timeout and schedule a single upload run 1 second after the last write.
  if (syncQueue[tableName].timeout) {
    clearTimeout(syncQueue[tableName].timeout);
  }

  syncQueue[tableName].timeout = setTimeout(() => {
    delete syncQueue[tableName].timeout;

    if (syncQueue[tableName].isSyncing) {
      syncQueue[tableName].pending = true;
      return;
    }

    syncQueue[tableName].isSyncing = true;
    executeTableSync(tableName);
  }, 1000);
}

/**
 * Syncs all SQLite rows of a table to the corresponding Firestore collection in PARALLEL,
 * and deletes any Firestore documents that no longer exist in SQLite in PARALLEL.
 */
async function executeTableSync(tableName: string) {
  try {
    const rows = db.prepare(`SELECT * FROM ${tableName}`).all() as any[];

    // Fetch snapshot of current documents in Firestore
    const colRef = collection(firestoreDb, tableName);
    const snapshot = await getDocs(colRef);
    const firestoreIds = new Set<string>();
    snapshot.forEach(docSnap => {
      firestoreIds.add(docSnap.id);
    });

    const activeIds = new Set<string>();

    // Commit current active rows as documents in Firestore in parallel
    const setPromises = rows.map(async (row) => {
      const docId = String(row.id);
      activeIds.add(docId);

      const cleanData: any = {};
      for (const [key, val] of Object.entries(row)) {
        if (val !== undefined && val !== null) {
          cleanData[key] = val;
        }
      }

      await setDoc(doc(firestoreDb, tableName, docId), cleanData);
    });

    await Promise.all(setPromises);

    const deletePromises: Promise<void>[] = [];
    // ONLY delete orphaned documents if we have successfully preloaded this table's existing dataset.
    // If table preloading failed or has never run, deleting other rows is a critical data loss bug.
    if (preloadedTables.has(tableName)) {
      for (const fId of firestoreIds) {
        if (!activeIds.has(fId)) {
          console.log(`[Firebase Sync] Deleting orphaned document "${fId}" in layout for table "${tableName}"...`);
          deletePromises.push(deleteDoc(doc(firestoreDb, tableName, fId)));
        }
      }
    } else {
      console.warn(`[Firebase Sync Shield] Blocked potential data wipe: "${tableName}" has not been verified as preloaded successfully from Firestore. Skipping orphaned deletions.`);
    }

    await Promise.all(deletePromises);

    console.log(`[Firebase Sync] Synchronized table "${tableName}" to Firestore: ${rows.length} rows.`);
  } catch (err) {
    console.error(`[Firebase Sync Error] Failed syncing table "${tableName}":`, err);
  } finally {
    if (syncQueue[tableName]) {
      syncQueue[tableName].isSyncing = false;
      if (syncQueue[tableName].pending) {
        syncQueue[tableName].pending = false;
        triggerTableSync(tableName);
      }
    }
  }
}

/**
 * Parses modifying SQL statements to identify which tables are affected.
 */
function getAffectedTables(sql: string): string[] {
  const normalized = sql.toUpperCase();
  if (normalized.startsWith("SELECT") || normalized.startsWith("PRAGMA")) {
    return [];
  }

  const monitoredTables = [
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
    "configuracao_relatorios_email",
    "destinatarios_relatorios_email",
    "relatorios_enviados_log",
    "usuarios_sistema",
    "infracoes"
  ];

  const affected: string[] = [];
  for (const table of monitoredTables) {
    const regex = new RegExp(`\\b${table}\\b`, "i");
    if (regex.test(sql)) {
      affected.push(table);
    }
  }
  return affected;
}

// Wrapper for statement preparation to intercept executing mutations and sync to Firestore
const originalPrepare = db.prepare;
db.prepare = function (sql: string) {
  const stmt = originalPrepare.call(db, sql);
  const originalRun = stmt.run;

  stmt.run = function (...args: any[]) {
    const result = originalRun.apply(stmt, args);

    // If a modifying statement runs, sync the affected tables to Firestore
    const affected = getAffectedTables(sql);
    for (const table of affected) {
      triggerTableSync(table);
    }

    return result;
  };

  return stmt;
} as any;

/**
 * Downloads all data from Firestore collections in parallel and preloads them into the RAM database.
 */
async function loadFirestoreToSqlite() {
  console.log("[Firebase Preload] Initializing download from Firestore in parallel...");
  isPreloading = true;

  const tables = [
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
    "infracoes"
  ];

  try {
    const fetchPromises = tables.map(async (table) => {
      try {
        const colRef = collection(firestoreDb, table);
        const snapshot = await getDocs(colRef);
        return { table, snapshot, error: null };
      } catch (e: any) {
        return { table, snapshot: null, error: e };
      }
    });

    const results = await Promise.all(fetchPromises);

    // Run inside a database transaction to make it extremely efficient
    const runTransaction = db.transaction(() => {
      // Turn off foreign keys temporarily to allow arbitrary load ordering of related entities
      db.prepare("PRAGMA foreign_keys = OFF").run();

      for (const { table, snapshot, error } of results) {
        if (error) {
          console.error(`[Firebase Preload Error] Failed preloading table "${table}":`, error);
          continue;
        }

        if (!snapshot || snapshot.empty) {
          console.log(`[Firebase Preload] No existing documents found in Firestore for: ${table}`);
          preloadedTables.add(table); // Successfully queried empty collection, safe to sync
          continue;
        }

        console.log(`[Firebase Preload] Restoring ${snapshot.size} documents into RAM table: ${table}`);

        for (const docSnap of snapshot.docs) {
          const data = docSnap.data();

          const columns = Object.keys(data);
          if (columns.length === 0) continue;

          const placeholders = columns.map(() => "?").join(", ");
          const sql = `INSERT OR REPLACE INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`;
          const values = columns.map(col => data[col]);

          db.prepare(sql).run(...values);
        }

        preloadedTables.add(table); // Successfully populated RAM, safe to sync
      }

      db.prepare("PRAGMA foreign_keys = ON").run();
    });

    runTransaction();
  } catch (err) {
    console.error("[Firebase Preload Multi-Error] Error during parallel preloading:", err);
  } finally {
    isPreloading = false;
    console.log("[Firebase Preload] Preload complete and synchronization enabled.");
  }
}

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
      data_exclusao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS produtos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(100) NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS motoristas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(100) NOT NULL UNIQUE,
      cm VARCHAR(20),
      placas_carretas VARCHAR(50),
      ativo BOOLEAN DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      razao_social VARCHAR(150) NOT NULL,
      cnpj VARCHAR(18),
      filial VARCHAR(100),
      dias_vencimento INTEGER,
      pagamento_quinzenal INTEGER DEFAULT 0,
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
      incluir_faturamento_cliente INTEGER DEFAULT 1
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
  `);

  // Column alter fallbacks to match previous DB updates
  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN senha VARCHAR(100) DEFAULT "123"').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN visualizar_dashboard INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN visualizar_calendario INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN gerenciar_viagens INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN gerenciar_clientes INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN gerenciar_motoristas INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN gerenciar_tarifas INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN gerenciar_faturas INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN ver_exclusoes INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN gerenciar_configuracoes INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE usuarios_sistema ADD COLUMN ativo INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE motoristas ADD COLUMN placas_carretas VARCHAR(50)').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE viagens_excluidas ADD COLUMN dados_completos TEXT').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN dias_vencimento INTEGER').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN tipo_vencimento VARCHAR(20) DEFAULT "DIAS"').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN quinzena_dia_15 INTEGER').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN quinzena_dia_31 INTEGER').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN pagamento_quinzenal INTEGER DEFAULT 0').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN personalizado_inicio INTEGER').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN personalizado_fim INTEGER').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE clientes ADD COLUMN personalizado_vencimento INTEGER').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE viagens ADD COLUMN data_emissao_cte DATE').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE viagens ADD COLUMN chave_cte VARCHAR(100)').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE viagens ADD COLUMN data_recebimento DATE').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE viagens ADD COLUMN data_pagamento DATE').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE configuracao_relatorios_email ADD COLUMN incluir_resumo_metas INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE configuracao_relatorios_email ADD COLUMN incluir_evolucao_diaria INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE configuracao_relatorios_email ADD COLUMN incluir_faturamento_motorista INTEGER DEFAULT 1').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE configuracao_relatorios_email ADD COLUMN incluir_faturamento_cliente INTEGER DEFAULT 1').run();
  } catch (e) {}

  // 2. Perform ASYNC pre-load of Firestore into the local RAM database.
  // Note: we run it synchronously (via await) so that server operations don't run with empty database.
  await loadFirestoreToSqlite();

  // 3. Seed fallback if table is empty after preload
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

  // Migrate any existing '[COMPLEMENTO DO CT-E...' observacoes inside the SQLite table to 'COMPLEMENTO DO CT-E'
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
      triggerTableSync("viagens");
    }
  } catch (e) {
    console.error("Erro ao migrar observacoes de complemento:", e);
  }

  // If seeds was inserted, immediately sync them up to Firestore!
  if (seeded) {
    console.log("[Firebase Preload] Seed data detected, triggering synchronization upload...");
    const tables = [
      "usuarios_sistema",
      "configuracao_relatorios_email",
      "destinatarios_relatorios_email",
      "motoristas"
    ];
    for (const t of tables) {
      triggerTableSync(t);
    }
  }
}

export default db;
