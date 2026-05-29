const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.join(process.cwd(), 'database.sqlite');
const db = new Database(dbPath);

const clientes = db.prepare("SELECT id, tipo_vencimento, pagamento_quinzenal FROM clientes").all();
const quinzenalClientes = new Set();
for (const c of clientes) {
  if (c.pagamento_quinzenal === 1 || c.tipo_vencimento === "QUINZENA" || c.tipo_vencimento === "QUINZENAL") {
    quinzenalClientes.add(c.id);
  }
}

const viagens = db.prepare("SELECT id, data_emissao_cte, cliente_id FROM viagens").all();
const stmt = db.prepare("UPDATE viagens SET data_recebimento = ? WHERE id = ?");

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
console.log(`Updated ${updated} records.`);
