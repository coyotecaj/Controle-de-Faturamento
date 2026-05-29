import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  value: number | string | null | undefined,
): string {
  if (value === null || value === undefined || value === "") return "R$ 0,00";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(num);
}

export function formatHistoryKey(key: string) {
  const names: Record<string, string> = {
    motorista_id: "Motorista",
    cliente_id: "Cliente",
    data_nf: "Data da NF",
    nota_fiscal: "Nota Fiscal",
    cte: "CT-e",
    status: "Status",
    cm: "Cavalo Mecânico (CM)",
    placas_carretas: "Placas Carretas",
    coleta: "Coleta",
    destino: "Destino",
    produto: "Produto",
    quantidade: "Quantidade",
    tarifa_m3: "Tarifa (m³)",
    frete: "Frete",
    icms: "ICMS",
    total: "Total",
    percentual_icms: "% ICMS",
    filial: "Filial",
    vencimento: "Vencimento",
    observacoes: "Observações",
  };
  return names[key] || key.replace(/_/g, " ");
}

export function formatCNPJ(cnpj: string): string {
  const cleaned = cnpj.replace(/\D/g, "");
  if (cleaned.length !== 14) return cnpj;
  return cleaned.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5"
  );
}

export function formatHistoryValue(
  key: string,
  value: any,
  motoristas: any[] = [],
  clientes: any[] = [],
) {
  if (value === null || value === undefined || value === "") return "Vazio";

  if (["frete", "icms", "total", "tarifa_m3"].includes(key)) {
    return formatCurrency(Number(value));
  }

  if (key === "motorista_id") {
    const m = motoristas.find((m) => String(m.id) === String(value));
    return m ? m.nome : value;
  }

  if (key === "cliente_id") {
    const c = clientes.find((c) => String(c.id) === String(value));
    return c ? c.nome_fantasia : value;
  }

  if (key === "data_nf" || key === "vencimento") {
    if (String(value).includes("T")) {
      return new Date(value).toLocaleDateString("pt-BR");
    } else {
      const parts = String(value).split("-");
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }
  }

  return String(value);
}
