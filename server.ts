import dotenv from "dotenv";
dotenv.config({ override: true });

import express from "express";
import path from "path";
import fs from "fs";
import { execSync } from "child_process";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import db, { initDb, setIsPreloading, triggerTableSync, clearFirestoreCollections, getSyncStatus } from "./src/db.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Exposing the fix via a hidden endpoint.
  app.post("/api/admin/recalc-recebimentos", async (req, res) => {
    try {
      const clientes = db.prepare("SELECT id, tipo_vencimento, pagamento_quinzenal FROM clientes").all() as any[];
      const quinzenalClientes = new Set();
      for (const c of clientes) {
        if (c.pagamento_quinzenal === 1 || c.tipo_vencimento === "QUINZENA" || c.tipo_vencimento === "QUINZENAL") {
          quinzenalClientes.add(c.id);
        }
      }

      const viagens = db.prepare("SELECT id, data_emissao_cte, cliente_id FROM viagens").all() as any[];
      const stmt = db.prepare("UPDATE viagens SET data_recebimento = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");

      let updated = 0;
      for (const v of viagens) {
        if (quinzenalClientes.has(v.cliente_id) && v.data_emissao_cte) {
          const cleanDate = v.data_emissao_cte.substring(0, 10);
          const parts = cleanDate.split("-");
          if (parts.length === 3) {
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            const day = parseInt(parts[2], 10);
            
            if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
              let targetDay;
              let targetMonth = month;
              let targetYear = year;

              if (day >= 1 && day <= 10) {
                targetDay = 21;
              } else if (day >= 11 && day <= 20) {
                targetDay = 1;
                targetMonth = month + 1;
              } else {
                targetDay = 11;
                targetMonth = month + 1;
              }
              
              if (targetMonth > 12) {
                targetMonth = 1;
                targetYear++;
              }
              
              const fmtMonth = targetMonth.toString().padStart(2, "0");
              const fmtDay = targetDay.toString().padStart(2, "0");
              const newDate = `${targetYear}-${fmtMonth}-${fmtDay}`;
              
              stmt.run(newDate, v.id);
              updated++;
            }
          }
        }
      }
      res.json({ message: `Updated ${updated} records.` });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Initialize DB
  await initDb();

  // API Routes

  app.get("/api/sync-status", (req, res) => {
    try {
      res.json(getSyncStatus());
    } catch (err: any) {
      res.status(500).json({ error: err.message || err });
    }
  });

  app.get("/api/dashboard", (req, res) => {
    console.log("DASHBOARD ENDPOINT HIT");
    const { startDate, endDate, filial } = req.query as { startDate?: string; endDate?: string; filial?: string };

    // Helper for applying date and filial filters
    const applyFilters = (baseSql: string, dateCol: string = "v.data_nf", hasWhere: boolean = false, includeFilial: boolean = true) => {
      let sql = baseSql;
      const params: any[] = [];
      if (startDate) {
        sql += (hasWhere ? " AND " : " WHERE ") + `${dateCol} >= ?`;
        params.push(startDate);
        hasWhere = true;
      }
      if (endDate) {
        sql += (hasWhere ? " AND " : " WHERE ") + `${dateCol} <= ?`;
        params.push(endDate);
        hasWhere = true;
      }
      if (filial && includeFilial) {
        if (filial === "Não Informada") {
          sql += (hasWhere ? " AND " : " WHERE ") + `(v.filial IS NULL OR v.filial = '') AND (m.filial IS NULL OR m.filial = '')`;
        } else {
          sql += (hasWhere ? " AND " : " WHERE ") + `COALESCE(NULLIF(v.filial, ''), NULLIF(m.filial, ''), 'Não Informada') = ?`;
          params.push(filial);
        }
        hasWhere = true;
      }
      return { sql, params };
    };

    // Quick summary
    const totalViagensQuery = applyFilters("SELECT count(*) as count FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id", "v.data_nf", false);
    const totalViagens = db.prepare(totalViagensQuery.sql).get(...totalViagensQuery.params) as { count: number };

    // Bruto of all trips
    const totalViagensBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id", "v.data_nf", false);
    const totalViagensBrutoRow = db.prepare(totalViagensBrutoQuery.sql).get(...totalViagensBrutoQuery.params) as { total: number | null };

    const freteTotalQuery = applyFilters("SELECT sum(v.frete) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id", "v.data_nf", false);
    const freteTotalRow = db.prepare(freteTotalQuery.sql).get(...freteTotalQuery.params) as { total: number | null };

    const faturasTotalQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'PAGO' AND v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const faturasTotalRow = db.prepare(faturasTotalQuery.sql).get(...faturasTotalQuery.params) as { total: number | null };

    const faturasPendentesBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'PAGO' AND v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const faturasPendentesBrutoRow = db.prepare(faturasPendentesBrutoQuery.sql).get(...faturasPendentesBrutoQuery.params) as { total: number | null };

    const faturamentoTotalQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const faturamentoTotalRow = db.prepare(faturamentoTotalQuery.sql).get(...faturamentoTotalQuery.params) as { total: number | null };

    const faturamentoTotalBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const faturamentoTotalBrutoRow = db.prepare(faturamentoTotalBrutoQuery.sql).get(...faturamentoTotalBrutoQuery.params) as { total: number | null };

    const totalRecebidoQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.status = 'PAGO'", "v.data_nf", true);
    const totalRecebidoRow = db.prepare(totalRecebidoQuery.sql).get(...totalRecebidoQuery.params) as { total: number | null };

    const totalRecebidoBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.status = 'PAGO'", "v.data_nf", true);
    const totalRecebidoBrutoRow = db.prepare(totalRecebidoBrutoQuery.sql).get(...totalRecebidoBrutoQuery.params) as { total: number | null };

    const totalVencidoQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'PAGO' AND v.status != 'RETIDO' OR v.status IS NULL) AND v.vencimento < date('now') AND v.vencimento != '' AND v.vencimento IS NOT NULL", "v.data_nf", true);
    const totalVencidoRow = db.prepare(totalVencidoQuery.sql).get(...totalVencidoQuery.params) as { total: number | null };

    const totalVencidoBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'PAGO' AND v.status != 'RETIDO' OR v.status IS NULL) AND v.vencimento < date('now') AND v.vencimento != '' AND v.vencimento IS NOT NULL", "v.data_nf", true);
    const totalVencidoBrutoRow = db.prepare(totalVencidoBrutoQuery.sql).get(...totalVencidoBrutoQuery.params) as { total: number | null };

    const totalRetidoQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.status = 'RETIDO'", "v.data_nf", true);
    const totalRetidoRow = db.prepare(totalRetidoQuery.sql).get(...totalRetidoQuery.params) as { total: number | null };

    const totalRetidoBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.status = 'RETIDO'", "v.data_nf", true);
    const totalRetidoBrutoRow = db.prepare(totalRetidoBrutoQuery.sql).get(...totalRetidoBrutoQuery.params) as { total: number | null };

    const totalAntecipadoQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.antecipado = 1", "v.data_nf", true);
    const totalAntecipadoRow = db.prepare(totalAntecipadoQuery.sql).get(...totalAntecipadoQuery.params) as { total: number | null };

    const totalAntecipadoBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.antecipado = 1", "v.data_nf", true);
    const totalAntecipadoBrutoRow = db.prepare(totalAntecipadoBrutoQuery.sql).get(...totalAntecipadoBrutoQuery.params) as { total: number | null };

    // Complementary values
    const totalComplementarQuery = applyFilters("SELECT sum(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.parent_cte_id IS NOT NULL", "v.data_nf", true);
    const totalComplementarRow = db.prepare(totalComplementarQuery.sql).get(...totalComplementarQuery.params) as { total: number | null };

    const totalComplementarBrutoQuery = applyFilters("SELECT sum(CASE WHEN v.frete IS NOT NULL AND v.frete > 0 THEN v.frete ELSE v.total END) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.parent_cte_id IS NOT NULL", "v.data_nf", true);
    const totalComplementarBrutoRow = db.prepare(totalComplementarBrutoQuery.sql).get(...totalComplementarBrutoQuery.params) as { total: number | null };

    const previsaoQuery = applyFilters("SELECT COALESCE(v.data_recebimento, v.vencimento) as date, sum(v.total) as value FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE COALESCE(v.data_recebimento, v.vencimento) IS NOT NULL AND v.status != 'PAGO' AND v.status != 'RETIDO' AND COALESCE(v.data_recebimento, v.vencimento) != ''", "v.data_nf", true);
    const previsaoRows = db
      .prepare(previsaoQuery.sql + " GROUP BY date ORDER BY date ASC LIMIT 10")
      .all(...previsaoQuery.params) as { date: string; value: number }[];

    const previsaoRecebimentos = previsaoRows.map((row) => {
      const today = new Date().toISOString().split("T")[0];
      let status = row.date < today ? "Atrasado" : "Pendente";

      const parts = row.date.split("-");
      const formattedDate =
        parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : row.date;

      return {
        date: formattedDate,
        value: row.value || 0,
        status,
      };
    });

    let allViagensSql = "SELECT v.data_nf, v.total, v.status FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id";
    let allViagensParams: any[] = [];
    if (startDate || endDate || filial) {
      const q = applyFilters(allViagensSql, "v.data_nf", false);
      allViagensSql = q.sql;
      allViagensParams = q.params;
    } else {
      allViagensSql += " WHERE strftime('%Y-%m', v.data_nf) = strftime('%Y-%m', 'now')";
    }
    const allViagensCurrentMonth = db.prepare(allViagensSql).all(...allViagensParams) as { data_nf: string; total: number; status: string }[];

    const producaoMensal = [
      { name: "1º Dec", recebido: 0, previsto: 0 },
      { name: "2º Dec", recebido: 0, previsto: 0 },
      { name: "3º Dec", recebido: 0, previsto: 0 },
    ];

    const producaoSemanalObj: {
      [key: string]: { name: string; recebido: number; previsto: number };
    } = {
      "Sem 1": { name: "Sem 1", recebido: 0, previsto: 0 },
      "Sem 2": { name: "Sem 2", recebido: 0, previsto: 0 },
      "Sem 3": { name: "Sem 3", recebido: 0, previsto: 0 },
      "Sem 4": { name: "Sem 4", recebido: 0, previsto: 0 },
      "Sem 5": { name: "Sem 5", recebido: 0, previsto: 0 },
    };

    allViagensCurrentMonth.forEach((v) => {
      if (!v.data_nf) return;
      const datePart = v.data_nf.split("T")[0];
      const dayStr = datePart.split("-")[2];
      if (!dayStr) return;
      const day = parseInt(dayStr, 10);

      let decIdx = 0;
      if (day <= 10) decIdx = 0;
      else if (day <= 20) decIdx = 1;
      else decIdx = 2;

      if (v.status === "PAGO") _addSafetyValue(producaoMensal, decIdx, "recebido", v.total);
      else if (v.status !== "RETIDO") _addSafetyValue(producaoMensal, decIdx, "previsto", v.total);

      // Semana approx
      const semIdx = Math.ceil(day / 7);
      const maxSem = Math.min(semIdx, 5); // put last days in sem 5
      const semName = `Sem ${maxSem}`;

      if (v.status === "PAGO")
        producaoSemanalObj[semName].recebido += v.total || 0;
      else if (v.status !== "RETIDO")
        producaoSemanalObj[semName].previsto += v.total || 0;
    });

    // small helper to avoid TS or key errors dynamically
    function _addSafetyValue(arr: any[], idx: number, key: string, val: number) {
      if (arr[idx]) {
        arr[idx][key] = (arr[idx][key] || 0) + (val || 0);
      }
    }

    const producaoSemanal = Object.values(producaoSemanalObj);

    let prodMotoristasSql = `
      SELECT COALESCE(m.nome, 'Não informado') as motorista_nome, COUNT(v.id) as viagens, SUM(v.total) as total
      FROM viagens v
      LEFT JOIN motoristas m ON v.motorista_id = m.id
      WHERE (v.status != 'RETIDO' OR v.status IS NULL) 
        AND v.parent_cte_id IS NULL 
        AND v.nota_fiscal IS NOT NULL 
        AND TRIM(v.nota_fiscal) != '' 
        AND TRIM(v.nota_fiscal) != '...' 
        AND TRIM(v.nota_fiscal) != '-'
    `;
    let prodMotoristasParams: any[] = [];
    if (startDate || endDate || filial) {
      const q = applyFilters(prodMotoristasSql, "v.data_nf", true);
      prodMotoristasSql = q.sql;
      prodMotoristasParams = q.params;
    } else {
      prodMotoristasSql += " AND strftime('%Y-%m', v.data_nf) = strftime('%Y-%m', 'now')";
    }
    prodMotoristasSql += " GROUP BY m.nome ORDER BY total DESC";
    const producaoMotoristas = db.prepare(prodMotoristasSql).all(...prodMotoristasParams);

    const filialQuery = applyFilters(
      "SELECT COALESCE(NULLIF(v.filial, ''), NULLIF(m.filial, ''), 'Não Informada') as name, SUM(v.total) as value FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'RETIDO' OR v.status IS NULL)",
      "v.data_nf",
      true,
      false // DO NOT filter the breakdown itself by the chosen filial
    );
    const faturamentoPorFilial = db.prepare(
      filialQuery.sql + " GROUP BY COALESCE(NULLIF(v.filial, ''), NULLIF(m.filial, ''), 'Não Informada') ORDER BY value DESC"
    ).all(...filialQuery.params);

    const produtoQuery = applyFilters("SELECT COALESCE(v.produto, 'Não Informado') as name, SUM(v.total) as total, SUM(v.quantidade) as volume FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const faturamentoPorProduto = db.prepare(produtoQuery.sql + " GROUP BY v.produto ORDER BY total DESC LIMIT 10").all(...produtoQuery.params);

    const faturamentoDataQuery = applyFilters("SELECT strftime('%d/%m', v.data_nf) as date, SUM(v.total) as total, COUNT(*) as fretes FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const faturamentoPorData = db.prepare(faturamentoDataQuery.sql + " GROUP BY v.data_nf ORDER BY v.data_nf ASC LIMIT 30").all(...faturamentoDataQuery.params);

    const rotasQuery = applyFilters("SELECT COALESCE(TRIM(v.coleta), '...') || ' → ' || COALESCE(TRIM(v.destino), '...') as rota, COUNT(*) as fretes, SUM(v.total) as total FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE (v.status != 'RETIDO' OR v.status IS NULL)", "v.data_nf", true);
    const topRotas = db.prepare(rotasQuery.sql + " GROUP BY TRIM(v.coleta), TRIM(v.destino) ORDER BY total DESC LIMIT 15").all(...rotasQuery.params);

    res.json({
      totalViagens: totalViagens.count,
      totalViagensBruto: totalViagensBrutoRow.total || 0,
      freteTotal: freteTotalRow.total || 0,
      faturasPendentesTotal: faturasTotalRow.total || 0,
      faturasPendentesBruto: faturasPendentesBrutoRow.total || 0,
      faturamentoTotal: faturamentoTotalRow.total || 0,
      faturamentoTotalBruto: faturamentoTotalBrutoRow.total || 0,
      totalRecebido: totalRecebidoRow.total || 0,
      totalRecebidoBruto: totalRecebidoBrutoRow.total || 0,
      totalVencido: totalVencidoRow.total || 0,
      totalVencidoBruto: totalVencidoBrutoRow.total || 0,
      totalRetido: totalRetidoRow.total || 0,
      totalRetidoBruto: totalRetidoBrutoRow.total || 0,
      totalAntecipado: totalAntecipadoRow.total || 0,
      totalAntecipadoBruto: totalAntecipadoBrutoRow.total || 0,
      totalComplementar: totalComplementarRow.total || 0,
      totalComplementarBruto: totalComplementarBrutoRow.total || 0,
      previsaoRecebimentos,
      producaoMensal,
      producaoSemanal,
      producaoMotoristas,
      faturamentoPorFilial,
      faturamentoPorProduto,
      faturamentoPorData,
      topRotas,
    });
  });

  app.get("/api/dashboard/motorista-viagens", (req, res) => {
    try {
      const { motorista_nome, startDate, endDate, filial } = req.query as {
        motorista_nome?: string;
        startDate?: string;
        endDate?: string;
        filial?: string;
      };

      if (!motorista_nome) {
        return res.status(400).json({ error: "O nome do motorista é obrigatório." });
      }

      const applyFiltersLocal = (baseSql: string, dateCol: string = "v.data_nf", hasWhere: boolean = false, includeFilial: boolean = true) => {
        let sql = baseSql;
        const params: any[] = [];
        if (startDate) {
          sql += (hasWhere ? " AND " : " WHERE ") + `${dateCol} >= ?`;
          params.push(startDate);
          hasWhere = true;
        }
        if (endDate) {
          sql += (hasWhere ? " AND " : " WHERE ") + `${dateCol} <= ?`;
          params.push(endDate);
          hasWhere = true;
        }
        if (filial && includeFilial) {
          if (filial === "Não Informada") {
            sql += (hasWhere ? " AND " : " WHERE ") + `(v.filial IS NULL OR v.filial = '') AND (m.filial IS NULL OR m.filial = '')`;
          } else {
            sql += (hasWhere ? " AND " : " WHERE ") + `COALESCE(NULLIF(v.filial, ''), NULLIF(m.filial, ''), 'Não Informada') = ?`;
            params.push(filial);
          }
          hasWhere = true;
        }
        return { sql, params };
      };

      let baseSql = `
        SELECT v.*, COALESCE(m.nome, 'Não informado') as motorista_nome, c.razao_social as cliente_nome
        FROM viagens v
        LEFT JOIN motoristas m ON v.motorista_id = m.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
      `;

      let hasWhere = false;
      let paramsLocal: any[] = [];

      if (motorista_nome === "Não informado") {
        baseSql += " WHERE (m.nome IS NULL OR m.nome = '')";
        hasWhere = true;
      } else {
        baseSql += " WHERE m.nome = ?";
        paramsLocal.push(motorista_nome);
        hasWhere = true;
      }

      baseSql += ` AND (v.status != 'RETIDO' OR v.status IS NULL) 
        AND v.parent_cte_id IS NULL 
        AND v.nota_fiscal IS NOT NULL 
        AND TRIM(v.nota_fiscal) != '' 
        AND TRIM(v.nota_fiscal) != '...' 
        AND TRIM(v.nota_fiscal) != '-'`;

      const q = applyFiltersLocal(baseSql, "v.data_nf", hasWhere);
      
      let finalSql = q.sql;
      let finalParams = [...paramsLocal, ...q.params];

      if (!startDate && !endDate && !filial) {
        finalSql += " AND strftime('%Y-%m', v.data_nf) = strftime('%Y-%m', 'now')";
      }

      finalSql += " ORDER BY v.data_nf DESC, v.id DESC";

      const rows = db.prepare(finalSql).all(...finalParams);
      res.json(rows);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/rotas/resumo", (req, res) => {
    const { coleta, destino, startDate, endDate } = req.query as {
      coleta?: string;
      destino?: string;
      startDate?: string;
      endDate?: string;
    };

    if (!coleta || !destino) {
      return res.status(400).json({ error: "Parâmetros coleta e destino são obrigatórios." });
    }

    const targetColeta = coleta.trim();
    const targetDestino = destino.trim();

    const applyFilters = (baseSql: string, dateCol: string = "data_nf", hasWhere: boolean = false) => {
      let sql = baseSql;
      const params: any[] = [];
      
      sql += (hasWhere ? " AND " : " WHERE ") + "TRIM(coleta) = ? AND TRIM(destino) = ?";
      params.push(targetColeta, targetDestino);
      hasWhere = true;

      if (startDate) {
        sql += " AND " + `${dateCol} >= ?`;
        params.push(startDate);
      }
      if (endDate) {
        sql += " AND " + `${dateCol} <= ?`;
        params.push(endDate);
      }
      return { sql, params };
    };

    try {
      // 1. General Stats
      const statsQuery = applyFilters(`
        SELECT 
          COUNT(*) as total_viagens,
          SUM(total) as faturamento_total,
          SUM(frete) as frete_total,
          SUM(quantidade) as volume_total,
          AVG(tarifa_m3) as tarifa_media
        FROM viagens
      `);
      const stats = db.prepare(statsQuery.sql).get(...statsQuery.params) as any;

      // 2. Top Clients (respecting active Economic Groups)
      const clientesQuery = applyFilters(`
        SELECT 
          COALESCE(c.razao_social, 'Não Informado') as cliente_nome,
          c.cnpj as cliente_cnpj,
          COUNT(*) as viagens,
          SUM(v.total) as total_val
        FROM viagens v
        LEFT JOIN clientes c ON v.cliente_id = c.id
      `, "v.data_nf", false);
      const rawClientes = db.prepare(clientesQuery.sql + " GROUP BY v.cliente_id, c.razao_social, c.cnpj").all(...clientesQuery.params) as any[];

      // Load active economic groups to map
      const activeGroups = db.prepare("SELECT * FROM grupos_economicos WHERE ativo = 1").all() as any[];
      const parsedGroups = activeGroups.map(g => ({
        ...g,
        cnpjs: g.cnpjs ? JSON.parse(g.cnpjs) : []
      }));

      const groupedClientsMap: Record<string, { cliente_nome: string; viagens: number; total_val: number }> = {};
      
      rawClientes.forEach(rc => {
        const cnpjClean = rc.cliente_cnpj ? rc.cliente_cnpj.replace(/\D/g, "") : "";
        const matchedGrp = parsedGroups.find(g => g.cnpjs.some((c: any) => c.cnpj.replace(/\D/g, "") === cnpjClean));
        
        const keyName = matchedGrp ? matchedGrp.nome : rc.cliente_nome;
        if (!groupedClientsMap[keyName]) {
          groupedClientsMap[keyName] = {
            cliente_nome: keyName,
            viagens: 0,
            total_val: 0
          };
        }
        groupedClientsMap[keyName].viagens += rc.viagens;
        groupedClientsMap[keyName].total_val += rc.total_val;
      });

      const clientes = Object.values(groupedClientsMap)
        .sort((a, b) => b.total_val - a.total_val)
        .slice(0, 5);

      // 3. Top Drivers
      const motoristasQuery = applyFilters(`
        SELECT 
          COALESCE(m.nome, 'Não Informado') as motorista_nome,
          COUNT(*) as viagens,
          SUM(v.total) as total_val
        FROM viagens v
        LEFT JOIN motoristas m ON v.motorista_id = m.id
      `, "v.data_nf", false);
      const motoristas = db.prepare(motoristasQuery.sql + " GROUP BY motorista_nome ORDER BY total_val DESC").all(...motoristasQuery.params);

      // 4. Top Products
      const produtosQuery = applyFilters(`
        SELECT 
          COALESCE(produto, 'Não Informado') as produto_nome,
          COUNT(*) as viagens,
          SUM(total) as total_val,
          SUM(quantidade) as volume_total
        FROM viagens
      `, "data_nf", false);
      const produtos = db.prepare(produtosQuery.sql + " GROUP BY produto_nome ORDER BY total_val DESC LIMIT 5").all(...produtosQuery.params);

      // 5. Recent History
      const historicoQuery = applyFilters(`
        SELECT 
          v.id,
          v.data_nf,
          v.cte,
          v.nota_fiscal,
          COALESCE(m.nome, 'Não Informado') as motorista_nome,
          COALESCE(c.razao_social, 'Não Informado') as cliente_nome,
          v.total
        FROM viagens v
        LEFT JOIN motoristas m ON v.motorista_id = m.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
      `, "v.data_nf", false);
      const historico = db.prepare(historicoQuery.sql + " ORDER BY v.data_nf DESC, v.id DESC").all(...historicoQuery.params);

      res.json({
        coleta: targetColeta,
        destino: targetDestino,
        stats: {
          total_viagens: stats.total_viagens || 0,
          faturamento_total: stats.faturamento_total || 0,
          frete_total: stats.frete_total || 0,
          volume_total: stats.volume_total || 0,
          tarifa_media: stats.tarifa_media || 0,
        },
        clientes,
        motoristas,
        produtos,
        historico,
      });
    } catch (error: any) {
      console.error("Erro ao gerar resumo da rota:", error);
      res.status(500).json({ error: "Erro interno ao processar dados da rota: " + error.message });
    }
  });

  app.get("/api/notificacoes", (req, res) => {
    try {
      const notificacoes = [];

      // Faturas Atrasadas
      const faturasAtrasadas = db.prepare(`
        SELECT COUNT(*) as count 
        FROM faturas_receber 
        WHERE status_fatura = 1 AND vencimento < date('now')
      `).get() as any;

      if (faturasAtrasadas && faturasAtrasadas.count > 0) {
        notificacoes.push({
          id: "fat-atrasadas",
          tipo: "alert",
          titulo: "Faturas Atrasadas",
          mensagem: `Você possui ${faturasAtrasadas.count} fatura(s) em atraso.`,
          link: "/faturamento/receber"
        });
      }

      // Faturas Vencendo Hoje
      const faturasHoje = db.prepare(`
        SELECT COUNT(*) as count 
        FROM faturas_receber 
        WHERE status_fatura = 1 AND vencimento = date('now')
      `).get() as any;

      if (faturasHoje && faturasHoje.count > 0) {
        notificacoes.push({
          id: "fat-hoje",
          tipo: "warning",
          titulo: "Faturas Vencendo Hoje",
          mensagem: `Você possui ${faturasHoje.count} fatura(s) vencendo hoje.`,
          link: "/faturamento/receber"
        });
      }

      // Viagens Pendentes
      const viagensPendentes = db.prepare(`
        SELECT COUNT(*) as count 
        FROM viagens 
        WHERE status = 'PENDENTE'
      `).get() as any;

      if (viagensPendentes && viagensPendentes.count > 0) {
        notificacoes.push({
          id: "via-pendentes",
          tipo: "info",
          titulo: "Viagens Pendentes",
          mensagem: `Existem ${viagensPendentes.count} viagens aguardando conferência.`,
          link: "/viagens"
        });
      }

      res.json(notificacoes);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/calendario", (req, res) => {
    const rawData = db
      .prepare(
        `
      SELECT 
        v.id, v.data_emissao_cte, v.vencimento, v.data_recebimento,
        v.nota_fiscal, 
        v.cte, 
        v.cliente_id, 
        c.razao_social as cliente_nome,
        c.cnpj as cliente_cnpj,
        v.total as value, 
        v.status,
        v.data_pagamento,
        v.antecipado,
        v.data_antecipacao
      FROM viagens v
      LEFT JOIN clientes c ON v.cliente_id = c.id
      WHERE v.status != 'EXCLUIDA'
      ORDER BY v.created_at DESC
    `,
      )
      .all() as any[];

    const today = new Date().toISOString().split("T")[0];

    const mapped = rawData.map((item) => {
        let calculatedVencimento = item.vencimento;
        
        // Use updated dynamic logic to recalculate vencimento if client rule exists
        const dynamicVencimento = calcularVencimentoForCliente(db, item.data_emissao_cte || item.data_nf, item.cliente_id);
        if (dynamicVencimento) {
            calculatedVencimento = dynamicVencimento;
        }

        const date = item.data_recebimento || calculatedVencimento;

        return {
          ...item,
          date,
          situacao:
            item.status === "PAGO"
              ? "Pago"
              : item.status === "RETIDO"
                ? "Retido"
                : date < today
                  ? "Atrasado"
                  : "Pendente",
        };
    });

    res.json(mapped);
  });

  app.get("/api/viagens/duplicadas-nf/count", (req, res) => {
    try {
      const count = db.prepare(`
        SELECT COUNT(*) as count FROM (
          SELECT nota_fiscal
          FROM viagens
          WHERE nota_fiscal IS NOT NULL AND nota_fiscal != ''
          GROUP BY nota_fiscal
          HAVING COUNT(id) > 1
        )
      `).get() as { count: number };
      res.json(count);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/viagens/duplicadas-cte/count", (req, res) => {
    try {
      const count = db.prepare(`
        SELECT COUNT(*) as count FROM (
          SELECT cte
          FROM viagens
          WHERE cte IS NOT NULL AND cte != ''
          GROUP BY cte
          HAVING COUNT(id) > 1
        )
      `).get() as { count: number };
      res.json(count);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/viagens/duplicadas-nf", (req, res) => {
    try {
      const duplicadas = db.prepare(`
        SELECT nota_fiscal
        FROM viagens
        WHERE nota_fiscal IS NOT NULL AND nota_fiscal != ''
        GROUP BY nota_fiscal
        HAVING COUNT(id) > 1
      `).all() as { nota_fiscal: string }[];

      if (duplicadas.length === 0) {
        return res.json([]);
      }

      const nfs = duplicadas.map(d => d.nota_fiscal);
      const placeholders = nfs.map(() => "?").join(",");

      const items = db.prepare(`
        SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome
        FROM viagens v
        LEFT JOIN motoristas m ON v.motorista_id = m.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE v.nota_fiscal IN (${placeholders})
        ORDER BY v.nota_fiscal, v.created_at DESC
      `).all(...nfs);

      res.json(items);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/viagens/duplicadas-cte", (req, res) => {
    try {
      const duplicadas = db.prepare(`
        SELECT cte
        FROM viagens
        WHERE cte IS NOT NULL AND cte != ''
        GROUP BY cte
        HAVING COUNT(id) > 1
      `).all() as { cte: string }[];

      if (duplicadas.length === 0) {
        return res.json([]);
      }

      const ctes = duplicadas.map(d => d.cte);
      const placeholders = ctes.map(() => "?").join(",");

      const items = db.prepare(`
        SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome
        FROM viagens v
        LEFT JOIN motoristas m ON v.motorista_id = m.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE v.cte IN (${placeholders})
        ORDER BY v.cte, v.created_at DESC
      `).all(...ctes);

      res.json(items);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

function calcularPersonalizado(cliente: any, day: number, month: number, year: number): string | null {
  let rules: any[] = [];
  if (cliente.regras_personalizadas) {
    try {
      rules = typeof cliente.regras_personalizadas === 'string'
        ? JSON.parse(cliente.regras_personalizadas)
        : cliente.regras_personalizadas;
    } catch (e) {
      console.error("Error parsing rules:", e);
    }
  }

  if (!Array.isArray(rules) || rules.length === 0) {
    if (cliente.personalizado_inicio && cliente.personalizado_vencimento) {
      rules = [{
        inicio: parseInt(cliente.personalizado_inicio),
        fim: parseInt(cliente.personalizado_fim),
        vencimento: parseInt(cliente.personalizado_vencimento),
        referencia_mes: 'mes_seguinte'
      }];
    }
  }

  if (Array.isArray(rules)) {
    for (const rule of rules) {
      const start = parseInt(rule.inicio);
      const end = parseInt(rule.fim);
      const payDay = parseInt(rule.vencimento);

      if (!isNaN(start) && !isNaN(end) && !isNaN(payDay)) {
        let isMatch = false;
        if (start <= end) {
          if (day >= start && day <= end) isMatch = true;
        } else {
          if (day >= start || day <= end) isMatch = true;
        }

        if (isMatch) {
          let pMonth = month;
          let pYear = year;
          const ref = rule.referencia_mes || 'mes_seguinte';

          if (ref === 'mesmo_mes') {
            pMonth = month;
          } else if (ref === 'mes_seguinte') {
            pMonth = month + 1;
          } else if (ref === 'mes_fim_intervalo') {
            if (start > end) {
              if (day >= start) {
                pMonth = month + 1;
              } else {
                pMonth = month;
              }
            } else {
              pMonth = month;
            }
          }

          if (pMonth > 12) {
            pMonth = 1;
            pYear += 1;
          }
          const v = new Date(pYear, pMonth - 1, payDay);
          return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
        }
      }
    }
  }
  return null;
}

function calcularRecebimentoForCliente(db: any, dataEmissaoCte: string | null | undefined, clienteId: any): string | null {
  if (!dataEmissaoCte) {
    return null;
  }
  
  const cleanDate = dataEmissaoCte.substring(0, 10);
  const parts = cleanDate.split("-");
  if (parts.length !== 3) {
    return null;
  }
  
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  
  if (isNaN(year) || isNaN(month) || isNaN(day)) {
    return null;
  }

  if (clienteId) {
    const cliente = db.prepare("SELECT tipo_vencimento, regras_personalizadas, personalizado_inicio, personalizado_fim, personalizado_vencimento, vencimento_igual_previsao, dias_vencimento, quinzena_dia_15, quinzena_dia_31 FROM clientes WHERE id = ?").get(clienteId) as any;
    if (cliente && (cliente.vencimento_igual_previsao === 1 || cliente.vencimento_igual_previsao === true)) {
      let vencimentoCalculado = null;
      if (cliente.tipo_vencimento === 'PERSONALIZADO') {
        vencimentoCalculado = calcularPersonalizado(cliente, day, month, year);
      }
      
      if (!vencimentoCalculado) {
        const tipo = cliente.tipo_vencimento || 'DIAS';
        if (tipo === 'DIAS') {
          const dias = cliente.dias_vencimento !== null && cliente.dias_vencimento !== undefined && cliente.dias_vencimento !== ""
            ? Number(cliente.dias_vencimento)
            : 0;
          const date = new Date(year, month - 1, day);
          date.setDate(date.getDate() + dias);
          const yyyy = date.getFullYear();
          const mm = String(date.getMonth() + 1).padStart(2, '0');
          const dd = String(date.getDate()).padStart(2, '0');
          vencimentoCalculado = `${yyyy}-${mm}-${dd}`;
        } else if (tipo === 'QUINZENA' && cliente.quinzena_dia_15 && cliente.quinzena_dia_31) {
          let pMonth = month;
          let pYear = year;
          if (pMonth > 11) {
            pMonth = 0;
            pYear += 1;
          }
          if (day >= 1 && day <= 15) {
            const v = new Date(pYear, pMonth - 1, cliente.quinzena_dia_15);
            vencimentoCalculado = `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
          } else if (day >= 16 && day <= 31) {
            const v = new Date(pYear, pMonth - 1, cliente.quinzena_dia_31);
            vencimentoCalculado = `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
          }
        }
      }
      if (vencimentoCalculado) {
        return vencimentoCalculado;
      }
    }
  }
  
  let targetYear = year;
  let targetMonth = month;
  let targetDay = 21;

  if (day >= 1 && day <= 10) {
    targetDay = 21;
    targetMonth = month;
    targetYear = year;
  } else if (day >= 11 && day <= 20) {
    targetDay = 1;
    targetMonth = month + 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  } else {
    targetDay = 11;
    targetMonth = month + 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  }
  
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
}

function calcularVencimentoForCliente(db: any, dataEmissao: string | null | undefined, clienteId: any): string | null {
  if (!dataEmissao || !clienteId) {
    return null;
  }
  
  const cliente = db.prepare("SELECT tipo_vencimento, dias_vencimento, quinzena_dia_15, quinzena_dia_31, personalizado_inicio, personalizado_fim, personalizado_vencimento, regras_personalizadas, vencimento_igual_previsao FROM clientes WHERE id = ?").get(clienteId) as any;
  if (!cliente) {
    return null;
  }

  const cleanDate = dataEmissao.substring(0, 10);
  const parts = cleanDate.split("-");
  if (parts.length !== 3) {
    return null;
  }

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  if (isNaN(year) || isNaN(month) || isNaN(day)) {
    return null;
  }

  if (cliente.tipo_vencimento === 'PERSONALIZADO') {
    const customDate = calcularPersonalizado(cliente, day, month, year);
    if (customDate) return customDate;
  }

  const tipo = cliente.tipo_vencimento || 'DIAS';

  if (tipo === 'DIAS') {
    const dias = cliente.dias_vencimento !== null && cliente.dias_vencimento !== undefined && cliente.dias_vencimento !== ""
      ? Number(cliente.dias_vencimento)
      : 0;
    const date = new Date(year, month - 1, day);
    date.setDate(date.getDate() + dias);
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  if (tipo === 'QUINZENA' && cliente.quinzena_dia_15 && cliente.quinzena_dia_31) {
    let pMonth = month;
    let pYear = year;
    if (pMonth > 11) {
      pMonth = 0;
      pYear += 1;
    }
    if (day >= 1 && day <= 15) {
      const v = new Date(pYear, pMonth, Number(cliente.quinzena_dia_15));
      return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
    } else {
      const v = new Date(pYear, pMonth, Number(cliente.quinzena_dia_31));
      return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
    }
  }

  // Fallback
  const dias = cliente.dias_vencimento !== null && cliente.dias_vencimento !== undefined && cliente.dias_vencimento !== ""
    ? Number(cliente.dias_vencimento)
    : 30;
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + dias);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

  app.get("/api/viagens/diag-duplicate-complements/count", (req, res) => {
    try {
      const rows = db.prepare(`
        SELECT parent_cte_id
        FROM viagens
        WHERE parent_cte_id IS NOT NULL
        GROUP BY parent_cte_id
        HAVING COUNT(*) > 1
      `).all() as any[];
      res.json({ count: rows.length });
    } catch (err: any) {
      console.error("Erro na contagem de complementares duplicados:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/viagens/diag-duplicate-complements", (req, res) => {
    try {
      const duplicates = db.prepare(`
        SELECT parent_cte_id, COUNT(*) as child_count
        FROM viagens
        WHERE parent_cte_id IS NOT NULL
        GROUP BY parent_cte_id
        HAVING child_count > 1
      `).all() as any[];

      const result = [];
      for (const dup of duplicates) {
        const parent = db.prepare(`
          SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome 
          FROM viagens v
          LEFT JOIN motoristas m ON v.motorista_id = m.id
          LEFT JOIN clientes c ON v.cliente_id = c.id
          WHERE v.id = ?
        `).get(dup.parent_cte_id) as any;

        const children = db.prepare(`
          SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome
          FROM viagens v
          LEFT JOIN motoristas m ON v.motorista_id = m.id
          LEFT JOIN clientes c ON v.cliente_id = c.id
          WHERE v.parent_cte_id = ?
          ORDER BY v.cte DESC, v.id DESC
        `).all(dup.parent_cte_id) as any[];

        if (parent) {
          result.push({
            parent,
            children,
            child_count: dup.child_count
          });
        }
      }

      res.json({ success: true, duplicates: result });
    } catch (err: any) {
      console.error("Erro no diagnóstico de complementares:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/viagens/resolve-duplicate-complements", (req, res) => {
    try {
      const { parent_cte_id, keep_child_id } = req.body;
      if (!parent_cte_id || !keep_child_id) {
        return res.status(400).json({ error: "Parâmetros inválidos." });
      }

      const childToKeep = db.prepare("SELECT id, cte FROM viagens WHERE id = ? AND parent_cte_id = ?").get(keep_child_id, parent_cte_id) as any;
      if (!childToKeep) {
        return res.status(404).json({ error: "Complementar a manter não encontrado ou não pertence a este CT-e original." });
      }

      const childrenToDelete = db.prepare("SELECT id, cte FROM viagens WHERE parent_cte_id = ? AND id != ?").all(parent_cte_id, keep_child_id) as any[];

      const deleteStmt = db.prepare("DELETE FROM viagens WHERE id = ?");
      for (const deleteCh of childrenToDelete) {
        deleteStmt.run(deleteCh.id);
        
        db.prepare(`
          INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
          VALUES (?, ?, ?)
        `).run(
          parent_cte_id,
          "EXCLUSÃO DE COMPLEMENTAR DUPLICADO",
          `O CT-e complementar duplicado nº ${deleteCh.cte} (ID: ${deleteCh.id}) foi excluído para manter apenas o CT-e complementar nº ${childToKeep.cte} (ID: ${childToKeep.id}).`
        );
      }

      res.json({ success: true, deleted: childrenToDelete.map(c => c.cte) });
    } catch (err: any) {
      console.error("Erro ao resolver complementar duplicado:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/viagens/auto-resolve-all-duplicates", (req, res) => {
    try {
      const duplicates = db.prepare(`
        SELECT parent_cte_id, COUNT(*) as child_count
        FROM viagens
        WHERE parent_cte_id IS NOT NULL
        GROUP BY parent_cte_id
        HAVING child_count > 1
      `).all() as any[];

      let totalDeleted = 0;
      const details = [];

      for (const dup of duplicates) {
        const children = db.prepare(`
          SELECT id, cte FROM viagens 
          WHERE parent_cte_id = ? 
          ORDER BY cte DESC, id DESC
        `).all(dup.parent_cte_id) as any[];

        if (children.length > 1) {
          const keep = children[0];
          const toDelete = children.slice(1);

          const deleteStmt = db.prepare("DELETE FROM viagens WHERE id = ?");
          for (const target of toDelete) {
            deleteStmt.run(target.id);
            totalDeleted++;

            db.prepare(`
              INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
              VALUES (?, ?, ?)
            `).run(
              dup.parent_cte_id,
              "RESOLUÇÃO AUTO DUPLICADO",
              `O CT-e complementar nº ${target.cte} (ID: ${target.id}) foi removido automaticamente por ser uma duplicidade do CT-e complementar ativo nº ${keep.cte}.`
            );
          }

          details.push({
            parent_id: dup.parent_cte_id,
            kept: keep.cte,
            deleted: toDelete.map(t => t.cte)
          });
        }
      }

      res.json({ success: true, totalDeleted, details });
    } catch (err: any) {
      console.error("Erro na auto-resolução de complementares:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/viagens/motorista/:nome", (req, res) => {
    try {
      const nome = req.params.nome;
      const viagens = db
        .prepare(`
          SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome
          FROM viagens v
          LEFT JOIN motoristas m ON v.motorista_id = m.id
          LEFT JOIN clientes c ON v.cliente_id = c.id
          WHERE m.nome = ?
          ORDER BY v.data_nf DESC, v.cte DESC
        `)
        .all(nome);
      res.json(viagens);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/viagens", (req, res) => {
    const viagens = db
      .prepare(
        `
      SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome, c.pagamento_quinzenal
      FROM viagens v
      LEFT JOIN motoristas m ON v.motorista_id = m.id
      LEFT JOIN clientes c ON v.cliente_id = c.id
      ORDER BY v.created_at DESC
    `,
      )
      .all();
    res.json(viagens);
  });

  app.post("/api/viagens/verificar-nfs", (req, res) => {
    try {
      const { items } = req.body;
      if (!items || !Array.isArray(items)) {
        return res.status(400).json({ error: "Itens inválidos." });
      }

      const conflicts = [];
      const stmt = db.prepare(`
        SELECT v.id, v.cte, v.created_at, v.data_nf, v.total, c.razao_social as cliente_nome, v.chave_cte, v.nota_fiscal
        FROM viagens v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE (v.nota_fiscal = ? AND v.nota_fiscal IS NOT NULL AND v.nota_fiscal != '')
           OR (v.cte = ? AND v.cte IS NOT NULL AND v.cte != 0)
           OR (v.chave_cte = ? AND v.chave_cte IS NOT NULL AND v.chave_cte != '')
           OR (v.chave_cte = ? AND v.chave_cte IS NOT NULL AND v.chave_cte != '')
      `);

      for (const item of items) {
        const nfVal = item.nota_fiscal || "";
        const cteVal = parseInt(item.cte) || 0;
        const chaveCteVal = item.chave_cte || "";
        const refChCteVal = item.referenced_chave_cte || "";
        const isSupplementary = !!item.is_supplementary;
        
        if (!nfVal && !refChCteVal && !cteVal && !chaveCteVal) continue;

        const rows = stmt.all(nfVal, cteVal, chaveCteVal, refChCteVal) as any[];
        if (rows && rows.length > 0) {
          const previousCtes = rows.map(row => {
            let formattedDate = row.created_at;
            if (row.created_at) {
              try {
                const cleanStr = row.created_at.replace("T", " ").replace("Z", "");
                const parts = cleanStr.split(" ");
                const dateParts = parts[0].split("-");
                if (dateParts.length === 3) {
                  const year = dateParts[0];
                  const month = dateParts[1];
                  const day = dateParts[2];
                  const time = parts[1] ? parts[1].substring(0, 5) : "00:00";
                  formattedDate = `${day}/${month}/${year} às ${time}`;
                }
              } catch (e) {
                // Ignore
              }
            }

            const is_exact_key_match = !!(refChCteVal && row.chave_cte === refChCteVal);
            const is_same_cte = !!(cteVal && row.cte === cteVal);
            const is_same_nf = !!(nfVal && row.nota_fiscal === nfVal);
            const is_same_key = !!(chaveCteVal && row.chave_cte === chaveCteVal);

            return {
              id: row.id,
              cte: row.cte,
              nota_fiscal: row.nota_fiscal,
              chave_cte: row.chave_cte,
              created_at_br: formattedDate,
              total: row.total,
              cliente_nome: row.cliente_nome,
              is_exact_key_match: is_exact_key_match,
              is_same_cte: is_same_cte,
              is_same_nf: is_same_nf,
              is_same_key: is_same_key
            };
          });

          const hasExactKeyMatch = previousCtes.some(p => p.is_exact_key_match);
          const hasSameCte = previousCtes.some(p => p.is_same_cte);
          const hasSameNf = previousCtes.some(p => p.is_same_nf);
          const hasSameKey = previousCtes.some(p => p.is_same_key);

          let existing_complement = null;
          let parent_cte_id_found = null;

          const exactKeyMatchRow = previousCtes.find(p => p.is_exact_key_match);
          if (exactKeyMatchRow) {
            parent_cte_id_found = exactKeyMatchRow.id;
          } else {
            const sameNfRow = previousCtes.find(p => p.is_same_nf);
            if (sameNfRow) {
              parent_cte_id_found = sameNfRow.id;
            } else if (previousCtes.length > 0) {
              parent_cte_id_found = previousCtes[0].id;
            }
          }

          if (parent_cte_id_found) {
            const existingComp = db.prepare(`
              SELECT id, cte, created_at, total 
              FROM viagens 
              WHERE parent_cte_id = ? 
              LIMIT 1
            `).get(parent_cte_id_found) as any;

            if (existingComp) {
              let formattedCompDate = existingComp.created_at;
              if (existingComp.created_at) {
                try {
                  const cleanStr = existingComp.created_at.replace("T", " ").replace("Z", "");
                  const parts = cleanStr.split(" ");
                  const dateParts = parts[0].split("-");
                  if (dateParts.length === 3) {
                    const year = dateParts[0];
                    const month = dateParts[1];
                    const day = dateParts[2];
                    const time = parts[1] ? parts[1].substring(0, 5) : "00:00";
                    formattedCompDate = `${day}/${month}/${year} às ${time}`;
                  }
                } catch (e) {}
              }

              existing_complement = {
                id: existingComp.id,
                cte: existingComp.cte,
                created_at_br: formattedCompDate,
                total: existingComp.total
              };
            }
          }

          if (isSupplementary || hasExactKeyMatch || existing_complement) {
            conflicts.push({
              nota_fiscal: item.nota_fiscal,
              novo_cte: item.cte,
              chave_cte: item.chave_cte,
              referenced_chave_cte: item.referenced_chave_cte,
              is_supplementary: isSupplementary,
              has_exact_key_match: hasExactKeyMatch,
              has_same_cte: hasSameCte,
              has_same_nf: hasSameNf,
              has_same_key: hasSameKey,
              existing_complement,
              previousCtes
            });
          }
        }
      }

      res.json({ conflitos: conflicts });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Erro ao verificar Notas Fiscais." });
    }
  });

  app.post("/api/viagens/verificar-ctes", (req, res) => {
    try {
      const { ctes } = req.body;
      if (!ctes || !Array.isArray(ctes)) {
        return res.status(400).json({ error: "CT-es inválidos." });
      }

      const results = [];
      const stmt = db.prepare(`
        SELECT v.id, v.cte, v.created_at, v.data_nf, v.total, c.razao_social as cliente_nome 
        FROM viagens v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE v.cte = ?
      `);

      for (const cte of ctes) {
        if (!cte) continue;
        const row = stmt.get(cte) as any;
        if (row) {
          let formattedCreatedAt = row.created_at;
          if (row.created_at) {
            try {
              const cleanStr = row.created_at.replace("T", " ").replace("Z", "");
              const parts = cleanStr.split(" ");
              const dateParts = parts[0].split("-");
              if (dateParts.length === 3) {
                const year = dateParts[0];
                const month = dateParts[1];
                const day = dateParts[2];
                const time = parts[1] ? parts[1].substring(0, 5) : "00:00";
                formattedCreatedAt = `${day}/${month}/${year} às ${time}`;
              }
            } catch (err) {
              // use default
            }
          }
          results.push({
            ...row,
            created_at_br: formattedCreatedAt
          });
        }
      }

      res.json({ duplicados: results });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Erro ao verificar CT-es." });
    }
  });

  app.post("/api/viagens/importar-xml", (req, res) => {
    try {
      const { viagens } = req.body;

      const getClienteByCnpj = db.prepare(
         "SELECT id FROM clientes WHERE cnpj = ?",
      );

      const insertMotorista = db.prepare(
        "INSERT INTO motoristas (nome, cm, placas_carretas, ativo) VALUES (?, ?, ?, 1)",
      );
      const getMotoristaByName = db.prepare(
        "SELECT id, cm, placas_carretas, filial FROM motoristas WHERE nome = ?",
      );
      const updateMotoristaProfile = db.prepare(
        "UPDATE motoristas SET ativo = 1, cm = COALESCE(?, cm), placas_carretas = COALESCE(?, placas_carretas) WHERE id = ?",
      );

      const insertProduto = db.prepare(
        "INSERT OR IGNORE INTO produtos (nome) VALUES (?)",
      );

      const insertViagem = db.prepare(`
        INSERT INTO viagens (
          data_nf, nota_fiscal, cte, chave_cte, parent_cte_id, total, frete, 
          motorista_id, cliente_id, vencimento, status, placas_carretas,
          coleta, destino, produto, cm,
          quantidade, tarifa_m3, icms, percentual_icms,
          data_emissao_cte, data_recebimento, observacoes, filial
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDENTE', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const transaction = db.transaction((viagensItems) => {
        let currentCte = null;
        try {
          // Sort items so that parent/original CT-es are indexed/processed first,
          // ensuring that when we process complementary CT-es, the root is already in the database.
          const sortedItems = [...viagensItems].sort((a, b) => {
            const aComp = a.is_supplementary || a.referenced_chave_cte ? 1 : 0;
            const bComp = b.is_supplementary || b.referenced_chave_cte ? 1 : 0;
            return aComp - bComp;
          });

          for (const item of sortedItems) {
            currentCte = item.cte;
            if (item.cte) {
              // Se o CT-e estava na lista de excluídos/cancelados, removemos do histórico de exclusão
              // para permitir que o usuário faça a re-importação do XML com sucesso.
              db.prepare("DELETE FROM viagens_excluidas WHERE cte = ?").run(item.cte);
            }
            let cliente_id = null;
            if (item.cliente && item.cliente.cnpj) {
              const row = getClienteByCnpj.get(item.cliente.cnpj) as any;
              if (row) {
                cliente_id = row.id;
                // DO NOT update rules of existing clients!
                // All re-editions of client rules will be done manually on the Clientes page.
              } else {
                const pagamento_quinzenal = item.nova_regra_tipo === "QUINZENA" ? 1 : 0;
                const insertCliente = db.prepare(`
                  INSERT INTO clientes (razao_social, cnpj, tipo_vencimento, dias_vencimento, quinzena_dia_15, quinzena_dia_31, personalizado_inicio, personalizado_fim, personalizado_vencimento, pagamento_quinzenal, ativo) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                `);
                const result = insertCliente.run(
                   item.cliente.razao_social || "Desconhecido",
                   item.cliente.cnpj,
                   item.nova_regra_tipo || 'DIAS',
                   item.nova_regra_dias || null,
                   item.nova_regra_quinzena_dia_15 || null,
                   item.nova_regra_quinzena_dia_31 || null,
                   item.nova_regra_personalizado_inicio || null,
                   item.nova_regra_personalizado_fim || null,
                   item.nova_regra_personalizado_vencimento || null,
                   pagamento_quinzenal
                );
                cliente_id = result.lastInsertRowid;
              }
            }

            let motorista_id = null;
            let motorista_filial = 'WORK-ES';
            if (item.motorista_nome) {
              const row = getMotoristaByName.get(item.motorista_nome) as any;
              if (row) {
                motorista_id = row.id;
                motorista_filial = row.filial || 'WORK-ES';
                if (item.cm || item.placas_carretas) {
                  updateMotoristaProfile.run(item.cm || row.cm, item.placas_carretas || row.placas_carretas, motorista_id);
                } else {
                  db.prepare("UPDATE motoristas SET ativo = 1 WHERE id = ?").run(motorista_id);
                }
              } else {
                const result = insertMotorista.run(item.motorista_nome, item.cm || null, item.placas_carretas || null);
                motorista_id = result.lastInsertRowid;
                motorista_filial = 'WORK-ES';
              }
            }

            if (item.produto) {
              insertProduto.run(item.produto);
            }

            const data_emissao_cte = item.data_emissao_cte || null;
            const data_recebimento = item.previsao || calcularRecebimentoForCliente(db, data_emissao_cte, cliente_id);
            const vencimento = item.vencimento || calcularVencimentoForCliente(db, data_emissao_cte || item.data_nf, cliente_id);

            const itemIsComplemento = !!(item.is_complemento || item.is_supplementary);

            // Delete old CT-e if option 3 (substituto) was selected
            let xmlComplementosToTransfer: { id: number; cte: number }[] = [];
            if (itemIsComplemento && item.parent_cte_id && item.substitute_id) {
              // Option 2: substituting a complementar -> Delete ALL pre-existing complementars to guarantee exactly ONE
              try {
                db.prepare("DELETE FROM viagens WHERE parent_cte_id = ?").run(item.parent_cte_id);
              } catch (err) {
                console.error("Erro ao deletar complementares existentes para o parent no XML import:", err);
              }
            } else if (item.substitute_id) {
              try {
                xmlComplementosToTransfer = db.prepare("SELECT id, cte FROM viagens WHERE parent_cte_id = ?").all(item.substitute_id) as { id: number; cte: number }[];
              } catch (err) {
                console.error("Erro ao achar complementares associados para transferir no XML import:", err);
              }
              db.prepare("DELETE FROM viagens WHERE id = ?").run(item.substitute_id);
            }

            let parent_cte_id = itemIsComplemento ? (item.parent_cte_id || null) : null;
            let is_complemento = itemIsComplemento;

            // Auto-associate parent_cte_id by referenced_chave_cte if parents exist in database
            const refKey = item.referenced_chave_cte || "";
            if (!parent_cte_id && refKey) {
              const parentRow = db.prepare("SELECT id, nota_fiscal FROM viagens WHERE chave_cte = ?").get(refKey) as { id: number, nota_fiscal: string } | undefined;
              if (parentRow) {
                parent_cte_id = parentRow.id;
                is_complemento = true;
                if (!item.nota_fiscal && parentRow.nota_fiscal) {
                  item.nota_fiscal = parentRow.nota_fiscal;
                }
              }
            }

            let observacoes = item.observacoes || null;
            if (is_complemento && parent_cte_id) {
              observacoes = observacoes 
                ? `COMPLEMENTO DO CT-E\n${observacoes}`
                : `COMPLEMENTO DO CT-E`;
            }

            const runResult = insertViagem.run(
              item.data_nf || null,
              item.nota_fiscal || null,
              item.cte || null,
              item.chave_cte || null,
              parent_cte_id,
              item.total || 0,
              item.frete || 0,
              motorista_id,
              cliente_id,
              vencimento || null,
              item.placas_carretas || null,
              item.coleta || null,
              item.destino || null,
              item.produto || null,
              item.cm || null,
              item.quantidade || 0,
              item.tarifa_m3 || 0,
              item.icms || 0,
              item.percentual_icms || 0,
              data_emissao_cte,
              data_recebimento,
              observacoes,
              motorista_filial
            );

            const newViagemId = runResult.lastInsertRowid;

            // Transfer any complementos from the old/substituted CT-e to this new one
            if (item.substitute_id && xmlComplementosToTransfer.length > 0) {
              try {
                const updateStmt = db.prepare("UPDATE viagens SET parent_cte_id = ? WHERE id = ?");
                for (const comp of xmlComplementosToTransfer) {
                  updateStmt.run(newViagemId, comp.id);
                  db.prepare(`
                    INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
                    VALUES (?, ?, ?)
                  `).run(
                    comp.id,
                    "RE-VÍNCULO DE COMPLEMENTAR",
                    `Este complemento foi re-vinculado ao novo CT-e nº ${item.cte} (ID: ${newViagemId}) substituindo o antigo original (ID original anterior: ${item.substitute_id}).`
                  );
                }
                
                db.prepare(`
                  INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
                  VALUES (?, ?, ?)
                `).run(
                  newViagemId,
                  "COMPLEMENTARES HERDADOS",
                  `Este novo registro herdou os seguintes CT-es complementares do registro substituído: ${xmlComplementosToTransfer.map(c => `CT-e #${c.cte}`).join(", ")}.`
                );
              } catch (err) {
                console.error("Erro ao transferir complementares no XML import:", err);
              }
            }

            // Save history logs
            if (item.substitute_id) {
              db.prepare(`
                INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
                VALUES (?, ?, ?)
              `).run(
                newViagemId, 
                "SUBSTITUIÇÃO DE CT-E", 
                `Este registro substituiu o CT-e anterior nº ${item.cte} (ID anterior: ${item.substitute_id}) que havia sido cadastrado originalmente.`
              );
            } else if (itemIsComplemento && item.parent_cte_id) {
              db.prepare(`
                INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
                VALUES (?, ?, ?)
              `).run(
                newViagemId, 
                "REGISTRO DE COMPLEMENTO", 
                `Criado como lançamento de pagamento parcial complementar do CT-e original #${item.cte} (ID original: ${item.parent_cte_id}).`
              );
              try {
                db.prepare(`
                  INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
                  VALUES (?, ?, ?)
                `).run(
                  item.parent_cte_id, 
                  "COMPLEMENTO VINCULADO", 
                  `Novo pagamento parcial complementar registrado com sucesso (ID do Complemento: ${newViagemId}).`
                );
              } catch (e) {
                // Ignore if original is deleted
              }
            }
          }
        } catch (e: any) {
          throw new Error(`Erro no CT-e ${currentCte}: ${e.message}`);
        }
      });

      transaction(viagens);
      res.json({ success: true });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Erro ao importar CT-es" });
    }
  });

  app.post("/api/viagens", (req, res) => {
    try {
      const data = req.body;
      
      if (data.cte) {
        const isExcluded = db.prepare("SELECT id FROM viagens_excluidas WHERE cte = ?").get(data.cte);
        if (isExcluded) {
          return res.status(400).json({ error: "Este CT-e já foi cancelado/excluído previamente. Não é permitido salvar dados vinculados a CT-es excluídos." });
        }
      }
      
      // Resolve motorista by name
      let motorista_id = data.motorista_id || null;
      if (data.motorista_nome) {
        const row = db.prepare("SELECT id, cm, placas_carretas FROM motoristas WHERE nome = ?").get(data.motorista_nome) as any;
        if (row) {
          motorista_id = row.id;
          if (data.cm || data.placas_carretas) {
            db.prepare("UPDATE motoristas SET ativo = 1, cm = COALESCE(?, cm), placas_carretas = COALESCE(?, placas_carretas) WHERE id = ?").run(data.cm || row.cm, data.placas_carretas || row.placas_carretas, motorista_id);
          } else {
            db.prepare("UPDATE motoristas SET ativo = 1 WHERE id = ?").run(motorista_id);
          }
        }
        else {
          const mInfo = db.prepare("INSERT INTO motoristas (nome, cm, placas_carretas, ativo) VALUES (?, ?, ?, 1)").run(data.motorista_nome, data.cm || null, data.placas_carretas || null);
          motorista_id = mInfo.lastInsertRowid;
        }
      }

      if (data.produto) {
        db.prepare("INSERT OR IGNORE INTO produtos (nome) VALUES (?)").run(data.produto);
      }

      const data_emissao_cte = data.data_emissao_cte || null;
      const data_recebimento = data.data_recebimento !== undefined && data.data_recebimento !== null && data.data_recebimento !== ""
        ? data.data_recebimento 
        : calcularRecebimentoForCliente(db, data_emissao_cte, data.cliente_id);

      const vencimento = data.vencimento !== undefined && data.vencimento !== null && data.vencimento !== ""
        ? data.vencimento
        : calcularVencimentoForCliente(db, data_emissao_cte || data.data_nf, data.cliente_id);

      let manualComplementosToTransfer: { id: number; cte: number }[] = [];
      if (data.is_complemento && data.parent_cte_id && data.substitute_id) {
        // Option 2: substituting a complementar -> Delete ALL pre-existing complementars to guarantee exactly ONE
        try {
          db.prepare("DELETE FROM viagens WHERE parent_cte_id = ?").run(data.parent_cte_id);
        } catch (err) {
          console.error("Erro ao deletar complementares existentes para o parent no manual save:", err);
        }
      } else if (data.substitute_id) {
        try {
          manualComplementosToTransfer = db.prepare("SELECT id, cte FROM viagens WHERE parent_cte_id = ?").all(data.substitute_id) as { id: number; cte: number }[];
        } catch (err) {
          console.error("Erro ao achar complementares associados para transferir no manual save:", err);
        }
        db.prepare("DELETE FROM viagens WHERE id = ?").run(data.substitute_id);
      }

      const parent_cte_id = data.is_complemento ? (data.parent_cte_id || null) : null;
      let observacoes = data.observacoes || null;
      if (data.is_complemento && data.parent_cte_id) {
        observacoes = observacoes 
          ? `COMPLEMENTO DO CT-E\n${observacoes}`
          : `COMPLEMENTO DO CT-E`;
      }

      const stmt = db.prepare(`
        INSERT INTO viagens (
          data_nf, nota_fiscal, cte, chave_cte, parent_cte_id, status, motorista_id, cm, placas_carretas, 
          cliente_id, coleta, destino, produto, quantidade, tarifa_m3, 
          frete, icms, total, percentual_icms, filial, vencimento, observacoes,
          data_emissao_cte, data_recebimento
        ) VALUES (
          @data_nf, @nota_fiscal, @cte, @chave_cte, @parent_cte_id, @status, @motorista_id, @cm, @placas_carretas,
          @cliente_id, @coleta, @destino, @produto, @quantidade, @tarifa_m3,
          @frete, @icms, @total, @percentual_icms, @filial, @vencimento, @observacoes,
          @data_emissao_cte, @data_recebimento
        )
      `);

      const info = stmt.run({
        data_nf: data.data_nf || null,
        nota_fiscal: data.nota_fiscal || null,
        cte: data.cte || null,
        chave_cte: data.chave_cte || null,
        parent_cte_id: parent_cte_id,
        status: data.status || "PENDENTE",
        motorista_id: motorista_id,
        cm: data.cm || null,
        placas_carretas: data.placas_carretas || null,
        cliente_id: data.cliente_id || null,
        coleta: data.coleta || null,
        destino: data.destino || null,
        produto: data.produto || null,
        quantidade: data.quantidade || null,
        tarifa_m3: data.tarifa_m3 || null,
        frete: data.frete || null,
        icms: data.icms || null,
        total: data.total || null,
        percentual_icms: data.percentual_icms || null,
        filial: data.filial || null,
        vencimento: vencimento,
        observacoes: observacoes,
        data_emissao_cte: data_emissao_cte,
        data_recebimento: data_recebimento,
      });

      const newViagemId = info.lastInsertRowid;

      // Transfer any complementos from the old/substituted CT-e to this new one
      if (data.substitute_id && manualComplementosToTransfer.length > 0) {
        try {
          const updateStmt = db.prepare("UPDATE viagens SET parent_cte_id = ? WHERE id = ?");
          for (const comp of manualComplementosToTransfer) {
            updateStmt.run(newViagemId, comp.id);
            db.prepare(`
              INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
              VALUES (?, ?, ?)
            `).run(
              comp.id,
              "RE-VÍNCULO DE COMPLEMENTAR",
              `Este complemento foi re-vinculado ao novo CT-e nº ${data.cte} (ID: ${newViagemId}) substituindo o antigo original (ID original anterior: ${data.substitute_id}).`
            );
          }
          
          db.prepare(`
            INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
            VALUES (?, ?, ?)
          `).run(
            newViagemId,
            "COMPLEMENTARES HERDADOS",
            `Este novo registro herdou os seguintes CT-es complementares do registro substituído: ${manualComplementosToTransfer.map(c => `CT-e #${c.cte}`).join(", ")}.`
          );
        } catch (err) {
          console.error("Erro ao transferir complementares no manual save:", err);
        }
      }

      // History logs
      if (data.substitute_id) {
        db.prepare(`
          INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
          VALUES (?, ?, ?)
        `).run(
          newViagemId, 
          "SUBSTITUIÇÃO DE CT-E", 
          `Este registro substituiu o CT-e anterior nº ${data.cte} (ID anterior: ${data.substitute_id}) que havia sido cadastrado originalmente.`
        );
      } else if (data.is_complemento && data.parent_cte_id) {
        db.prepare(`
          INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
          VALUES (?, ?, ?)
        `).run(
          newViagemId, 
          "REGISTRO DE COMPLEMENTO", 
          `Criado como lançamento de pagamento parcial complementar do CT-e original #${data.cte} (ID original: ${data.parent_cte_id}).`
        );
        try {
          db.prepare(`
            INSERT INTO viagem_historico (viagem_id, motivo, detalhes) 
            VALUES (?, ?, ?)
          `).run(
            data.parent_cte_id, 
            "COMPLEMENTO VINCULADO", 
            `Novo pagamento parcial complementar registrado com sucesso (ID do Complemento: ${newViagemId}).`
          );
        } catch (e) {
          // Ignore
        }
      }

      res.json({ id: newViagemId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/viagens/:id", (req, res) => {
    try {
      const id = req.params.id;
      const viagem = db.prepare(`SELECT v.*, m.nome as motorista_nome FROM viagens v LEFT JOIN motoristas m ON v.motorista_id = m.id WHERE v.id = ?`).get(id);
      if (!viagem) {
        res.status(404).json({ error: "Viagem não encontrada" });
        return;
      }
      res.json(viagem);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/viagens/:id", (req, res) => {
    try {
      const id = req.params.id;
      const data = req.body;
      const motivo = data.motivo_alteracao;

      if (!motivo) {
        return res
          .status(400)
          .json({ error: "O motivo da alteração é obrigatório." });
      }

      if (data.cte) {
        const isExcluded = db.prepare("SELECT id FROM viagens_excluidas WHERE cte = ?").get(data.cte);
        if (isExcluded) {
          return res.status(400).json({ error: "Este CT-e já foi cancelado/excluído previamente. Não é permitido salvar dados vinculados a CT-es excluídos." });
        }
      }

      let motorista_id = data.motorista_id || null;
      if (data.motorista_nome) {
        const row = db.prepare("SELECT id, cm, placas_carretas FROM motoristas WHERE nome = ?").get(data.motorista_nome) as any;
        if (row) {
          motorista_id = row.id;
          if (data.cm || data.placas_carretas) {
            db.prepare("UPDATE motoristas SET ativo = 1, cm = COALESCE(?, cm), placas_carretas = COALESCE(?, placas_carretas) WHERE id = ?").run(data.cm || row.cm, data.placas_carretas || row.placas_carretas, motorista_id);
          } else {
            db.prepare("UPDATE motoristas SET ativo = 1 WHERE id = ?").run(motorista_id);
          }
        }
        else {
          const mInfo = db.prepare("INSERT INTO motoristas (nome, cm, placas_carretas, ativo) VALUES (?, ?, ?, 1)").run(data.motorista_nome, data.cm || null, data.placas_carretas || null);
          motorista_id = mInfo.lastInsertRowid;
        }
      }

      if (data.produto) {
        db.prepare("INSERT OR IGNORE INTO produtos (nome) VALUES (?)").run(data.produto);
      }

      const currentViagem = db
        .prepare(`SELECT * FROM viagens WHERE id = ?`)
        .get(id);

      const data_emissao_cte = data.data_emissao_cte || null;
      const data_recebimento = data.data_recebimento !== undefined && data.data_recebimento !== null && data.data_recebimento !== ""
        ? data.data_recebimento 
        : calcularRecebimentoForCliente(db, data_emissao_cte, data.cliente_id);

      const vencimento = data.vencimento !== undefined && data.vencimento !== null && data.vencimento !== ""
        ? data.vencimento
        : calcularVencimentoForCliente(db, data_emissao_cte || data.data_nf, data.cliente_id);

      const stmt = db.prepare(`
        UPDATE viagens SET
          parent_cte_id = @parent_cte_id,
          data_nf = @data_nf, nota_fiscal = @nota_fiscal, cte = @cte, chave_cte = @chave_cte, status = @status,
          motorista_id = @motorista_id, cm = @cm, placas_carretas = @placas_carretas,
          cliente_id = @cliente_id, coleta = @coleta, destino = @destino, produto = @produto,
          quantidade = @quantidade, tarifa_m3 = @tarifa_m3, frete = @frete, icms = @icms,
          total = @total, percentual_icms = @percentual_icms, filial = @filial, vencimento = @vencimento,
          observacoes = @observacoes,
          data_emissao_cte = @data_emissao_cte,
          data_recebimento = @data_recebimento,
          data_pagamento = @data_pagamento,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = @id
      `);

      const info = stmt.run({
        id,
        parent_cte_id: data.parent_cte_id ? parseInt(data.parent_cte_id) : null,
        data_nf: data.data_nf || null,
        nota_fiscal: data.nota_fiscal || null,
        cte: data.cte || null,
        chave_cte: data.chave_cte || (currentViagem ? (currentViagem as any).chave_cte : null),
        status: data.status || "PENDENTE",
        motorista_id: motorista_id,
        cm: data.cm || null,
        placas_carretas: data.placas_carretas || null,
        cliente_id: data.cliente_id || null,
        coleta: data.coleta || null,
        destino: data.destino || null,
        produto: data.produto || null,
        quantidade: data.quantidade || null,
        tarifa_m3: data.tarifa_m3 || null,
        frete: data.frete || null,
        icms: data.icms || null,
        total: data.total || null,
        percentual_icms: data.percentual_icms || null,
        filial: data.filial || null,
        vencimento: vencimento,
        observacoes: data.observacoes || null,
        data_emissao_cte: data_emissao_cte,
        data_recebimento: data_recebimento,
        data_pagamento: data.data_pagamento !== undefined ? data.data_pagamento : (currentViagem ? (currentViagem as any).data_pagamento : null),
      });

      if (data.child_cte_ids !== undefined && Array.isArray(data.child_cte_ids)) {
        if (data.child_cte_ids.length > 0) {
          const placeholders = data.child_cte_ids.map(() => "?").join(",");
          db.prepare(`
            UPDATE viagens 
            SET parent_cte_id = NULL 
            WHERE parent_cte_id = ? AND id NOT IN (${placeholders})
          `).run(id, ...data.child_cte_ids);

          const updateChildStmt = db.prepare("UPDATE viagens SET parent_cte_id = ? WHERE id = ?");
          for (const childId of data.child_cte_ids) {
            updateChildStmt.run(id, childId);
          }
        } else {
          db.prepare("UPDATE viagens SET parent_cte_id = NULL WHERE parent_cte_id = ?").run(id);
        }
      }

      if (info.changes > 0) {
        const detalhes = JSON.stringify({
          antes: currentViagem,
          depois: data,
        });
        const stmtHist = db.prepare(
          `INSERT INTO viagem_historico (viagem_id, motivo, detalhes) VALUES (?, ?, ?)`,
        );
        stmtHist.run(id, motivo, detalhes);
      }

      res.json({ success: true, changes: info.changes });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/viagens/:id/historico", (req, res) => {
    try {
      const id = req.params.id;
      const historico = db
        .prepare(
          `SELECT * FROM viagem_historico WHERE viagem_id = ? ORDER BY data_alteracao DESC`,
        )
        .all(id);
      res.json(historico);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/viagens/:id/excluir", (req, res) => {
    try {
      const id = req.params.id;
      const { motivo } = req.body;
      if (!motivo)
        return res.status(400).json({ error: "Motivo é obrigatório" });

      const viagem = db
        .prepare(
          `
        SELECT v.*, m.nome as motorista_nome, c.razao_social as cliente_nome
        FROM viagens v
        LEFT JOIN motoristas m ON v.motorista_id = m.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE v.id = ?
      `,
        )
        .get(id) as any;

      if (!viagem)
        return res.status(404).json({ error: "Viagem não encontrada" });

      const insertExcluida = db.prepare(`
        INSERT INTO viagens_excluidas (viagem_original_id, nota_fiscal, cte, motorista_nome, cliente_nome, valor_total, motivo, dados_completos)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertExcluida.run(
        viagem.id,
        viagem.nota_fiscal,
        viagem.cte,
        viagem.motorista_nome,
        viagem.cliente_nome,
        viagem.total,
        motivo,
        JSON.stringify(viagem),
      );

      db.prepare(`DELETE FROM historico_status WHERE viagem_id = ?`).run(id);
      db.prepare(`DELETE FROM viagem_historico WHERE viagem_id = ?`).run(id);

      const deleteViagem = db.prepare(`DELETE FROM viagens WHERE id = ?`);
      deleteViagem.run(id);

      res.json({ success: true, message: "Viagem excluída com sucesso" });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: "Erro ao excluir viagem: " + e.message });
    }
  });

  app.post("/api/viagens-excluidas/:id/restaurar", (req, res) => {
    try {
      const id = req.params.id;
      const registro = db.prepare("SELECT * FROM viagens_excluidas WHERE id = ?").get(id) as any;

      if (!registro) {
        return res.status(404).json({ error: "Registro de CT-e cancelado não encontrado" });
      }

      const insertViagem = db.prepare(`
        INSERT INTO viagens (
          data_nf, nota_fiscal, cte, status, motorista_id, cm, placas_carretas, 
          cliente_id, coleta, destino, produto, quantidade, tarifa_m3, 
          frete, icms, total, percentual_icms, filial, ref_mes, vencimento, 
          previsao_antecipada, observacoes
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )
      `);

      if (registro.dados_completos) {
        // Caso possua dados completos em JSON
        const v = JSON.parse(registro.dados_completos);
        
        // Garantir que o motorista ainda existe, ou resolver pelo nome
        let motorista_id = v.motorista_id;
        if (motorista_id) {
          const mExists = db.prepare("SELECT id FROM motoristas WHERE id = ?").get(motorista_id);
          if (!mExists && registro.motorista_nome) {
            const mByName = db.prepare("SELECT id FROM motoristas WHERE nome = ?").get(registro.motorista_nome) as any;
            if (mByName) motorista_id = mByName.id;
          }
        }

        // Garantir que o cliente ainda existe, ou resolver pelo nome
        let cliente_id = v.cliente_id;
        if (cliente_id) {
          const cExists = db.prepare("SELECT id FROM clientes WHERE id = ?").get(cliente_id);
          if (!cExists && registro.cliente_nome) {
            const cByName = db.prepare("SELECT id FROM clientes WHERE razao_social = ?").get(registro.cliente_nome) as any;
            if (cByName) cliente_id = cByName.id;
          }
        }

        insertViagem.run(
          v.data_nf || new Date().toISOString().split("T")[0],
          v.nota_fiscal || null,
          v.cte || null,
          v.status || "PENDENTE",
          motorista_id || null,
          v.cm || null,
          v.placas_carretas || null,
          cliente_id || null,
          v.coleta || null,
          v.destino || null,
          v.produto || null,
          v.quantidade || 0,
          v.tarifa_m3 || 0,
          v.frete || 0,
          v.icms || 0,
          v.total || 0,
          v.percentual_icms || 0,
          v.filial || null,
          v.ref_mes || null,
          v.vencimento || null,
          v.previsao_antecipada || null,
          v.observacoes || null
        );
      } else {
        // CT-e antigo sem JSON completo - Restauração "melhor esforço"
        let motorista_id = null;
        if (registro.motorista_nome) {
          const row = db.prepare("SELECT id FROM motoristas WHERE nome = ?").get(registro.motorista_nome) as any;
          if (row) {
            motorista_id = row.id;
          } else {
            // Recria o motorista para manter o vínculo pelo nome
            const result = db.prepare("INSERT INTO motoristas (nome, ativo) VALUES (?, 1)").run(registro.motorista_nome);
            motorista_id = result.lastInsertRowid;
          }
        }

        let cliente_id = null;
        if (registro.cliente_nome) {
          const row = db.prepare("SELECT id FROM clientes WHERE razao_social = ?").get(registro.cliente_nome) as any;
          if (row) {
            cliente_id = row.id;
          } else {
            // Recria o cliente para manter o vínculo pelo nome
            const result = db.prepare("INSERT INTO clientes (razao_social, ativo) VALUES (?, 1)").run(registro.cliente_nome);
            cliente_id = result.lastInsertRowid;
          }
        }

        // Extrai data_nf a partir da data de exclusão (YYYY-MM-DD) ou usa hoje como fallback
        const data_nf = registro.data_exclusao 
          ? registro.data_exclusao.substring(0, 10) 
          : new Date().toISOString().split("T")[0];

        insertViagem.run(
          data_nf,
          registro.nota_fiscal || null,
          registro.cte || null,
          "PENDENTE",
          motorista_id,
          null,
          null,
          cliente_id,
          null,
          null,
          null,
          0,
          0,
          0,
          0,
          registro.valor_total || 0,
          0,
          null,
          null,
          null,
          null,
          "Restaurado dos cancelados. Motivo original: " + (registro.motivo || "")
        );
      }

      // Deleta do histórico de exclusões
      db.prepare("DELETE FROM viagens_excluidas WHERE id = ?").run(id);

      res.json({ success: true, message: "CT-e restaurado com sucesso!" });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: "Erro ao restaurar CT-e: " + e.message });
    }
  });

  app.get("/api/viagens-excluidas", (req, res) => {
    try {
      const excluidas = db
        .prepare("SELECT * FROM viagens_excluidas ORDER BY data_exclusao DESC")
        .all();
      res.json(excluidas);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/viagens/:id/pago", (req, res) => {
    try {
      const id = req.params.id;
      const { data_pagamento } = req.body;
      const finalDate = data_pagamento || new Date().toISOString().split("T")[0];
      const stmt = db.prepare(
        `UPDATE viagens SET status = 'PAGO', data_pagamento = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      );
      const info = stmt.run(finalDate, id);
      res.json({ success: true, changes: info.changes });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/viagens/:id/antecipacao", (req, res) => {
    try {
      const id = req.params.id;
      const { antecipado, banco_antecipacao, taxa_banco, data_antecipacao } = req.body;
      const currentViagem = db.prepare("SELECT * FROM viagens WHERE id = ?").get(id);
      
      const stmt = db.prepare(
        `UPDATE viagens SET 
          antecipado = @antecipado, 
          banco_antecipacao = @banco_antecipacao, 
          taxa_banco = @taxa_banco, 
          data_antecipacao = @data_antecipacao, 
          updated_at = CURRENT_TIMESTAMP 
        WHERE id = @id`
      );
      const info = stmt.run({
        id,
        antecipado: antecipado ? 1 : 0,
        banco_antecipacao: banco_antecipacao || null,
        taxa_banco: taxa_banco || null,
        data_antecipacao: data_antecipacao || null,
      });

      const logMsg = antecipado 
        ? `Configurou antecipação bancária (${banco_antecipacao}, taxa de ${taxa_banco}%)`
        : "Removeu antecipação bancária";
      
      const stmtHist = db.prepare(
        `INSERT INTO viagem_historico (viagem_id, motivo, detalhes) VALUES (?, ?, ?)`
      );
      const depois = {
        antecipado: antecipado ? 1 : 0,
        banco_antecipacao: banco_antecipacao || null,
        taxa_banco: taxa_banco || null,
        data_antecipacao: data_antecipacao || null
      };
      
      stmtHist.run(id, logMsg, JSON.stringify({ antes: currentViagem, depois }));

      res.json({ success: true, changes: info.changes });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/viagens/:id/retido", (req, res) => {
    try {
      const id = req.params.id;
      const { motivo } = req.body;
      if (!motivo) {
        return res.status(400).json({ error: "O motivo da retenção (infração do motorista) é obrigatório." });
      }

      const currentViagem = db.prepare("SELECT * FROM viagens WHERE id = ?").get(id) as any;
      if (!currentViagem) {
        return res.status(404).json({ error: "Fatura não encontrada." });
      }

      // Use ONLY the text written for retention as requested by the user
      const newObservacoes = `[RETENÇÃO POR INFRAÇÃO]: ${motivo}`;

      const stmt = db.prepare(
        `UPDATE viagens SET status = 'RETIDO', data_pagamento = NULL, observacoes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
      );
      const info = stmt.run(newObservacoes, id);

      // Save to history
      const logMsg = `Fatura marcada como RETIDA. Infração do Motorista: ${motivo}`;
      const stmtHist = db.prepare(
        `INSERT INTO viagem_historico (viagem_id, motivo, detalhes) VALUES (?, ?, ?)`
      );
      const depois = {
        status: "RETIDO",
        observacoes: newObservacoes,
        data_pagamento: null
      };

      stmtHist.run(id, logMsg, JSON.stringify({
        antes: { status: currentViagem.status, observacoes: currentViagem.observacoes, data_pagamento: currentViagem.data_pagamento },
        depois
      }));

      res.json({ success: true, changes: info.changes });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/viagens/:id/reabrir", (req, res) => {
    try {
      const id = req.params.id;
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Usuário e senha são obrigatórios para a reabertura." });
      }

      // Check user password
      const user = db.prepare("SELECT * FROM usuarios_sistema WHERE LOWER(username) = LOWER(?) AND ativo = 1").get(username.trim()) as any;
      if (!user) {
        return res.status(401).json({ error: "Usuário não encontrado ou inativo." });
      }

      if (user.senha !== password) {
        return res.status(401).json({ error: "Senha incorreta." });
      }

      // Obtain current viagem (invoice) to transition
      const currentViagem = db.prepare("SELECT * FROM viagens WHERE id = ?").get(id) as any;
      if (!currentViagem) {
        return res.status(404).json({ error: "Fatura não encontrada." });
      }

      if (currentViagem.status !== "PAGO" && currentViagem.status !== "RETIDO") {
        return res.status(400).json({ error: "Esta fatura não está em um status de encerramento (PAGO ou RETIDO)." });
      }

      // Update invoice as PENDENTE and clear payment date
      const stmt = db.prepare(
        `UPDATE viagens SET status = 'PENDENTE', data_pagamento = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
      );
      const info = stmt.run(id);

      // Save to history
      const logMsg = `Fatura reaberta pelo usuário ${user.nome || username}`;
      const stmtHist = db.prepare(
        `INSERT INTO viagem_historico (viagem_id, motivo, detalhes) VALUES (?, ?, ?)`
      );
      const depois = {
        status: "PENDENTE",
        data_pagamento: null
      };

      stmtHist.run(id, logMsg, JSON.stringify({ antes: { status: currentViagem.status, data_pagamento: currentViagem.data_pagamento }, depois }));

      res.json({ success: true, changes: info.changes });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/filiais", (req, res) => {
    try {
      const filiais = db.prepare("SELECT * FROM filiais ORDER BY nome ASC").all() as { id: number; nome: string; ativo: number }[];
      res.json(filiais);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/filiais", (req, res) => {
    try {
      const { nome } = req.body;
      if (!nome || !nome.trim()) {
        return res.status(400).json({ error: "Nome da filial é obrigatório" });
      }
      const upperNome = nome.trim().toUpperCase();
      const stmt = db.prepare("INSERT INTO filiais (nome, ativo) VALUES (?, 1)");
      const info = stmt.run(upperNome);
      res.json({ id: info.lastInsertRowid, nome: upperNome, ativo: 1 });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Filial já existe" });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/filiais/:id", (req, res) => {
    try {
      const { nome, ativo } = req.body;
      const id = req.params.id;
      if (nome) {
        const upperNome = nome.trim().toUpperCase();
        db.prepare("UPDATE filiais SET nome = ?, ativo = ? WHERE id = ?").run(upperNome, ativo !== undefined ? (ativo ? 1 : 0) : 1, id);
      } else if (ativo !== undefined) {
        db.prepare("UPDATE filiais SET ativo = ? WHERE id = ?").run(ativo ? 1 : 0, id);
      }
      res.json({ success: true });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Filial já existe" });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/filiais/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM filiais WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/produtos", (req, res) => {
    const produtos = db.prepare("SELECT DISTINCT produto FROM (SELECT nome as produto FROM produtos UNION SELECT DISTINCT produto FROM viagens WHERE produto IS NOT NULL AND produto != '') ORDER BY produto").all() as { produto: string }[];
    res.json(produtos.map(p => p.produto));
  });

  app.post("/api/produtos", (req, res) => {
    try {
      const { nome } = req.body;
      const stmt = db.prepare("INSERT INTO produtos (nome) VALUES (?)");
      const info = stmt.run(nome);
      res.json({ id: info.lastInsertRowid, nome });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Produto já existe" });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/produtos/:id", (req, res) => {
    try {
      const { nome } = req.body;
      db.prepare("UPDATE produtos SET nome = ? WHERE id = ?").run(nome, req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Produto já existe" });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/produtos/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM produtos WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/motoristas", (req, res) => {
    const motoristas = db
      .prepare("SELECT * FROM motoristas WHERE ativo = 1 ORDER BY nome")
      .all();
    res.json(motoristas);
  });

  app.post("/api/motoristas", (req, res) => {
    try {
      const { nome, cm, placas_carretas, filial } = req.body;
      const stmt = db.prepare(`
        INSERT INTO motoristas (nome, cm, placas_carretas, filial, ativo) 
        VALUES (?, ?, ?, ?, 1) 
        ON CONFLICT(nome) DO UPDATE SET 
          ativo = 1, 
          cm = COALESCE(excluded.cm, motoristas.cm), 
          placas_carretas = COALESCE(excluded.placas_carretas, motoristas.placas_carretas),
          filial = COALESCE(excluded.filial, motoristas.filial)
      `);
      const info = stmt.run(nome, cm || null, placas_carretas || null, filial || null);
      
      let id = info.lastInsertRowid;
      if (id === 0 || Number(id) === 0 || info.changes > 1) {
        const m = db.prepare("SELECT id FROM motoristas WHERE nome = ?").get(nome) as any;
        id = m.id;
      }
      res.json({ id, nome, cm, placas_carretas, filial, ativo: 1 });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Motorista já existe" });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/motoristas/:id", (req, res) => {
    try {
      const { nome, cm, placas_carretas, filial, ativo } = req.body;
      db.prepare("UPDATE motoristas SET nome = ?, cm = ?, placas_carretas = ?, filial = ?, ativo = ? WHERE id = ?").run(nome, cm || null, placas_carretas || null, filial || null, ativo === false ? 0 : 1, req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Motorista já existe" });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/motoristas/:id", (req, res) => {
    try {
      db.prepare("UPDATE motoristas SET ativo = 0 WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Endpoints para Infrações e Motoristas com Viagens
  app.get("/api/motoristas/ativos-viagens", (req, res) => {
    try {
      const motoristas = db
        .prepare(`
          SELECT DISTINCT m.id, m.nome, m.cm, m.placas_carretas, m.filial, m.ativo
          FROM motoristas m
          INNER JOIN viagens v ON m.id = v.motorista_id
          WHERE m.ativo = 1
          ORDER BY m.nome
        `)
        .all();
      res.json(motoristas);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/infracoes", (req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM infracoes ORDER BY id DESC").all();
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/infracoes", (req, res) => {
    try {
      const { motorista_id, motorista_nome, cm, placas_carretas, valor, data_infracao, observacao, pdf_url, pdf_drive_id } = req.body;
      const stmt = db.prepare(`
        INSERT INTO infracoes (motorista_id, motorista_nome, cm, placas_carretas, valor, data_infracao, observacao, pdf_url, pdf_drive_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const info = stmt.run(
        motorista_id || null,
        motorista_nome,
        cm || null,
        placas_carretas || null,
        valor || 0,
        data_infracao || null,
        observacao || null,
        pdf_url || null,
        pdf_drive_id || null
      );
      res.json({ id: info.lastInsertRowid, ...req.body });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/infracoes/:id", (req, res) => {
    try {
      const { motorista_id, motorista_nome, cm, placas_carretas, valor, data_infracao, observacao, pdf_url, pdf_drive_id } = req.body;
      db.prepare(`
        UPDATE infracoes 
        SET motorista_id = ?, motorista_nome = ?, cm = ?, placas_carretas = ?, valor = ?, data_infracao = ?, observacao = ?, pdf_url = ?, pdf_drive_id = ? 
        WHERE id = ?
      `).run(
        motorista_id || null,
        motorista_nome,
        cm || null,
        placas_carretas || null,
        valor || 0,
        data_infracao || null,
        observacao || null,
        pdf_url || null,
        pdf_drive_id || null,
        req.params.id
      );
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/infracoes/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM infracoes WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/clientes", (req, res) => {
    const clientes = db
      .prepare("SELECT * FROM clientes ORDER BY razao_social")
      .all();

    // Also attach contatos for each cliente if needed? For now we just return clientes.
    // However, if we want full details, we could fetch contatos.
    const contatos = db
      .prepare("SELECT * FROM contatos_cliente")
      .all() as any[];

    const clientesWithContatos = clientes.map((c: any) => {
      return {
        ...c,
        contatos: contatos.filter((cont) => cont.cliente_id === c.id),
      };
    });

    res.json(clientesWithContatos);
  });

  app.post("/api/clientes", (req, res) => {
    try {
      const { razao_social, cnpj, filial, dias_vencimento, contatos, tipo_vencimento, quinzena_dia_15, quinzena_dia_31, personalizado_inicio, personalizado_fim, personalizado_vencimento, regras_personalizadas, pagamento_quinzenal, vencimento_igual_previsao } = req.body;
      const regras_json = (regras_personalizadas && Array.isArray(regras_personalizadas)) ? JSON.stringify(regras_personalizadas) : (typeof regras_personalizadas === 'string' ? regras_personalizadas : null);
      const stmt = db.prepare(
        "INSERT INTO clientes (razao_social, cnpj, filial, dias_vencimento, tipo_vencimento, quinzena_dia_15, quinzena_dia_31, personalizado_inicio, personalizado_fim, personalizado_vencimento, regras_personalizadas, pagamento_quinzenal, vencimento_igual_previsao, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
      );
      const info = stmt.run(razao_social, cnpj, filial, dias_vencimento || null, tipo_vencimento || 'DIAS', quinzena_dia_15 || null, quinzena_dia_31 || null, personalizado_inicio || null, personalizado_fim || null, personalizado_vencimento || null, regras_json, pagamento_quinzenal ? 1 : 0, vencimento_igual_previsao ? 1 : 0);

      if (contatos && Array.isArray(contatos)) {
        const insertContato = db.prepare(
          "INSERT INTO contatos_cliente (cliente_id, nome, email) VALUES (?, ?, ?)",
        );
        for (const c of contatos) {
          if (c.nome || c.email) {
            insertContato.run(info.lastInsertRowid, c.nome, c.email);
          }
        }
      }

      res.json({ id: info.lastInsertRowid });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao criar cliente" });
    }
  });

  app.put("/api/clientes/:id", (req, res) => {
    try {
      const { id } = req.params;
      const { razao_social, cnpj, filial, dias_vencimento, ativo, contatos, tipo_vencimento, quinzena_dia_15, quinzena_dia_31, personalizado_inicio, personalizado_fim, personalizado_vencimento, regras_personalizadas, pagamento_quinzenal, vencimento_igual_previsao } = req.body;
      const regras_json = (regras_personalizadas && Array.isArray(regras_personalizadas)) ? JSON.stringify(regras_personalizadas) : (typeof regras_personalizadas === 'string' ? regras_personalizadas : null);

      const stmt = db.prepare(
        "UPDATE clientes SET razao_social = ?, cnpj = ?, filial = ?, dias_vencimento = ?, tipo_vencimento = ?, quinzena_dia_15 = ?, quinzena_dia_31 = ?, personalizado_inicio = ?, personalizado_fim = ?, personalizado_vencimento = ?, regras_personalizadas = ?, pagamento_quinzenal = ?, vencimento_igual_previsao = ?, ativo = ? WHERE id = ?",
      );
      stmt.run(razao_social, cnpj, filial, dias_vencimento || null, tipo_vencimento || 'DIAS', quinzena_dia_15 || null, quinzena_dia_31 || null, personalizado_inicio || null, personalizado_fim || null, personalizado_vencimento || null, regras_json, pagamento_quinzenal ? 1 : 0, vencimento_igual_previsao ? 1 : 0, ativo !== undefined ? ativo : 1, id);

      // Simple array update: delete old and insert new
      if (contatos && Array.isArray(contatos)) {
        db.prepare("DELETE FROM contatos_cliente WHERE cliente_id = ?").run(id);
        const insertContato = db.prepare(
          "INSERT INTO contatos_cliente (cliente_id, nome, email) VALUES (?, ?, ?)",
        );
        for (const c of contatos) {
          if (c.nome || c.email) {
            insertContato.run(id, c.nome, c.email);
          }
        }
      }

      // Recalculate and apply new rules to all viagens of this client immediately
      const viagens = db.prepare(
        "SELECT id, data_emissao_cte, data_nf FROM viagens WHERE cliente_id = ?"
      ).all(id) as any[];

      const updateViagemStmt = db.prepare(
        "UPDATE viagens SET vencimento = ?, data_recebimento = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
      );

      for (const v of viagens) {
        const newVencimento = calcularVencimentoForCliente(db, v.data_emissao_cte || v.data_nf, id);
        const newDataRecebimento = calcularRecebimentoForCliente(db, v.data_emissao_cte, id);
        updateViagemStmt.run(newVencimento, newDataRecebimento, v.id);
      }

      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao atualizar cliente" });
    }
  });

  app.delete("/api/clientes/:id", (req, res) => {
    try {
      const { id } = req.params;
      
      // Check if client has viagens
      const hasViagens = db.prepare("SELECT count(*) as count FROM viagens WHERE cliente_id = ?").get(id) as { count: number };
      if (hasViagens.count > 0) {
        return res.status(400).json({ error: "Este cliente possui viagens vinculadas e não pode ser excluído. Desative-o em vez disso." });
      }

      db.prepare("DELETE FROM contatos_cliente WHERE cliente_id = ?").run(id);
      db.prepare("DELETE FROM clientes WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao excluir cliente" });
    }
  });

  // Endpoints para Grupos Econômicos
  app.get("/api/grupos-economicos", (req, res) => {
    try {
      const list = db.prepare("SELECT * FROM grupos_economicos ORDER BY id DESC").all() as any[];
      const parsedList = list.map(item => ({
        ...item,
        cnpjs: item.cnpjs ? JSON.parse(item.cnpjs) : [],
        ativo: item.ativo === 1
      }));
      res.json(parsedList);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao buscar grupos econômicos" });
    }
  });

  app.post("/api/grupos-economicos", (req, res) => {
    try {
      const { nome, observacoes, ativo, cnpjs, criadoPor } = req.body;
      const nowStr = new Date().toISOString();
      const stmt = db.prepare(
        "INSERT INTO grupos_economicos (nome, cnpjs, ativo, observacoes, criadoEm, atualizadoEm, criadoPor) VALUES (?, ?, ?, ?, ?, ?, ?)"
      );
      const info = stmt.run(
        nome,
        JSON.stringify(cnpjs || []),
        ativo ? 1 : 0,
        observacoes || "",
        nowStr,
        nowStr,
        criadoPor || "admin"
      );
      res.json({ id: info.lastInsertRowid });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao criar grupo econômico" });
    }
  });

  app.put("/api/grupos-economicos/:id", (req, res) => {
    try {
      const { id } = req.params;
      const { nome, observacoes, ativo, cnpjs } = req.body;
      const nowStr = new Date().toISOString();
      const stmt = db.prepare(
        "UPDATE grupos_economicos SET nome = ?, cnpjs = ?, ativo = ?, observacoes = ?, atualizadoEm = ? WHERE id = ?"
      );
      stmt.run(
        nome,
        JSON.stringify(cnpjs || []),
        ativo ? 1 : 0,
        observacoes || "",
        nowStr,
        id
      );
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao atualizar grupo econômico" });
    }
  });

  app.delete("/api/grupos-economicos/:id", (req, res) => {
    try {
      const { id } = req.params;
      db.prepare("DELETE FROM grupos_economicos WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Erro ao deletar grupo econômico" });
    }
  });

  app.get("/api/tarifas", (req, res) => {
    const tarifas = db
      .prepare("SELECT * FROM tarifas_br ORDER BY origem_municipio")
      .all();
    res.json(tarifas);
  });

  app.get("/api/faturas", (req, res) => {
    const faturas = db
      .prepare("SELECT * FROM faturas_receber ORDER BY vencimento ASC")
      .all();
    res.json(faturas);
  });

  app.post("/api/faturas", (req, res) => {
    try {
      const data = req.body;
      const stmt = db.prepare(`
        INSERT INTO faturas_receber (
          cliente, fatura, valor, vencimento, pago, observacao, status_fatura, mes_ref
        ) VALUES (
          @cliente, @fatura, @valor, @vencimento, @pago, @observacao, @status_fatura, @mes_ref
        )
      `);
      const info = stmt.run({
        ...data,
        pago: data.pago || 0,
        status_fatura: data.status_fatura || 1,
      });
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/tarifas", (req, res) => {
    try {
      const data = req.body;
      const stmt = db.prepare(`
        INSERT INTO tarifas_br (
          versao, origem_codigo, origem_municipio, destino_codigo, destino_sigla, 
          tarifa, estado_de, estado_para, tipo_operacao, vigente
        ) VALUES (
          @versao, @origem_codigo, @origem_municipio, @destino_codigo, @destino_sigla,
          @tarifa, @estado_de, @estado_para, @tipo_operacao, @vigente
        )
      `);
      const info = stmt.run({
        ...data,
        vigente: data.vigente ? 1 : 0,
      });
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/tarifas/:id", (req, res) => {
    try {
      const id = req.params.id;
      const data = req.body;
      const stmt = db.prepare(`
        UPDATE tarifas_br SET
          versao = @versao,
          origem_codigo = @origem_codigo,
          origem_municipio = @origem_municipio,
          destino_codigo = @destino_codigo,
          destino_sigla = @destino_sigla,
          tarifa = @tarifa,
          estado_de = @estado_de,
          estado_para = @estado_para,
          tipo_operacao = @tipo_operacao,
          vigente = @vigente
        WHERE id = @id
      `);
      stmt.run({
        ...data,
        id,
        vigente: data.vigente ? 1 : 0,
      });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/tarifas/:id", (req, res) => {
    try {
      const id = req.params.id;
      db.prepare("DELETE FROM tarifas_br WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/reset-database", async (req, res) => {
    try {
      const { resetAll, viagens, clientes, motoristas, produtos, faturas, tarifas } = req.body;

      const collectionsToWipe: string[] = [];
      if (resetAll || viagens) {
        collectionsToWipe.push("viagens", "viagens_excluidas", "viagem_historico", "historico_status");
      }
      if (resetAll || clientes) {
        collectionsToWipe.push("clientes", "contatos_cliente");
      }
      if (resetAll || motoristas) {
        collectionsToWipe.push("motoristas");
      }
      if (resetAll || produtos) {
        collectionsToWipe.push("produtos");
      }
      if (resetAll || faturas) {
        collectionsToWipe.push("faturas_receber");
      }
      if (resetAll || tarifas) {
        collectionsToWipe.push("tarifas_br");
      }

      if (collectionsToWipe.length > 0) {
        try {
          await clearFirestoreCollections(collectionsToWipe);
        } catch (clearErr) {
          console.error("Erro ao limpar coleções do Firestore no reset-database:", clearErr);
        }
      }

      db.transaction(() => {
        db.prepare("PRAGMA foreign_keys = OFF").run();

        if (resetAll || viagens) {
          db.prepare("DELETE FROM viagem_historico").run();
          db.prepare("DELETE FROM historico_status").run();
          db.prepare("DELETE FROM viagens_excluidas").run();
          db.prepare("DELETE FROM viagens").run();
          try {
            db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('viagem_historico', 'historico_status', 'viagens_excluidas', 'viagens')").run();
          } catch (e) {}
        }

        if (resetAll || clientes) {
          db.prepare("DELETE FROM contatos_cliente").run();
          db.prepare("DELETE FROM clientes").run();
          try {
            db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('contatos_cliente', 'clientes')").run();
          } catch (e) {}
        }

        if (resetAll || motoristas) {
          db.prepare("DELETE FROM motoristas").run();
          try {
            db.prepare("DELETE FROM sqlite_sequence WHERE name = 'motoristas'").run();
          } catch (e) {}
        }

        if (resetAll || produtos) {
          db.prepare("DELETE FROM produtos").run();
          try {
            db.prepare("DELETE FROM sqlite_sequence WHERE name = 'produtos'").run();
          } catch (e) {}
        }

        if (resetAll || faturas) {
          db.prepare("DELETE FROM faturas_receber").run();
          try {
            db.prepare("DELETE FROM sqlite_sequence WHERE name = 'faturas_receber'").run();
          } catch (e) {}
        }

        if (resetAll || tarifas) {
          db.prepare("DELETE FROM tarifas_br").run();
          try {
            db.prepare("DELETE FROM sqlite_sequence WHERE name = 'tarifas_br'").run();
          } catch (e) {}
        }

        db.prepare("PRAGMA foreign_keys = ON").run();
      })();

      res.json({ success: true, message: "Banco de dados resetado com sucesso." });
    } catch (err: any) {
      console.error("Erro ao resetar o banco de dados:", err);
      res.status(500).json({ error: "Erro ao resetar o banco de dados: " + err.message });
    }
  });

  app.get("/api/database-stats", (req, res) => {
    try {
      let dbSize = 0;
      const dbPath = path.join(process.cwd(), 'database.sqlite');
      if (fs.existsSync(dbPath)) {
        dbSize = fs.statSync(dbPath).size;
      } else if (fs.existsSync('database.sqlite')) {
        dbSize = fs.statSync('database.sqlite').size;
      }

      let diskTotal = 0;
      let diskFree = 0;
      let diskUsed = 0;

      try {
        const stdout = execSync("df -Pk .").toString();
        const lines = stdout.trim().split("\n");
        if (lines.length >= 2) {
          const parts = lines[1].replace(/\s+/g, ' ').split(' ');
          if (parts.length >= 6) {
            const totalKB = parseInt(parts[1], 10);
            const usedKB = parseInt(parts[2], 10);
            const freeKB = parseInt(parts[3], 10);

            diskTotal = totalKB * 1024;
            diskUsed = usedKB * 1024;
            diskFree = freeKB * 1024;
          }
        }
      } catch (e: any) {
        console.error("Erro ao executar df:", e.message);
      }

      // Safe fallback if disk reading fails
      if (diskTotal === 0) {
        diskTotal = 10 * 1024 * 1024 * 1024; // 10 GB
        diskUsed = dbSize;
        diskFree = diskTotal - dbSize;
      }

      // Dynamic table row counts & estimated sizes
      const tablesToStats = [
        { table: "viagens", label: "Viagens Realizadas", estSizePerRow: 650 },
        { table: "produtos", label: "Produtos Transitados", estSizePerRow: 300 },
        { table: "motoristas", label: "Motoristas Cadastrados", estSizePerRow: 400 },
        { table: "clientes", label: "Clientes / Remetentes", estSizePerRow: 450 },
        { table: "tarifas_br", label: "Tarifas de Frete", estSizePerRow: 250 },
        { table: "faturas_receber", label: "Faturas de Recebíveis", estSizePerRow: 500 },
        { table: "infracoes", label: "Infrações e Ocorrências", estSizePerRow: 600 },
        { table: "viagem_historico", label: "Histórico de Auditoria", estSizePerRow: 350 },
        { table: "usuarios_sistema", label: "Usuários do Painel", estSizePerRow: 200 }
      ];

      const tableStats = [];
      let totalRows = 0;
      let estimatedFirestoreSize = 1024 * 100; // start with ~100kb default template overhead

      for (const t of tablesToStats) {
        try {
          const row = db.prepare(`SELECT COUNT(*) as cnt FROM ${t.table}`).get() as any;
          const count = row ? row.cnt : 0;
          totalRows += count;
          const estSize = count * t.estSizePerRow;
          estimatedFirestoreSize += estSize;
          
          tableStats.push({
            table: t.table,
            label: t.label,
            count,
            estimatedSize: estSize
          });
        } catch (e) {
          tableStats.push({
            table: t.table,
            label: t.label,
            count: 0,
            estimatedSize: 0
          });
        }
      }

      // Read sync queue status
      let pendingSyncCount = 0;
      try {
        const row = db.prepare(`SELECT COUNT(*) as cnt FROM _sync_queue`).get() as any;
        pendingSyncCount = row ? row.cnt : 0;
      } catch (e) {}

      // Real persistent limits definition
      // 1 GB is the standard free tier allocation of Firebase Firestore on Spark plan
      const firestoreLimitBytes = 1024 * 1024 * 1024; 

      res.json({
        success: true,
        dbSize,
        diskTotal,
        diskUsed,
        diskFree,
        tableStats,
        totalRows,
        pendingSyncCount,
        firestoreLimitBytes,
        estimatedFirestoreSize
      });
    } catch (err: any) {
      console.error("Erro ao ler estatísticas do banco:", err);
      res.status(500).json({ error: "Erro ao ler estatísticas do banco de dados: " + err.message });
    }
  });

  app.get("/api/backup/export", (req, res) => {
    try {
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

      let viagensQuery = "SELECT * FROM viagens";
      let viagensArgs: any[] = [];
      let viagensExcluidasQuery = "SELECT * FROM viagens_excluidas";
      let viagensExcluidasArgs: any[] = [];
      let faturasQuery = "SELECT * FROM faturas_receber";
      let faturasArgs: any[] = [];
      let viagemHistoricoQuery = "SELECT * FROM viagem_historico";
      let viagemHistoricoArgs: any[] = [];
      let historicoStatusQuery = "SELECT * FROM historico_status";
      let historicoStatusArgs: any[] = [];
      let infracoesQuery = "SELECT * FROM infracoes";
      let infracoesArgs: any[] = [];

      if (startDate && endDate) {
        viagensQuery += " WHERE data_nf >= ? AND data_nf <= ?";
        viagensArgs = [startDate, endDate];

        viagensExcluidasQuery += " WHERE DATE(data_exclusao) >= ? AND DATE(data_exclusao) <= ?";
        viagensExcluidasArgs = [startDate, endDate];

        faturasQuery += " WHERE vencimento >= ? AND vencimento <= ?";
        faturasArgs = [startDate, endDate];

        viagemHistoricoQuery += " WHERE DATE(data_alteracao) >= ? AND DATE(data_alteracao) <= ?";
        viagemHistoricoArgs = [startDate, endDate];

        historicoStatusQuery += " WHERE DATE(data_alteracao) >= ? AND DATE(data_alteracao) <= ?";
        historicoStatusArgs = [startDate, endDate];

        infracoesQuery += " WHERE DATE(data_infracao) >= ? AND DATE(data_infracao) <= ?";
        infracoesArgs = [startDate, endDate];
      }

      const backup = {
        viagens: db.prepare(viagensQuery).all(...viagensArgs),
        viagens_excluidas: db.prepare(viagensExcluidasQuery).all(...viagensExcluidasArgs),
        produtos: db.prepare("SELECT * FROM produtos").all(),
        motoristas: db.prepare("SELECT * FROM motoristas").all(),
        clientes: db.prepare("SELECT * FROM clientes").all(),
        contatos_cliente: db.prepare("SELECT * FROM contatos_cliente").all(),
        tarifas_br: db.prepare("SELECT * FROM tarifas_br").all(),
        faturas_receber: db.prepare(faturasQuery).all(...faturasArgs),
        viagem_historico: db.prepare(viagemHistoricoQuery).all(...viagemHistoricoArgs),
        historico_status: db.prepare(historicoStatusQuery).all(...historicoStatusArgs),
        infracoes: db.prepare(infracoesQuery).all(...infracoesArgs),
        usuarios_sistema: db.prepare("SELECT * FROM usuarios_sistema").all(),
        configuracao_relatorios_email: db.prepare("SELECT * FROM configuracao_relatorios_email").all(),
        destinatarios_relatorios_email: db.prepare("SELECT * FROM destinatarios_relatorios_email").all(),
        relatorios_enviados_log: db.prepare("SELECT * FROM relatorios_enviados_log").all(),
      };
      res.json(backup);
    } catch (err: any) {
      console.error("Erro ao exportar backup:", err);
      res.status(500).json({ error: "Erro ao exportar dados: " + err.message });
    }
  });

  app.post("/api/backup/import", async (req, res) => {
    try {
      const backupData = req.body;
      if (!backupData) {
        return res.status(400).json({ error: "Nenhum dado recebido para importação." });
      }

      const tables = [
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
        "usuarios_sistema",
        "configuracao_relatorios_email",
        "destinatarios_relatorios_email",
        "relatorios_enviados_log"
      ];
      const tablesToClear = tables.filter(t => backupData[t] !== undefined);
      
      // Wipe the existing live Firestore collections first
      if (tablesToClear.length > 0) {
        try {
          await clearFirestoreCollections(tablesToClear);
        } catch (clearErr) {
          console.error("Erro ao limpar coleções do Firestore antes de importar backup:", clearErr);
        }
      }

      // Disable foreign keys outside transaction first
      db.prepare("PRAGMA foreign_keys = OFF").run();
      // Suspend background Firestore sync signals
      setIsPreloading(true);

      const importedTables: string[] = [];

      try {
        db.transaction(() => {
          const tables = [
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
            "usuarios_sistema",
            "configuracao_relatorios_email",
            "destinatarios_relatorios_email",
            "relatorios_enviados_log"
          ];

          // 1. Clear & insert only tables that are actually provided in this backup file
          // To ensure backward compatibility with older spreadsheet backups!
          const insertRows = (tableName: string, rows: any[]) => {
            if (!rows || rows.length === 0) return;

            // Obtain columns directly from database layout to be resilient against empty/sparse rows
            const tableInfo = db.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string, notnull: number, dflt_value: any, type: string }[];
            const validColumns = tableInfo.map(col => col.name);

            if (validColumns.length === 0) return;

            const cols = validColumns.join(', ');
            const placeholders = validColumns.map(k => `@${k}`).join(', ');
            const stmt = db.prepare(`INSERT OR REPLACE INTO ${tableName} (${cols}) VALUES (${placeholders})`);
            
            for (const row of rows) {
              // Skip placeholder rows or rows that do not have any valid columns of this table
              if (row && (row.Mensagem !== undefined || row.mensagem !== undefined)) {
                continue;
              }
              const hasAnyValidCol = validColumns.some(col => row && row[col] !== undefined);
              if (!hasAnyValidCol) {
                continue;
              }

              const bindData: any = {};
              for (const colInfo of tableInfo) {
                const col = colInfo.name;
                let val = row[col];
                
                if (val === undefined || val === null || val === "") {
                  if (colInfo.notnull === 1) {
                    // If the column is NOT NULL, try using its default value or a safe type default
                    if (colInfo.dflt_value !== null && colInfo.dflt_value !== undefined) {
                      bindData[col] = colInfo.dflt_value;
                    } else {
                      const colType = (colInfo.type || "").toUpperCase();
                      if (col === "id") {
                        bindData[col] = null; // SQLite handles autoincrement when id is NULL
                      } else if (colType.includes("INT") || colType.includes("NUM") || colType.includes("DEC") || colType.includes("REAL") || colType.includes("DOUBLE")) {
                        bindData[col] = 0;
                      } else if (colType.includes("DATE") || colType.includes("TIME")) {
                        bindData[col] = new Date().toISOString().slice(0, 10);
                      } else {
                        bindData[col] = "";
                      }
                    }
                  } else {
                    bindData[col] = null;
                  }
                } else {
                  bindData[col] = val;
                }
              }
              stmt.run(bindData);
            }
          };

          for (const table of tables) {
            const rowsToInsert = backupData[table];
            if (rowsToInsert !== undefined) {
              // First wipe current records in this database table
              db.prepare(`DELETE FROM ${table}`).run();
              try {
                db.prepare("DELETE FROM sqlite_sequence WHERE name = ?").run(table);
              } catch (e) {}

              // Populate table with rows from copy of database
              insertRows(table, rowsToInsert);
              importedTables.push(table);
            }
          }
        })();
      } finally {
        // Resume synchronization and re-enable foreign keys
        setIsPreloading(false);
        db.prepare("PRAGMA foreign_keys = ON").run();
      }

      // Explicitly trigger synchronization for each table that was populated
      for (const table of importedTables) {
        try {
          triggerTableSync(table);
        } catch (syncErr) {
          console.error(`Erro ao sincronizar tabela ${table} para o Firestore:`, syncErr);
        }
      }

      res.json({ success: true, message: "Banco de dados restaurado com sucesso!" });
    } catch (err: any) {
      console.error("Erro ao importar backup:", err);
      res.status(500).json({ error: "Erro de importação: " + err.message });
    }
  });

  // Helper inside startServer to send email with nodemailer
  async function sendReportMail(htmlCorpo: string, destinatarios: string[]) {
    const cleanEnvVal = (val: string | undefined): string | undefined => {
      let v = val?.trim();
      if (!v) return undefined;
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1).trim();
      }
      return v;
    };

    // Load dynamic DB config
    let dbConfig: any = null;
    try {
      dbConfig = db.prepare("SELECT * FROM configuracao_relatorios_email LIMIT 1").get();
    } catch (err) {
      console.error("[SMTP DB Fetch Error] Fail to query configuracao_relatorios_email:", err);
    }

    const host = cleanEnvVal(dbConfig?.smtp_host) || cleanEnvVal(process.env.SMTP_HOST);
    const portVal = (dbConfig?.smtp_port !== undefined && dbConfig?.smtp_port !== null && String(dbConfig.smtp_port).trim() !== "") 
      ? String(dbConfig.smtp_port) 
      : cleanEnvVal(process.env.SMTP_PORT);
    const port = parseInt(portVal || "587", 10);
    const user = cleanEnvVal(dbConfig?.smtp_user) || cleanEnvVal(process.env.SMTP_USER);
    const pass = cleanEnvVal(dbConfig?.smtp_pass) || cleanEnvVal(process.env.SMTP_PASS);
    const fromEmail = cleanEnvVal(dbConfig?.smtp_from_email) || cleanEnvVal(process.env.SMTP_FROM_EMAIL) || user;

    console.log("[SMTP Diagnosis] Parameters read from (DB or environment):");
    console.log("  SMTP_HOST: ", host);
    console.log("  SMTP_PORT: ", port);
    console.log("  SMTP_USER: ", user);
    console.log("  SMTP_FROM_EMAIL: ", fromEmail);
    console.log("  SMTP_PASS length: ", pass?.length ?? 0);

    const subject = `Relatório Diário de Faturamento - Work Transportes [${new Date().toLocaleDateString("pt-BR")}]`;

    if (!host || !user || !pass) {
      console.log("[SMTP] Email credentials not fully configured in environment variables. Simulating email send only.");
      return {
        success: true,
        simulated: true,
        subject,
        recipientCount: destinatarios.length,
        message: "Configuração SMTP ausente no servidor. O e-mail foi gerado e simulado com sucesso."
      };
    }

    try {
      const isGmail = host.toLowerCase().includes("gmail.com") || user.toLowerCase().endsWith("@gmail.com");
      
      const transporter = nodemailer.createTransport(
        isGmail 
          ? {
              service: "gmail",
              auth: { user, pass }
            }
          : {
              host,
              port,
              secure: port === 465,
              auth: { user, pass },
              tls: {
                rejectUnauthorized: false
              }
            }
      );

      const fromField = (fromEmail.includes("<") && fromEmail.includes(">")) 
        ? fromEmail 
        : `"Work Transportes" <${fromEmail}>`;

      const info = await transporter.sendMail({
        from: fromField,
        to: destinatarios.join(", "),
        subject,
        html: htmlCorpo
      });

      console.log("[SMTP] Mail sent successfully:", info.messageId);
      return {
        success: true,
        simulated: false,
        subject,
        recipientCount: destinatarios.length,
        messageId: info.messageId,
        message: "E-mail enviado com sucesso."
      };
    } catch (error: any) {
      console.error("[SMTP Error] Failed to send email:", error);
      const errMsg = error.message || "";
      const debugInfo = `\n[Métricas de Diagnóstico: Host='${host}' | Port=${port} | Usuário='${user}' (len: ${user?.length ?? 0}) | Senha=comprimento ${pass?.length ?? 0} (começa com '${pass ? pass[0] : ""}' e termina com '${pass ? pass[pass.length - 1] : ""}')]`;
      
      if (errMsg.includes("534-5.7.9") || errMsg.includes("Application-specific password") || errMsg.includes("534") || errMsg.includes("535")) {
        throw new Error(
          `Erro de Autenticação (Gmail SMTP): O Gmail rejeitou as credenciais inseridas no arquivo .env.\n${debugInfo}\n\nPara configurar corretamente:\n1. Ative a Verificação em Duas Etapas em sua Conta Google.\n2. Acesse a busca da Conta Google por 'Senhas de app'.\n3. Crie uma senha de app para 'E-mail' ou 'Outro' e use o código de 16 letras gerado (sem espaços) no seu arquivo .env no campo SMTP_PASS.`
        );
      }
      throw new Error(`${error.message}${debugInfo}`);
    }
  }

  // Helper inside startServer to generate Report HTML
  function gerarRelatorioHtml() {
    const now = new Date();
    // Use offset or direct local time string formatting
    const dateStr = now.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const timeStr = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

    const currentMonthStr = now.toLocaleString("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" }).toUpperCase();
    const currentYearStr = now.getFullYear();
    const monthNameYear = `${currentMonthStr} ${currentYearStr}`;

    // 1. Core Config
    const config = db.prepare("SELECT * FROM configuracao_relatorios_email LIMIT 1").get() as any;
    const meta = config ? config.meta_faturamento : 6000000.00;

    const incResumo = config?.incluir_resumo_metas !== 0;         // default true (1)
    const incEvolucao = config?.incluir_evolucao_diaria !== 0;     // default true (1)
    const incMotorista = config?.incluir_faturamento_motorista !== 0; // default true (1)
    const incCliente = config?.incluir_faturamento_cliente !== 0;     // default true (1)

    // 2. Realizado Current Month
    const realizedRow = db.prepare(`
      SELECT SUM(total) AS realized FROM viagens 
      WHERE strftime('%Y-%m', data_nf) = strftime('%Y-%m', 'now')
    `).get() as { realized: number | null };
    const realizado = realizedRow.realized || 0;

    // Remaining
    const aFazer = Math.max(meta - realizado, 0);

    // Percentages
    const pctRealizado = meta > 0 ? Math.round((realizado / meta) * 100) : 0;
    const pctAFazer = Math.max(100 - pctRealizado, 0);

    // 3. Daily table
    let dailyRowsHtml = "";
    let dailyRowsCount = 0;
    if (incEvolucao) {
      const dailyRows = db.prepare(`
        SELECT data_nf, SUM(total) AS total 
        FROM viagens 
        WHERE strftime('%Y-%m', data_nf) = strftime('%Y-%m', 'now')
        GROUP BY data_nf 
        ORDER BY data_nf ASC
      `).all() as { data_nf: string; total: number }[];
      
      dailyRowsCount = dailyRows.length;
      const dailyGoal = meta / 25; // Standard 25 business days

      dailyRows.forEach((row) => {
        const parts = row.data_nf.split("T")[0].split("-");
        const dStr = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : row.data_nf;
        const valueFormatted = (row.total ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
        const pct = dailyGoal > 0 ? Math.round(((row.total ?? 0) / dailyGoal) * 100) : 0;

        dailyRowsHtml += `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px; font-size: 13px; color: #334155; font-family: sans-serif;">${dStr}</td>
            <td style="padding: 10px; font-size: 13px; color: #334155; text-align: right; font-family: sans-serif;">${valueFormatted}</td>
            <td style="padding: 10px; font-size: 13px; color: #475569; text-align: right; font-weight: bold; font-family: sans-serif;">${pct}%</td>
          </tr>
        `;
      });

      if (dailyRows.length === 0) {
        dailyRowsHtml = `
          <tr>
            <td colspan="3" style="padding: 20px; font-size: 13px; color: #94a3b8; text-align: center; font-style: italic; font-family: sans-serif;">Nenhum faturamento registrado neste mês ainda.</td>
          </tr>
        `;
      }
    }

    // 4. Driver Production grouped by filial
    let driversRowsHtml = "";
    if (incMotorista) {
      const prodRows = db.prepare(`
        SELECT 
          COALESCE(v.filial, 'Não Informada') AS filial, 
          COALESCE(m.nome, 'Não Informado') AS motorista_nome, 
          COUNT(v.id) AS cte_count, 
          SUM(v.frete) AS frete_sum, 
          SUM(v.icms) AS icms_sum, 
          SUM(v.total) AS total_sum 
        FROM viagens v 
        LEFT JOIN motoristas m ON v.motorista_id = m.id 
        WHERE strftime('%Y-%m', v.data_nf) = strftime('%Y-%m', 'now') 
        GROUP BY COALESCE(v.filial, 'Não Informada'), m.nome 
        ORDER BY COALESCE(v.filial, 'Não Informada') ASC, total_sum DESC
      `).all() as { filial: string; motorista_nome: string; cte_count: number; frete_sum: number; icms_sum: number; total_sum: number }[];

      const filiaisGroup: { [name: string]: any[] } = {};
      prodRows.forEach((row) => {
        if (!filiaisGroup[row.filial]) {
          filiaisGroup[row.filial] = [];
        }
        filiaisGroup[row.filial].push(row);
      });

      let gtCte = 0;
      let gtFrete = 0;
      let gtIcms = 0;
      let gtTotal = 0;

      Object.entries(filiaisGroup).forEach(([filialName, items]) => {
        const subCte = items.reduce((acc, current) => acc + (current.cte_count || 0), 0);
        const subFrete = items.reduce((acc, current) => acc + (current.frete_sum || 0), 0);
        const subIcms = items.reduce((acc, current) => acc + (current.icms_sum || 0), 0);
        const subTotal = items.reduce((acc, current) => acc + (current.total_sum || 0), 0);

        gtCte += subCte;
        gtFrete += subFrete;
        gtIcms += subIcms;
        gtTotal += subTotal;

        driversRowsHtml += `
          <tr style="background-color: #1e3a8a; color: white; font-weight: bold;">
            <td style="padding: 10px; font-size: 13px; font-family: sans-serif;">[+] ${filialName}</td>
            <td style="padding: 10px; font-size: 13px; text-align: center; font-family: sans-serif;">${subCte}</td>
            <td style="padding: 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${(subFrete ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${(subIcms ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${(subTotal ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
          </tr>
        `;

        items.forEach((item, index) => {
          driversRowsHtml += `
            <tr style="background-color: ${index % 2 === 0 ? '#f8fafc' : '#ffffff'}; border-bottom: 1px solid #e2e8f0;">
              <td style="padding: 10px; font-size: 12px; color: #334155; font-family: sans-serif;">&nbsp;&nbsp;&nbsp;&nbsp;${index + 1}º &nbsp; ${item.motorista_nome}</td>
              <td style="padding: 10px; font-size: 12px; color: #334155; text-align: center; font-family: sans-serif;">${item.cte_count}</td>
              <td style="padding: 10px; font-size: 12px; color: #475569; text-align: right; font-family: sans-serif;">${(item.frete_sum ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
              <td style="padding: 10px; font-size: 12px; color: #475569; text-align: right; font-family: sans-serif;">${(item.icms_sum ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
              <td style="padding: 10px; font-size: 12px; color: #0f172a; text-align: right; font-weight: bold; font-family: sans-serif;">${(item.total_sum ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            </tr>
          `;
        });
      });

      if (prodRows.length === 0) {
        driversRowsHtml = `
          <tr>
            <td colspan="5" style="padding: 20px; font-size: 13px; color: #94a3b8; text-align: center; font-style: italic; font-family: sans-serif;">Nenhuma viagem identificada neste mês ainda.</td>
          </tr>
        `;
      } else {
        driversRowsHtml += `
          <tr style="background-color: #0f172a; color: white; font-weight: bold; border-top: 2px solid #000;">
            <td style="padding: 12px 10px; font-size: 13px; font-family: sans-serif;">Total Geral Motoristas</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: center; font-family: sans-serif;">${gtCte}</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${(gtFrete ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${(gtIcms ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${(gtTotal ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
          </tr>
        `;
      }
    }

    // 5. Client production/faturamento
    let clientsRowsHtml = "";
    if (incCliente) {
      const activeGroups = db.prepare("SELECT * FROM grupos_economicos WHERE ativo = 1").all() as any[];
      const parsedGroups = activeGroups.map(g => ({
        ...g,
        cnpjs: g.cnpjs ? JSON.parse(g.cnpjs) : []
      }));

      const rawClientRows = db.prepare(`
        SELECT 
          COALESCE(c.razao_social, 'Não Informado') AS cliente_nome, 
          c.cnpj AS cliente_cnpj,
          COUNT(v.id) AS cte_count, 
          SUM(v.frete) AS frete_sum, 
          SUM(v.icms) AS icms_sum, 
          SUM(v.total) AS total_sum 
        FROM viagens v 
        LEFT JOIN clientes c ON v.cliente_id = c.id 
        WHERE strftime('%Y-%m', v.data_nf) = strftime('%Y-%m', 'now') 
        GROUP BY v.cliente_id, COALESCE(c.razao_social, 'Não Informado'), c.cnpj
      `).all() as { cliente_nome: string; cliente_cnpj: string | null; cte_count: number; frete_sum: number; icms_sum: number; total_sum: number }[];

      const groupedClientsMap: Record<string, { cliente_nome: string; cte_count: number; frete_sum: number; icms_sum: number; total_sum: number }> = {};
      
      rawClientRows.forEach(rc => {
        const cnpjClean = rc.cliente_cnpj ? rc.cliente_cnpj.replace(/\D/g, "") : "";
        const matchedGrp = parsedGroups.find(g => g.cnpjs.some((c: any) => c.cnpj.replace(/\D/g, "") === cnpjClean));
        
        const keyName = matchedGrp ? matchedGrp.nome : rc.cliente_nome;
        if (!groupedClientsMap[keyName]) {
          groupedClientsMap[keyName] = {
            cliente_nome: keyName,
            cte_count: 0,
            frete_sum: 0,
            icms_sum: 0,
            total_sum: 0
          };
        }
        groupedClientsMap[keyName].cte_count += rc.cte_count;
        groupedClientsMap[keyName].frete_sum += rc.frete_sum || 0;
        groupedClientsMap[keyName].icms_sum += rc.icms_sum || 0;
        groupedClientsMap[keyName].total_sum += rc.total_sum || 0;
      });

      const clientRows = Object.values(groupedClientsMap)
        .sort((a, b) => b.total_sum - a.total_sum);

      let cTotalCte = 0;
      let cTotalFrete = 0;
      let cTotalIcms = 0;
      let cTotalTotal = 0;

      clientRows.forEach((row, index) => {
        const fSum = row.frete_sum || 0;
        const iSum = row.icms_sum || 0;
        const tSum = row.total_sum || 0;

        cTotalCte += row.cte_count;
        cTotalFrete += fSum;
        cTotalIcms += iSum;
        cTotalTotal += tSum;

        clientsRowsHtml += `
          <tr style="background-color: ${index % 2 === 0 ? '#f8fafc' : '#ffffff'}; border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px; font-size: 12px; color: #334155; font-family: sans-serif;">${index + 1}º &nbsp; ${row.cliente_nome}</td>
            <td style="padding: 10px; font-size: 12px; color: #334155; text-align: center; font-family: sans-serif;">${row.cte_count}</td>
            <td style="padding: 10px; font-size: 12px; color: #475569; text-align: right; font-family: sans-serif;">${fSum.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 10px; font-size: 12px; color: #475569; text-align: right; font-family: sans-serif;">${iSum.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 10px; font-size: 12px; color: #0f172a; text-align: right; font-weight: bold; font-family: sans-serif;">${tSum.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
          </tr>
        `;
      });

      if (clientRows.length === 0) {
        clientsRowsHtml = `
          <tr>
            <td colspan="5" style="padding: 20px; font-size: 13px; color: #94a3b8; text-align: center; font-style: italic; font-family: sans-serif;">Nenhum faturamento por cliente identificado neste mês ainda.</td>
          </tr>
        `;
      } else {
        clientsRowsHtml += `
          <tr style="background-color: #0f172a; color: white; font-weight: bold; border-top: 2px solid #000;">
            <td style="padding: 12px 10px; font-size: 13px; font-family: sans-serif;">Total Geral Clientes</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: center; font-family: sans-serif;">${cTotalCte}</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${cTotalFrete.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${cTotalIcms.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
            <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-family: sans-serif;">${cTotalTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
          </tr>
        `;
      }
    }

    // Build the sections conditionally
    let resumoMetasHtml = "";
    if (incResumo) {
      resumoMetasHtml = `
              <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 16px; font-weight: 700; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px;">
                Resumo Geral de Metas (${monthNameYear})
              </h3>
              
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 25px;">
                <tr>
                  <td width="55%" style="vertical-align: middle;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="2">
                      <tr>
                        <td style="font-size: 14px; font-weight: bold; color: #10b981; padding: 4px 0; font-family: sans-serif;">
                          REALIZADO &nbsp; <span style="font-size: 12px; font-weight: normal; color: #64748b;">(${pctRealizado}%)</span>
                        </td>
                        <td align="right" style="font-size: 14px; font-weight: bold; color: #10b981; font-family: sans-serif;">
                          ${realizado.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </td>
                      </tr>
                      <tr>
                        <td style="font-size: 14px; font-weight: bold; color: #0ea5e9; padding: 4px 0; font-family: sans-serif;">
                          A FAZER &nbsp; <span style="font-size: 12px; font-weight: normal; color: #64748b;">(${pctAFazer}%)</span>
                        </td>
                        <td align="right" style="font-size: 14px; font-weight: bold; color: #0ea5e9; font-family: sans-serif;">
                          ${aFazer.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </td>
                      </tr>
                      <tr style="border-top: 1px dashed #cbd5e1;">
                        <td style="font-size: 14px; font-weight: 800; color: #0f172a; padding: 8px 0 4px 0; font-family: sans-serif;">
                          META MENSAL
                        </td>
                        <td align="right" style="font-size: 14px; font-weight: 800; color: #0f172a; padding: 8px 0 4px 0; font-family: sans-serif;">
                          ${meta.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td width="10%">&nbsp;</td>
                  <td width="35%" align="center" style="vertical-align: middle;">
                    <div style="width: 110px; height: 110px; border-radius: 50%; background: conic-gradient(#10b981 0% ${pctRealizado}%, #0ea5e9 ${pctRealizado}% 100%); display: inline-block; position: relative;">
                      <table width="100%" height="100%" border="0" cellspacing="0" cellpadding="0">
                        <tr>
                          <td align="center" style="vertical-align: middle;">
                            <div style="background-color: #ffffff; width: 70px; height: 70px; border-radius: 50%; line-height: 70px; font-size: 16px; font-weight: bold; color: #0f172a; text-align: center; font-family: sans-serif;">
                              ${pctRealizado}%
                            </div>
                          </td>
                        </tr>
                      </table>
                    </div>
                  </td>
                </tr>
              </table>

              <div style="background-color: #f8fafc; border-left: 4px solid #6366f1; padding: 15px; border-radius: 4px 8px 8px 4px; margin-bottom: 30px;">
                <p style="margin: 0; font-size: 13px; color: #475569; font-weight: 500; line-height: 1.5; font-family: sans-serif;">
                  A meta de faturamento mensal está estabelecida em <strong>${meta.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong>. 
                  Faltam apenas <strong>${aFazer.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong> para alcançarmos os 100%!
                </p>
              </div>
      `;
    }

    let evolucaoDiariaHtml = "";
    if (incEvolucao) {
      evolucaoDiariaHtml = `
              <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 16px; font-weight: 700; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px;">
                Evolução Diária do Faturamento (${monthNameYear})
              </h3>
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 30px; border-collapse: collapse;">
                <thead>
                  <tr style="background-color: #f1f5f9; border-bottom: 2px solid #e2e8f0;">
                    <th align="left" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 35%; font-family: sans-serif;">Data</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 45%; font-family: sans-serif;">Valor Faturado</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 20%; font-family: sans-serif;">% do Objetivo</th>
                  </tr>
                </thead>
                <tbody>
                  ${dailyRowsHtml}
                </tbody>
              </table>
      `;
    }

    let faturamentoMotoristaHtml = "";
    if (incMotorista) {
      faturamentoMotoristaHtml = `
              <h3 style="color: #1e293b; margin: 25px 0 15px 0; font-size: 16px; font-weight: 700; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px;">
                Produção por Motorista e por Filial
              </h3>
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 30px; border-collapse: collapse;">
                <thead>
                  <tr style="background-color: #f1f5f9; border-bottom: 2px solid #e2e8f0;">
                    <th align="left" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 45%; font-family: sans-serif;">Motorista</th>
                    <th align="center" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 10%; font-family: sans-serif;">CT-e</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 15%; font-family: sans-serif;">Frete</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 15%; font-family: sans-serif;">ICMS</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 15%; font-family: sans-serif;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${driversRowsHtml}
                </tbody>
              </table>
      `;
    }

    let faturamentoClienteHtml = "";
    if (incCliente) {
      faturamentoClienteHtml = `
              <h3 style="color: #1e293b; margin: 25px 0 15px 0; font-size: 16px; font-weight: 700; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px;">
                Faturamento por Cliente
              </h3>
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 30px; border-collapse: collapse;">
                <thead>
                  <tr style="background-color: #f1f5f9; border-bottom: 2px solid #e2e8f0;">
                    <th align="left" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 45%; font-family: sans-serif;">Cliente</th>
                    <th align="center" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 10%; font-family: sans-serif;">CT-e</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 15%; font-family: sans-serif;">Frete</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 15%; font-family: sans-serif;">ICMS</th>
                    <th align="right" style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 15%; font-family: sans-serif;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${clientsRowsHtml}
                </tbody>
              </table>
      `;
    }

    // fallback when all sections are disabled
    let noSectionsHtml = "";
    if (!incResumo && !incEvolucao && !incMotorista && !incCliente) {
      noSectionsHtml = `
        <div style="border: 2px dashed #cbd5e1; border-radius: 12px; padding: 40px; text-align: center;">
          <p style="margin: 0; font-size: 15px; color: #64748b; font-weight: bold; font-family: sans-serif;">
            Nenhuma seção foi selecionada para este envio de e-mail nas configurações do sistema.
          </p>
        </div>
      `;
    }

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Faturamento Work Transportes</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 20px 10px;">
    <tr>
      <td align="center">
        <table width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0;">
          
          <tr style="background-color: #0f172a;">
            <td style="padding: 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; text-transform: uppercase;">
                Work <span style="color: #6366f1;">Transportes</span>
              </h1>
              <p style="color: #94a3b8; margin: 5px 0 0 0; font-size: 13px; font-weight: 500;">
                Relatório Diário de Faturamento • ${dateStr} às ${timeStr}
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding: 30px;">
              ${noSectionsHtml}
              ${resumoMetasHtml}
              ${evolucaoDiariaHtml}
              ${faturamentoMotoristaHtml}
              ${faturamentoClienteHtml}
            </td>
          </tr>

          <tr style="background-color: #f8fafc; border-top: 1px solid #f1f5f9;">
            <td style="padding: 25px; text-align: center;">
              <p style="color: #94a3b8; font-size: 11px; margin: 0 0 5px 0; font-family: sans-serif;">
                Este é um relatório gerado automaticamente pelo Sistema de Controle de Faturamento Work Transportes.
              </p>
              <p style="color: #cbd5e1; font-size: 10px; margin: 0; font-family: sans-serif;">
                Hora de Processamento: ${now.toString()}
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return { html, coreStats: { realizado, meta, aFazer, pctRealizado, pctAFazer, dailyRowsCount } };
  }

  // Trigger automated sending of scheduled reports
  async function sendScheduledReport() {
    console.log("[Scheduler] Automated report dispatch check running...");
    const recipients = db.prepare("SELECT email FROM destinatarios_relatorios_email WHERE ativo = 1").all() as { email: string }[];
    if (recipients.length === 0) {
      console.log("[Scheduler] No active email recipients found. Skipping dispatch.");
      return;
    }
    const emails = recipients.map(r => r.email);
    const { html, coreStats } = gerarRelatorioHtml();
    const subject = `Relatório Diário de Faturamento - Work Transportes [${new Date().toLocaleDateString("pt-BR")}]`;
    
    try {
      const result = await sendReportMail(html, emails);
      const status = result.simulated ? 'SIMULADO - SMTP AUSENTE' : 'SUCESSO';
      
      db.prepare(`
        INSERT INTO relatorios_enviados_log (destinatarios, assunto, status, html_corpo)
        VALUES (?, ?, ?, ?)
      `).run(emails.join(", "), subject, status, html);
      
      console.log(`[Scheduler] Report dispatched on scheduled hour. Status: ${status}`);
    } catch (error: any) {
      console.error("[Scheduler Error] Failed scheduled dispatch:", error);
      db.prepare(`
        INSERT INTO relatorios_enviados_log (destinatarios, assunto, status, erro, html_corpo)
        VALUES (?, ?, ?, ?, ?)
      `).run(emails.join(", "), subject, 'ERRO', error.message, html);
    }
  }

  // Scheduler timer - checks every 20 seconds for matches (guard prevents multiple sends)
  let lastSentDate1 = "";
  let lastSentDate2 = "";

  function getSaoPauloTime(date: Date) {
    const timeStr = date.toLocaleTimeString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour12: false
    }); // e.g. "12:00:15"
    const [hourStr, minuteStr] = timeStr.split(":");
    return {
      hour: parseInt(hourStr || "0", 10),
      minute: parseInt(minuteStr || "0", 10)
    };
  }

  function parseTime(timeStr: string) {
    if (!timeStr) return null;
    const parts = timeStr.trim().split(":");
    if (parts.length !== 2) return null;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return null;
    return { hour: h, minute: m };
  }

  setInterval(async () => {
    try {
      const now = new Date();
      
      const todayStr = now.toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo"
      }); // e.g. "01/06/2026"
      
      // Load current config
      const config = db.prepare("SELECT * FROM configuracao_relatorios_email LIMIT 1").get() as any;
      if (!config || !config.ativo) return;

      const spTime = getSaoPauloTime(now);

      // Check if current hour-minute matches Send Time 1
      const target1 = parseTime(config.horario_envio_1);
      if (target1 && spTime.hour === target1.hour && spTime.minute === target1.minute && lastSentDate1 !== todayStr) {
        console.log(`[Scheduler] Match Send Time 1 (${config.horario_envio_1}) at America/Sao_Paulo local time ${spTime.hour}:${String(spTime.minute).padStart(2, "0")}. Disbursing report emails...`);
        lastSentDate1 = todayStr;
        await sendScheduledReport();
      }

      // Check if current hour-minute matches Send Time 2
      const target2 = parseTime(config.horario_envio_2);
      if (target2 && spTime.hour === target2.hour && spTime.minute === target2.minute && lastSentDate2 !== todayStr) {
        console.log(`[Scheduler] Match Send Time 2 (${config.horario_envio_2}) at America/Sao_Paulo local time ${spTime.hour}:${String(spTime.minute).padStart(2, "0")}. Disbursing report emails...`);
        lastSentDate2 = todayStr;
        await sendScheduledReport();
      }
    } catch (err: any) {
      console.error("[Scheduler Interval Check failure]", err);
    }
  }, 20000); // Check every 20 seconds to be fully robust against event loop delays and timer drift. Guard prevents double sending.

  // API Endpoints for Email Reporting Setup
  app.get("/api/configuracao-email", (req, res) => {
    try {
      let config = db.prepare("SELECT * FROM configuracao_relatorios_email LIMIT 1").get() as any;
      if (!config) {
        db.prepare("INSERT INTO configuracao_relatorios_email (meta_faturamento, horario_envio_1, horario_envio_2, ativo) VALUES (6000000.00, '12:00', '18:00', 1)").run();
        config = db.prepare("SELECT * FROM configuracao_relatorios_email LIMIT 1").get() as any;
      }
      const destinatarios = db.prepare("SELECT * FROM destinatarios_relatorios_email").all() as any[];
      const logs = db.prepare("SELECT id, data_envio, destinatarios, assunto, status, erro FROM relatorios_enviados_log ORDER BY data_envio DESC LIMIT 35").all() as any[];
      
      res.json({
        config,
        destinatarios,
        logs
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/configuracao-email", (req, res) => {
    try {
      const { 
        meta_faturamento, 
        horario_envio_1, 
        horario_envio_2, 
        ativo,
        incluir_resumo_metas,
        incluir_evolucao_diaria,
        incluir_faturamento_motorista,
        incluir_faturamento_cliente,
        smtp_host,
        smtp_port,
        smtp_user,
        smtp_pass,
        smtp_from_email
      } = req.body;
      
      let configRow = db.prepare("SELECT id FROM configuracao_relatorios_email LIMIT 1").get() as any;
      if (!configRow) {
        db.prepare("INSERT INTO configuracao_relatorios_email (meta_faturamento, horario_envio_1, horario_envio_2, ativo) VALUES (6000000.00, '12:00', '18:00', 1)").run();
        configRow = db.prepare("SELECT id FROM configuracao_relatorios_email LIMIT 1").get() as any;
      }
      const targetId = configRow.id;
      
      const parsedSmtpPort = (smtp_port !== undefined && smtp_port !== null && String(smtp_port).trim() !== "") 
        ? parseInt(String(smtp_port), 10) 
        : null;

      db.prepare(`
        UPDATE configuracao_relatorios_email 
        SET meta_faturamento = ?, 
            horario_envio_1 = ?, 
            horario_envio_2 = ?, 
            ativo = ?,
            incluir_resumo_metas = ?,
            incluir_evolucao_diaria = ?,
            incluir_faturamento_motorista = ?,
            incluir_faturamento_cliente = ?,
            smtp_host = ?,
            smtp_port = ?,
            smtp_user = ?,
            smtp_pass = ?,
            smtp_from_email = ?
        WHERE id = ?
      `).run(
        meta_faturamento, 
        horario_envio_1, 
        horario_envio_2, 
        (ativo === 1 || ativo === true) ? 1 : 0,
        incluir_resumo_metas !== undefined ? (incluir_resumo_metas ? 1 : 0) : 1,
        incluir_evolucao_diaria !== undefined ? (incluir_evolucao_diaria ? 1 : 0) : 1,
        incluir_faturamento_motorista !== undefined ? (incluir_faturamento_motorista ? 1 : 0) : 1,
        incluir_faturamento_cliente !== undefined ? (incluir_faturamento_cliente ? 1 : 0) : 1,
        smtp_host !== undefined ? smtp_host : null,
        parsedSmtpPort,
        smtp_user !== undefined ? smtp_user : null,
        smtp_pass !== undefined ? smtp_pass : null,
        smtp_from_email !== undefined ? smtp_from_email : null,
        targetId
      );
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/configuracao-email/destinatarios", (req, res) => {
    try {
      const { nome, email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "O e-mail é obrigatório." });
      }
      
      const info = db.prepare(`
        INSERT INTO destinatarios_relatorios_email (nome, email, ativo)
        VALUES (?, ?, 1)
      `).run(nome || "", email);
      
      res.json({ id: info.lastInsertRowid, nome, email, ativo: 1 });
    } catch (e: any) {
      if (e.message.includes("UNIQUE")) {
        return res.status(400).json({ error: "Este endereço de e-mail já está registrado." });
      }
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/configuracao-email/destinatarios/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM destinatarios_relatorios_email WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/configuracao-email/destinatarios/:id/toggle", (req, res) => {
    try {
      db.prepare("UPDATE destinatarios_relatorios_email SET ativo = 1 - ativo WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/configuracao-email/enviar-teste", async (req, res) => {
    try {
      const recipients = db.prepare("SELECT email FROM destinatarios_relatorios_email WHERE ativo = 1").all() as { email: string }[];
      if (recipients.length === 0) {
        return res.status(400).json({ error: "Nenhum destinatário ativo cadastrado no sistema." });
      }
      const emails = recipients.map(r => r.email);
      const { html, coreStats } = gerarRelatorioHtml();
      const subject = `[Envio de Teste] Relatório Diário de Faturamento - Work Transportes [${new Date().toLocaleDateString("pt-BR")}]`;
      
      const sendResult = await sendReportMail(html, emails);
      const status = sendResult.simulated ? 'SIMULADO - SMTP AUSENTE' : 'SUCESSO';
      
      db.prepare(`
        INSERT INTO relatorios_enviados_log (destinatarios, assunto, status, html_corpo)
        VALUES (?, ?, ?, ?)
      `).run(emails.join(", "), subject, status, html);
      
      res.json({
        success: true,
        summary: sendResult,
        status,
        coreStats,
        htmlPreview: html
      });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  // --- LOGIN AUTHENTICATION ---
  app.post("/api/auth/login", (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Usuário e senha são obrigatórios." });
      }

      // Check if user exists in db
      const user = db.prepare("SELECT * FROM usuarios_sistema WHERE LOWER(username) = LOWER(?) AND ativo = 1").get(username.trim()) as any;
      if (!user) {
        return res.status(401).json({ error: "Usuário não encontrado ou inativo." });
      }

      if (user.senha !== password) {
        return res.status(401).json({ error: "Senha incorreta." });
      }

      // Hide the password in response
      const { senha, ...userSafe } = user;

      res.json({
        success: true,
        user: userSafe
      });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  // --- SYSTEM USERS AND PERMISSIONS MANAGEMENT ---
  app.get("/api/usuarios-sistema", (req, res) => {
    try {
      const users = db.prepare("SELECT id, username, nome, role, senha, visualizar_dashboard, visualizar_calendario, gerenciar_viagens, gerenciar_clientes, gerenciar_motoristas, gerenciar_tarifas, gerenciar_faturas, ver_exclusoes, gerenciar_configuracoes, ativo FROM usuarios_sistema ORDER BY id ASC").all();
      res.json(users);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/usuarios-sistema", (req, res) => {
    try {
      const {
        username,
        senha,
        nome,
        role,
        visualizar_dashboard,
        visualizar_calendario,
        gerenciar_viagens,
        gerenciar_clientes,
        gerenciar_motoristas,
        gerenciar_tarifas,
        gerenciar_faturas,
        ver_exclusoes,
        gerenciar_configuracoes,
        ativo
      } = req.body;

      if (!username || !username.trim()) {
        return res.status(400).json({ error: "Nome de usuário é obrigatório." });
      }

      // Check for duplicates
      const exists = db.prepare("SELECT id FROM usuarios_sistema WHERE LOWER(username) = LOWER(?)").get(username.trim());
      if (exists) {
        return res.status(400).json({ error: `O usuário '${username}' já está cadastrado.` });
      }

      const stmt = db.prepare(`
        INSERT INTO usuarios_sistema (
          username, senha, nome, role,
          visualizar_dashboard, visualizar_calendario, gerenciar_viagens, gerenciar_clientes, 
          gerenciar_motoristas, gerenciar_tarifas, gerenciar_faturas, 
          ver_exclusoes, gerenciar_configuracoes, ativo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const result = stmt.run(
        username.trim().toLowerCase(),
        senha || "123",
        nome || "",
        role || "OPERADOR",
        visualizar_dashboard ? 1 : 0,
        visualizar_calendario ? 1 : 0,
        gerenciar_viagens ? 1 : 0,
        gerenciar_clientes ? 1 : 0,
        gerenciar_motoristas ? 1 : 0,
        gerenciar_tarifas ? 1 : 0,
        gerenciar_faturas ? 1 : 0,
        ver_exclusoes ? 1 : 0,
        gerenciar_configuracoes ? 1 : 0,
        ativo ? 1 : 0
      );

      res.status(201).json({ success: true, id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/usuarios-sistema/:id", (req, res) => {
    try {
      const { id } = req.params;
      const {
        senha,
        nome,
        role,
        visualizar_dashboard,
        visualizar_calendario,
        gerenciar_viagens,
        gerenciar_clientes,
        gerenciar_motoristas,
        gerenciar_tarifas,
        gerenciar_faturas,
        ver_exclusoes,
        gerenciar_configuracoes,
        ativo
      } = req.body;

      // Check if we are editing 'admin'
      const userToEdit = db.prepare("SELECT username FROM usuarios_sistema WHERE id = ?").get(id) as any;
      if (!userToEdit) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      let finalAtivo = ativo ? 1 : 0;
      let finalRole = role || "OPERADOR";
      
      // Admin user must always be active and remain admin
      if (userToEdit.username === "admin") {
        finalAtivo = 1;
        finalRole = "ADMIN";
      }

      db.prepare(`
        UPDATE usuarios_sistema
        SET senha = ?,
            nome = ?,
            role = ?,
            visualizar_dashboard = ?,
            visualizar_calendario = ?,
            gerenciar_viagens = ?,
            gerenciar_clientes = ?,
            gerenciar_motoristas = ?,
            gerenciar_tarifas = ?,
            gerenciar_faturas = ?,
            ver_exclusoes = ?,
            gerenciar_configuracoes = ?,
            ativo = ?
        WHERE id = ?
      `).run(
        senha || "123",
        nome || "",
        finalRole,
        visualizar_dashboard ? 1 : 0,
        visualizar_calendario ? 1 : 0,
        gerenciar_viagens ? 1 : 0,
        gerenciar_clientes ? 1 : 0,
        gerenciar_motoristas ? 1 : 0,
        gerenciar_tarifas ? 1 : 0,
        gerenciar_faturas ? 1 : 0,
        ver_exclusoes ? 1 : 0,
        gerenciar_configuracoes ? 1 : 0,
        finalAtivo,
        id
      );

      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/usuarios-sistema/:id", (req, res) => {
    try {
      const { id } = req.params;
      const userToDelete = db.prepare("SELECT username FROM usuarios_sistema WHERE id = ?").get(id) as any;
      
      if (!userToDelete) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      if (userToDelete.username === "admin") {
        return res.status(400).json({ error: "O usuário 'admin' padrão não pode ser excluído." });
      }

      db.prepare("DELETE FROM usuarios_sistema WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/usuarios-sistema/:id/toggle", (req, res) => {
    try {
      const { id } = req.params;
      const userToToggle = db.prepare("SELECT username FROM usuarios_sistema WHERE id = ?").get(id) as any;
      
      if (!userToToggle) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      if (userToToggle.username === "admin") {
        return res.status(400).json({ error: "O usuário 'admin' não pode ser desativado." });
      }

      db.prepare("UPDATE usuarios_sistema SET ativo = 1 - ativo WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ==========================================
  // ALERTAS SECTION
  // ==========================================
  app.get("/api/alertas/atrasados/count", (req, res) => {
    try {
      const pendingAlerts = db.prepare(`
        SELECT created_at FROM alertas WHERE status = 'PENDENTE'
      `).all() as { created_at: string }[];

      let count = 0;
      const now = new Date();
      for (const alert of pendingAlerts) {
        if (!alert.created_at) continue;
        let normalizedStr = alert.created_at.replace(" ", "T");
        if (!normalizedStr.endsWith("Z") && !normalizedStr.includes("-") && !normalizedStr.includes("+")) {
          normalizedStr += "Z";
        }
        const createdDate = new Date(normalizedStr);
        const diffMs = now.getTime() - createdDate.getTime();
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        if (diffHours >= 48) {
          count++;
        }
      }
      res.json({ count });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/alertas", (req, res) => {
    try {
      const alertas = db.prepare(`
        SELECT a.*, v.cte as viagem_cte, v.nota_fiscal as viagem_nf, v.data_nf as viagem_data,
               m.nome as motorista_nome, c.razao_social as cliente_nome
        FROM alertas a
        LEFT JOIN viagens v ON a.viagem_id = v.id
        LEFT JOIN motoristas m ON v.motorista_id = m.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
        ORDER BY a.created_at DESC
      `).all();
      res.json(alertas);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/alertas", (req, res) => {
    try {
      const { viagem_id, cte_numero, motivo, filial, centro_operador } = req.body;
      if (!viagem_id) {
        return res.status(400).json({ error: "O CTE escolhido é obrigatório." });
      }
      if (!motivo || !motivo.trim()) {
        return res.status(400).json({ error: "O motivo do alerta é obrigatório." });
      }
      if (!filial) {
        return res.status(400).json({ error: "A filial geradora é obrigatória." });
      }

      const nowIso = new Date().toISOString();
      const stmt = db.prepare(`
        INSERT INTO alertas (viagem_id, cte_numero, motivo, filial, centro_operador, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'PENDENTE', ?, ?)
      `);
      const info = stmt.run(viagem_id, cte_numero || null, motivo.trim(), filial, centro_operador || null, nowIso, nowIso);

      res.json({ success: true, id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/alertas/:id/resolver", (req, res) => {
    try {
      const { id } = req.params;
      const nowIso = new Date().toISOString();
      db.prepare(`
        UPDATE alertas
        SET status = 'RESOLVIDO', resolvido_em = ?, updated_at = ?
        WHERE id = ?
      `).run(nowIso, nowIso, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/alertas/:id", (req, res) => {
    try {
      const { id } = req.params;
      db.prepare("DELETE FROM alertas WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
