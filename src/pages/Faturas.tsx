import React, { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Plus,
  FileText,
  AlertCircle,
  CheckCircle,
  Clock,
  X,
  Truck,
  Calendar,
  DollarSign,
  History,
  Trash,
  Trash2,
  Settings,
  TrendingUp,
  Building,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format, isPast, isToday, addDays, isBefore } from "date-fns";
import {
  formatCurrency,
  formatHistoryKey,
  formatHistoryValue,
  cn,
} from "../lib/utils";

interface ViagemFatura {
  id: number;
  cliente_nome: string;
  nota_fiscal: string;
  cte: string;
  total: number;
  vencimento: string;
  status: string;
  // added properties for modal
  data_nf?: string;
  frete?: number;
  coleta?: string;
  destino?: string;
  produto?: string;
  quantidade?: number;
  antecipado?: number;
  banco_antecipacao?: string;
  taxa_banco?: number;
  data_antecipacao?: string;
  cliente_id?: number | string;
  data_emissao_cte?: string;
  data_recebimento?: string;
  pagamento_quinzenal?: number;
}

const isVencido = (dataStr: string) => {
  if (!dataStr) return false;
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const todayStr = `${year}-${month}-${day}`;
  
  const compDate = dataStr.includes("T") ? dataStr.split("T")[0] : dataStr;
  return compDate < todayStr;
};

const isVencendoLogo = (dataStr: string) => {
  if (!dataStr) return false;
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const todayStr = `${year}-${month}-${day}`;
  
  const compDate = dataStr.includes("T") ? dataStr.split("T")[0] : dataStr;
  
  const d5 = new Date();
  d5.setDate(d5.getDate() + 5);
  const year5 = d5.getFullYear();
  const month5 = String(d5.getMonth() + 1).padStart(2, "0");
  const day5 = String(d5.getDate()).padStart(2, "0");
  const fiveDaysStr = `${year5}-${month5}-${day5}`;
  
  return compDate >= todayStr && compDate <= fiveDaysStr;
};

export function Faturas() {
  const [faturas, setFaturas] = useState<ViagemFatura[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [motoristas, setMotoristas] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [selectedFatura, setSelectedFatura] = useState<ViagemFatura | null>(
    null,
  );
  const [historico, setHistorico] = useState<any[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateType, setDateType] = useState<"vencimento" | "emissao">("vencimento");
  const [showFilters, setShowFilters] = useState(false);

  // Anticipation states (Módulo de Antecipação Bancária)
  const [isConfiguringAnticipation, setIsConfiguringAnticipation] = useState(false);
  const [antBanco, setAntBanco] = useState("BANCO ANTECIPA");
  const [antTaxa, setAntTaxa] = useState(0);
  const [antData, setAntData] = useState("");

  // Data de recebimento editing
  const [isConfiguringDataRecebimento, setIsConfiguringDataRecebimento] = useState(false);
  const [newDataRecebimento, setNewDataRecebimento] = useState("");

  // Deletion and Selection states
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deletingIds, setDeletingIds] = useState<number[]>([]);
  const [isExcluting, setIsExcluting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleConfirmExcluir = async () => {
    if (!deleteReason.trim()) {
      setErrorMessage("Por favor, informe o motivo da exclusão.");
      return;
    }
    
    setIsExcluting(true);
    setErrorMessage("");
    try {
      for (const id of deletingIds) {
        const response = await fetch(`/api/viagens/${id}/excluir`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ motivo: deleteReason }),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Erro ao excluir fatura.");
        }
      }

      // Success
      setShowDeleteModal(false);
      setDeleteReason("");
      setDeletingIds([]);
      // Clear deleted IDs from selectedIds
      setSelectedIds((prev) => prev.filter((id) => !deletingIds.includes(id)));
      
      // Close details if the selected one was deleted
      if (selectedFatura && deletingIds.includes(selectedFatura.id)) {
        setSelectedFatura(null);
      }

      fetchFaturas();
    } catch (e: any) {
      console.error(e);
      setErrorMessage("Erro ao excluir faturas: " + e.message);
    } finally {
      setIsExcluting(false);
    }
  };

  useEffect(() => {
    fetchFaturas();
  }, []);

  const fetchFaturas = () => {
    fetch("/api/viagens")
      .then((res) => res.json())
      .then((d) => Array.isArray(d) ? setFaturas(d) : setFaturas([]))
      .catch((e) => {
        console.error(e);
        setFaturas([]);
      });

    fetch("/api/motoristas")
      .then((res) => res.json())
      .then((d) => Array.isArray(d) ? setMotoristas(d) : setMotoristas([]))
      .catch(console.error);

    fetch("/api/clientes")
      .then((res) => res.json())
      .then((d) => Array.isArray(d) ? setClientes(d) : setClientes([]))
      .catch(console.error);
  };

  const handleMarcarPago = (id: number) => {
    fetch(`/api/viagens/${id}/pago`, { method: "PUT" })
      .then((res) => {
        if (res.ok) {
          fetchFaturas();
          if (selectedFatura && selectedFatura.id === id) {
            setSelectedFatura((prev) =>
              prev ? { ...prev, status: "PAGO" } : null,
            );
          }
        }
      })
      .catch(console.error);
  };

  const openDetalhes = (fatura: ViagemFatura) => {
    setSelectedFatura(fatura);
    
    // Initialize bank anticipation states from fatura
    setIsConfiguringAnticipation(false);
    setIsConfiguringDataRecebimento(false);
    setAntBanco(fatura.banco_antecipacao || "BANCO ANTECIPA");
    setAntTaxa(fatura.taxa_banco !== undefined && fatura.taxa_banco !== null ? fatura.taxa_banco : 0);
    // Standard default date is the fatura emission date (data_nf) or some past dates.
    // If we have data_nf, use its split date, otherwise standard current date as fallback.
    const defaultDate = fatura.data_antecipacao 
      ? fatura.data_antecipacao 
      : (fatura.data_nf ? fatura.data_nf.split("T")[0] : new Date().toISOString().split("T")[0]);
    setAntData(defaultDate);

    fetch(`/api/viagens/${fatura.id}/historico`)
      .then((res) => res.json())
      .then((data) => setHistorico(data))
      .catch(console.error);
  };

  const handleSaveAnticipacao = (id: number, enable: boolean) => {
    const payload = enable ? {
      antecipado: 1,
      banco_antecipacao: antBanco || "BANCO ANTECIPA",
      taxa_banco: Number(antTaxa),
      data_antecipacao: antData
    } : {
      antecipado: 0,
      banco_antecipacao: null,
      taxa_banco: null,
      data_antecipacao: null
    };

    fetch(`/api/viagens/${id}/antecipacao`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    })
    .then((res) => {
      if (res.ok) {
        fetchFaturas();
        setSelectedFatura((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            ...payload
          };
        });
        setIsConfiguringAnticipation(false);
        // Refresh history log too!
        fetch(`/api/viagens/${id}/historico`)
          .then((res) => res.json())
          .then((data) => setHistorico(data))
          .catch(console.error);
      }
    })
    .catch(console.error);
  };

  const handleSaveDataRecebimento = (id: number) => {
    fetch(`/api/viagens/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...selectedFatura,
        data_recebimento: newDataRecebimento,
        motivo_alteracao: "Alteração manual da data de recebimento"
      })
    })
    .then((res) => {
      if (res.ok) {
        fetchFaturas();
        setSelectedFatura((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            data_recebimento: newDataRecebimento
          };
        });
        setIsConfiguringDataRecebimento(false);
      }
    })
    .catch(console.error);
  };

  const dateFilteredFaturas = (Array.isArray(faturas) ? faturas : []).filter((fatura) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || 
      (fatura.cliente_nome && fatura.cliente_nome.toLowerCase().includes(term)) ||
      (fatura.nota_fiscal && fatura.nota_fiscal.toLowerCase().includes(term)) ||
      (fatura.cte && String(fatura.cte).includes(term));

    if (startDate || endDate) {
      const targetDate = dateType === "vencimento" ? fatura.vencimento : fatura.data_nf;
      if (targetDate) {
        const compDate = targetDate.includes("T") ? targetDate.split("T")[0] : targetDate;
        if (startDate && compDate < startDate) return false;
        if (endDate && compDate > endDate) return false;
      } else {
        return false;
      }
    }
    return matchesSearch;
  });

  const getBruto = (f: ViagemFatura) => f.frete !== undefined && f.frete !== null && f.frete > 0 ? f.frete : (f.total || 0);

  const totalValor = dateFilteredFaturas.reduce((acc, f) => acc + (f.total || 0), 0);
  const totalValorBruto = dateFilteredFaturas.reduce((acc, f) => acc + getBruto(f), 0);
  
  const totalPago = dateFilteredFaturas
    .filter((f) => f.status === "PAGO")
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalPagoBruto = dateFilteredFaturas
    .filter((f) => f.status === "PAGO")
    .reduce((acc, f) => acc + getBruto(f), 0);
    
  const totalVencido = dateFilteredFaturas
    .filter((f) => f && f.status !== "PAGO" && isVencido(f.vencimento))
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalVencidoBruto = dateFilteredFaturas
    .filter((f) => f && f.status !== "PAGO" && isVencido(f.vencimento))
    .reduce((acc, f) => acc + getBruto(f), 0);
    
  const totalPendente = totalValor - totalPago;
  const totalPendenteBruto = totalValorBruto - totalPagoBruto;
  
  const totalAntecipado = dateFilteredFaturas
    .filter((f) => f.antecipado === 1)
    .reduce((acc, f) => {
      const baseValue = getBruto(f);
        
      let diffDays = 0;
      const vencStr = f.data_recebimento || f.vencimento;
      const anteStr = f.data_antecipacao || (f.data_nf ? f.data_nf.split("T")[0] : new Date().toISOString().split("T")[0]);
      
      const parseToUTC = (dateStr: string) => {
        if (!dateStr || dateStr.trim() === "") return NaN;
        const d = new Date(dateStr + "T12:00:00");
        return d.getTime();
      };
      
      const vTime = parseToUTC(vencStr);
      const aTime = parseToUTC(anteStr);
      
      if (!isNaN(vTime) && !isNaN(aTime)) {
        if (aTime >= vTime) {
          diffDays = 0;
        } else {
          const diffTime = Math.abs(vTime - aTime);
          diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }
      }
      
      const days = diffDays > 0 ? diffDays : 0;
      const activeTaxa = f.taxa_banco || 0;
      
      const discountValue = activeTaxa > 0 && days > 0
        ? parseFloat((baseValue * (activeTaxa / 100 / 30) * days).toFixed(2))
        : 0;
      
      const receivedValue = Math.max(0, baseValue - discountValue);
      return acc + receivedValue;
    }, 0);

  const totalAntecipadoBruto = dateFilteredFaturas
    .filter((f) => f.antecipado === 1)
    .reduce((acc, f) => acc + getBruto(f), 0);

  const getStatusInfo = (status: string) => {
    if (status === "PAGO") {
      return {
        label: "Pago",
        color: "bg-emerald-100 text-emerald-700",
        icon: CheckCircle,
      };
    }
    return {
      label: "Pendente",
      color: "bg-orange-100 text-orange-700 dark:text-orange-400",
      icon: Clock,
    };
  };

  const filteredFaturas = dateFilteredFaturas.filter((fatura) => {
    let matchesStatus = true;
    if (statusFilter !== "Todos") {
      if (statusFilter === "Recebido") {
        matchesStatus = fatura.status === "PAGO";
      } else if (statusFilter === "Pendente") {
        matchesStatus = fatura.status !== "PAGO" && !isVencido(fatura.vencimento);
      } else if (statusFilter === "Vencido") {
        matchesStatus = fatura.status !== "PAGO" && isVencido(fatura.vencimento);
      } else if (statusFilter === "Antecipados") {
        matchesStatus = fatura.antecipado === 1;
      }
    }

    return matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Faturas a Receber
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
            Controle de pagamentos de clientes, pendências e acompanhamento.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 w-full sm:w-auto">
          <Link target="_self"
            to="/viagens/nova"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 w-full sm:w-auto transition-colors"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
            Nova Fatura
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-hidden min-w-0">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6 text-indigo-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest truncate mb-1">
              Total Faturado
            </p>
            <p className="text-xl sm:text-3xl xl:text-lg 2xl:text-2xl min-[1480px]:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalValor)}>
              {new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(totalValor)}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 block mt-1 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalValorBruto)}>
              Bruto (sem ICMS): {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalValorBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-hidden min-w-0">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center shrink-0">
              <CheckCircle className="h-6 w-6 text-emerald-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest truncate mb-1">
              Total Recebido
            </p>
            <p className="text-xl sm:text-3xl xl:text-lg 2xl:text-2xl min-[1480px]:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalPago)}>
              {new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(totalPago)}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 block mt-1 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalPagoBruto)}>
              Bruto (sem ICMS): {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalPagoBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-hidden min-w-0">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center shrink-0">
              <AlertCircle className="h-6 w-6 text-orange-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest truncate mb-1">
              Total Pendente
            </p>
            <p className="text-xl sm:text-3xl xl:text-lg 2xl:text-2xl min-[1480px]:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalPendente)}>
              {new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(totalPendente)}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 block mt-1 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalPendenteBruto)}>
              Bruto (sem ICMS): {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalPendenteBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-hidden min-w-0">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center shrink-0">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest truncate mb-1">
              Total Vencido
            </p>
            <p className="text-xl sm:text-3xl xl:text-lg 2xl:text-2xl min-[1480px]:text-3xl font-black tracking-tight text-red-600 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalVencido)}>
              {new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(totalVencido)}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 block mt-1 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalVencidoBruto)}>
              Bruto (sem ICMS): {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalVencidoBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-hidden min-w-0">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center shrink-0">
              <TrendingUp className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest truncate mb-1">
              VALOR ANTECIPADO
            </p>
            <p className="text-xl sm:text-3xl xl:text-lg 2xl:text-2xl min-[1480px]:text-3xl font-black tracking-tight text-indigo-600 dark:text-indigo-400 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalAntecipado)}>
              {new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(totalAntecipado)}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 block mt-1 truncate" title={new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalAntecipadoBruto)}>
              Bruto (sem ICMS): {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalAntecipadoBruto)}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 sm:p-8 shadow-sm rounded-3xl border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col lg:flex-row justify-between gap-4 mb-8">
          <div className="relative flex-1 lg:max-w-md">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
              <Search className="h-5 w-5 text-slate-400" aria-hidden="true" />
            </div>
            <input
              type="text"
              name="search"
              id="search"
              className="block w-full rounded-xl border-slate-200 dark:border-slate-700 pl-11 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm h-11 border bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 font-medium transition-colors"
              placeholder="Buscar por fatura ou cliente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full lg:w-auto">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-bold h-11 shadow-sm transition-all w-full",
                showFilters 
                  ? "bg-slate-100 dark:bg-slate-800 text-indigo-600 border-indigo-200 dark:border-indigo-900" 
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              )}
            >
              <Filter className={cn("mr-2 h-4 w-4", showFilters ? "text-indigo-600" : "text-slate-500 dark:text-slate-400")} />
              Filtros
            </button>
            <select className="rounded-xl border-slate-200 dark:border-slate-700 text-sm font-bold focus:border-indigo-500 focus:ring-indigo-500 h-11 px-4 border text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 shadow-sm transition-colors w-full"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="Todos">Todos</option>
              <option value="Recebido">Recebido</option>
              <option value="Pendente">Pendente</option>
              <option value="Vencido">Vencido</option>
              <option value="Antecipados">Antecipados</option>
            </select>
          </div>
        </div>

        {showFilters && (
          <div className="mb-8 p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-4 animate-in slide-in-from-top-2 duration-200">
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Filtrar por Campo de Data</label>
              <select
                value={dateType}
                onChange={(e) => setDateType(e.target.value as "vencimento" | "emissao")}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              >
                <option value="vencimento">Data de Vencimento</option>
                <option value="emissao">Data de Emissão (Data da NF)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Data Inicial</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Data Final</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              />
            </div>
            {(startDate || endDate) && (
              <div className="md:col-span-3 flex justify-end">
                <button
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                  }}
                  className="text-xs font-bold text-rose-600 flex items-center hover:text-rose-700"
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Limpar datas do filtro
                </button>
              </div>
            )}
          </div>
        )}

        {selectedIds.length > 0 && (
          <div className="mb-4 p-4 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl flex items-center justify-between animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="flex items-center space-x-3">
              <span className="text-sm font-bold text-indigo-900 dark:text-indigo-400">
                {selectedIds.length} {selectedIds.length === 1 ? "fatura selecionada" : "faturas selecionadas"}
              </span>
              <button
                onClick={() => setSelectedIds([])}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-450 hover:underline"
              >
                Limpar seleção
              </button>
            </div>
            <button
              onClick={() => {
                setDeletingIds(selectedIds);
                setDeleteReason("");
                setErrorMessage("");
                setShowDeleteModal(true);
              }}
              className="inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-red-700/90 focus:outline-none transition-colors border-0"
            >
              <Trash className="mr-2 h-4 w-4" />
              Excluir selecionados
            </button>
          </div>
        )}

        {/* Desktop View Table */}
        <div className="hidden lg:block overflow-auto max-h-[600px] ring-1 ring-slate-100 dark:ring-slate-700/50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/60 custom-scrollbar">
          <table className="min-w-full divide-y divide-slate-100 relative">
            <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 z-10 shadow-xs">
              <tr>
                <th scope="col" className="py-4 pl-6 w-12 text-left">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-slate-900 transition-colors cursor-pointer"
                    checked={
                      filteredFaturas.length > 0 &&
                      filteredFaturas.every((f) => selectedIds.includes(f.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        const allIds = filteredFaturas.map((f) => f.id);
                        setSelectedIds((prev) => Array.from(new Set([...prev, ...allIds])));
                      } else {
                        const fFiltersIds = new Set(filteredFaturas.map((f) => f.id));
                        setSelectedIds((prev) => prev.filter((id) => !fFiltersIds.has(id)));
                      }
                    }}
                  />
                </th>
                <th
                  scope="col"
                  className="py-4 pl-3 pr-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Cliente
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Documentos (NF/CT-e)
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Vencimento
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Valor Total
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Situação
                </th>
                <th scope="col" className="relative py-4 pl-3 pr-6">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white dark:bg-slate-900">
              {filteredFaturas.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-sm font-medium text-slate-500 dark:text-slate-400"
                  >
                    Nenhuma fatura registrada.
                  </td>
                </tr>
              ) : (
                filteredFaturas.map((fatura) => {
                  const statusInfo = getStatusInfo(fatura.status);
                  const Icon = statusInfo.icon;
                  const vencido =
                    isVencido(fatura.vencimento) && fatura.status !== "PAGO";
                  const vencendo =
                    isVencendoLogo(fatura.vencimento) &&
                    fatura.status !== "PAGO";

                  const isChecked = selectedIds.includes(fatura.id);

                  return (
                    <tr
                      key={fatura.id}
                      className={cn(
                        "hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors",
                        isChecked ? "bg-indigo-50/20 dark:bg-indigo-950/10" : ""
                      )}
                    >
                      <td className="whitespace-nowrap py-5 pl-6 w-12 text-sm">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-slate-900 transition-colors cursor-pointer"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) => [...prev, fatura.id]);
                            } else {
                              setSelectedIds((prev) => prev.filter((id) => id !== fatura.id));
                            }
                          }}
                        />
                      </td>
                      <td className="whitespace-nowrap py-5 pl-3 pr-3 text-sm">
                        <div className="font-bold text-slate-900 dark:text-slate-100 mb-0.5">
                          {fatura.cliente_nome || "-"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-5 text-sm font-bold text-slate-900 dark:text-slate-100">
                        {fatura.nota_fiscal ? `NF: ${fatura.nota_fiscal}` : "-"}{" "}
                        <br />
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          CT-e: {fatura.cte || "-"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-5 text-sm">
                        <div className="flex items-center">
                          <span
                            className={`font-bold ${vencido ? "text-red-600" : "text-slate-900 dark:text-slate-100"}`}
                          >
                            {(() => {
                              if (!fatura.vencimento) return "-";
                              try {
                                const d = new Date(fatura.vencimento + "T12:00:00");
                                if (isNaN(d.getTime())) return "-";
                                return format(d, "dd/MM/yyyy");
                              } catch (e) {
                                return "-";
                              }
                            })()}
                          </span>
                          {vencido && (
                            <span className="ml-2 inline-flex items-center rounded-md bg-red-50 dark:bg-red-500/10 px-2 py-0.5 text-xs font-bold text-red-700 ring-1 ring-inset ring-red-600/10">
                              Vencido
                            </span>
                          )}
                          {vencendo && !vencido && (
                            <span className="ml-2 inline-flex items-center rounded-md bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 text-xs font-bold text-orange-700 dark:text-orange-400 ring-1 ring-inset ring-orange-600/10 dark:ring-orange-500/20">
                              Vence breve
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-5 text-sm">
                        <div className="font-bold text-slate-900 dark:text-slate-100 mb-0.5">
                          {formatCurrency(fatura.total)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-5 text-sm">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`inline-flex items-center rounded-lg px-3 py-1 text-xs font-bold tracking-wide uppercase ${statusInfo.color}`}
                          >
                            <Icon className="mr-1.5 h-3.5 w-3.5" />
                            {statusInfo.label}
                          </span>
                          {fatura.antecipado === 1 && (
                            <span className="inline-flex items-center rounded bg-indigo-50 dark:bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-400 border border-indigo-200/40 dark:border-indigo-500/10">
                              Antecipada
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="relative whitespace-nowrap py-5 pl-3 pr-6 text-right text-sm font-bold space-x-3">
                        {fatura.status !== "PAGO" && (
                          <button
                            onClick={() => handleMarcarPago(fatura.id)}
                            className="text-emerald-600 hover:text-emerald-950 dark:hover:text-emerald-400 transition-colors"
                          >
                            Pago
                          </button>
                        )}
                        <button
                          onClick={() => openDetalhes(fatura)}
                          className="text-indigo-600 hover:text-indigo-950 dark:hover:text-indigo-450 transition-colors"
                        >
                          Detalhes
                        </button>
                        <button
                          onClick={() => {
                            setDeletingIds([fatura.id]);
                            setDeleteReason("");
                            setErrorMessage("");
                            setShowDeleteModal(true);
                          }}
                          className="text-rose-600 hover:text-rose-950 dark:hover:text-rose-450 transition-colors"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View Card List */}
        <div className="block lg:hidden space-y-4">
          {filteredFaturas.length === 0 ? (
            <div className="text-center text-slate-500 dark:text-slate-400 py-12 text-sm font-medium">
              Nenhuma fatura registrada.
            </div>
          ) : (
            filteredFaturas.map((fatura) => {
              const statusInfo = getStatusInfo(fatura.status);
              const Icon = statusInfo.icon;
              const vencido =
                isVencido(fatura.vencimento) && fatura.status !== "PAGO";
              const vencendo =
                isVencendoLogo(fatura.vencimento) &&
                fatura.status !== "PAGO";

              const isChecked = selectedIds.includes(fatura.id);

              return (
                <div
                  key={fatura.id}
                  className={cn(
                    "p-5 rounded-2xl border flex flex-col gap-3 shadow-sm transition-all",
                    isChecked
                      ? "bg-indigo-50/10 dark:bg-indigo-950/10 border-indigo-200 dark:border-indigo-900"
                      : "bg-slate-50/50 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="h-5 w-5 mt-0.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-slate-900 transition-colors cursor-pointer shrink-0"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds((prev) => [...prev, fatura.id]);
                          } else {
                            setSelectedIds((prev) => prev.filter((id) => id !== fatura.id));
                          }
                        }}
                      />
                      <div>
                        <span className="text-[10px] font-black tracking-widest text-slate-400 uppercase">Cliente</span>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
                          {fatura.cliente_nome || "-"}
                        </h4>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 items-end">
                      <span
                        className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[10px] font-black tracking-wide uppercase ${statusInfo.color}`}
                      >
                        <Icon className="mr-1 h-3 w-3" />
                        {statusInfo.label}
                      </span>
                      {fatura.antecipado === 1 && (
                        <span className="inline-flex items-center rounded bg-indigo-50 dark:bg-indigo-500/10 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-400 border border-indigo-200/40 dark:border-indigo-500/10 uppercase tracking-wide">
                          Antecipada
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Documentos</span>
                      <div className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                        {fatura.nota_fiscal ? `NF: ${fatura.nota_fiscal}` : "-"}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                        CT-e: {fatura.cte || "-"}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Vencimento</span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span
                          className={`font-semibold text-sm ${vencido ? "text-red-650 text-red-500" : "text-slate-800 dark:text-slate-200"}`}
                        >
                          {(() => {
                            if (!fatura.vencimento) return "-";
                            try {
                              const d = new Date(fatura.vencimento + "T12:00:00");
                              if (isNaN(d.getTime())) return "-";
                              return format(d, "dd/MM/yyyy");
                            } catch (e) {
                              return "-";
                            }
                          })()}
                        </span>
                        {vencido && (
                          <span className="inline-flex items-center rounded-md bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 text-[9px] font-bold text-red-700 ring-1 ring-inset ring-red-600/10">
                            Vencido
                          </span>
                        )}
                        {vencendo && !vencido && (
                          <span className="inline-flex items-center rounded-md bg-orange-50 dark:bg-orange-500/10 px-1.5 py-0.5 text-[9px] font-bold text-orange-700 dark:text-orange-400 ring-1 ring-inset ring-orange-600/10 dark:ring-orange-500/20">
                            Breve
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Total</span>
                      <span className="text-base font-black text-slate-900 dark:text-slate-100">
                        {formatCurrency(fatura.total)}
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      {fatura.status !== "PAGO" && (
                        <button
                          onClick={() => handleMarcarPago(fatura.id)}
                          className="inline-flex items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 px-3 py-2 text-xs font-black text-emerald-600 dark:text-emerald-400 transition-colors"
                        >
                          Pagar
                        </button>
                      )}
                      <button
                        onClick={() => openDetalhes(fatura)}
                        className="inline-flex items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-505/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 px-3 py-2 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 transition-colors"
                      >
                        Detalhes
                      </button>
                      <button
                        onClick={() => {
                          setDeletingIds([fatura.id]);
                          setDeleteReason("");
                          setErrorMessage("");
                          setShowDeleteModal(true);
                        }}
                        className="inline-flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/45 dark:hover:bg-red-950/90 p-2 text-xs font-bold text-red-600 dark:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {selectedFatura && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center">
                  <FileText className="h-5 w-5 text-indigo-700" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Resumo da Fatura
                  </h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Documento #
                    {selectedFatura.nota_fiscal ||
                      selectedFatura.cte ||
                      selectedFatura.id}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedFatura(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 dark:bg-slate-800 p-2 rounded-full transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-slate-50 dark:bg-slate-800/50">
              {/* Cima: Info Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <div className="flex items-center text-slate-500 dark:text-slate-400 mb-2">
                    <Truck className="h-4 w-4 mr-2" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Cliente
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {selectedFatura.cliente_nome || "-"}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <div className="flex items-center text-slate-500 dark:text-slate-400 mb-2">
                    <Calendar className="h-4 w-4 mr-2" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Vencimento
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center">
                    {(() => {
                      if (!selectedFatura.vencimento) return "-";
                      try {
                        const d = new Date(selectedFatura.vencimento + "T12:00:00");
                        if (isNaN(d.getTime())) return "-";
                        return format(d, "dd/MM/yyyy");
                      } catch (e) {
                        return "-";
                      }
                    })()}
                    {isVencido(selectedFatura.vencimento) &&
                      selectedFatura.status !== "PAGO" && (
                        <span className="ml-2 inline-flex items-center rounded-md bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 text-[10px] font-bold text-red-700 ring-1 ring-inset ring-red-600/10">
                          VENCIDO
                        </span>
                      )}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <div className="flex items-center text-slate-500 dark:text-slate-400 mb-2">
                    <DollarSign className="h-4 w-4 mr-2" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Valor Total
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 text-lg">
                    {formatCurrency(selectedFatura.total)}
                  </div>
                </div>

                <div
                  className={`p-4 rounded-2xl border shadow-sm flex flex-col justify-center ${selectedFatura.status === "PAGO" ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20" : "bg-orange-50 dark:bg-orange-500/10 border-orange-200 dark:border-orange-500/20"}`}
                >
                  <div className="flex items-center mb-1">
                    <span className="text-xs font-bold uppercase tracking-wider opacity-70">
                      Status
                    </span>
                  </div>
                  <div
                    className={`font-bold flex items-center text-lg ${selectedFatura.status === "PAGO" ? "text-emerald-700" : "text-orange-700 dark:text-orange-400"}`}
                  >
                    {selectedFatura.status === "PAGO" ? (
                      <CheckCircle className="h-5 w-5 mr-1.5" />
                    ) : (
                      <Clock className="h-5 w-5 mr-1.5" />
                    )}
                    {selectedFatura.status === "PAGO" ? "PAGO" : "PENDENTE"}
                  </div>
                </div>
              </div>

              {/* Meio: Detalhes Adicionais (se existirem) & Botão de Pagar */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 uppercase tracking-widest">
                    Documentos de Transporte
                  </h4>
                  <div className="flex flex-wrap gap-6">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
                        Nota Fiscal
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-lg inline-block border border-slate-200 dark:border-slate-700">
                        {selectedFatura.nota_fiscal || "-"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
                        CT-e
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-lg inline-block border border-slate-200 dark:border-slate-700">
                        {selectedFatura.cte || "-"}
                      </div>
                    </div>
                    {selectedFatura.data_nf && (
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
                          Data Emissão NF
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {(() => {
                            try {
                              const d = new Date((selectedFatura.data_nf || "") + "T12:00:00");
                              if (isNaN(d.getTime())) return "-";
                              return format(d, "dd/MM/yyyy");
                            } catch (e) {
                              return "-";
                            }
                          })()}
                        </div>
                      </div>
                    )}
                    {selectedFatura.data_emissao_cte && (
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
                          Data Emissão CT-e
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {(() => {
                            try {
                              const d = new Date((selectedFatura.data_emissao_cte || "") + "T12:00:00");
                              if (isNaN(d.getTime())) return "-";
                              return format(d, "dd/MM/yyyy");
                            } catch (e) {
                              return "-";
                            }
                          })()}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
                        Previsão Recebimento
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {selectedFatura.pagamento_quinzenal === 1 
                            ? "Quinzenal" 
                            : !selectedFatura.data_emissao_cte
                              ? <span className="text-orange-500 font-medium text-xs">Data de emissão do CT-e não informada.</span>
                              : (() => {
                                  if (!selectedFatura.data_recebimento) return "-";
                                  try {
                                    const d = new Date(selectedFatura.data_recebimento + "T12:00:00");
                                    if (isNaN(d.getTime())) return "-";
                                    return format(d, "dd/MM/yyyy");
                                  } catch (e) {
                                    return "-";
                                  }
                                })()
                          }
                        </div>
                        {isConfiguringDataRecebimento ? (
                          <div className="flex items-center gap-0.5">
                            <input
                              type="date"
                              value={newDataRecebimento}
                              onChange={(e) => setNewDataRecebimento(e.target.value)}
                              className="rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs p-1"
                            />
                            <button onClick={() => handleSaveDataRecebimento(selectedFatura.id)} className="text-emerald-600 hover:text-emerald-800"><CheckCircle className="h-4 w-4" /></button>
                            <button onClick={() => setIsConfiguringDataRecebimento(false)} className="text-rose-600 hover:text-rose-800"><X className="h-4 w-4" /></button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setNewDataRecebimento(selectedFatura.data_recebimento || (selectedFatura.vencimento ? selectedFatura.vencimento.split("T")[0] : new Date().toISOString().split("T")[0]));
                              setIsConfiguringDataRecebimento(true);
                            }}
                            className="text-indigo-600 hover:text-indigo-800 transition-colors"
                          >
                            <Calendar className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto mt-4 sm:mt-0">
                  {selectedFatura.status !== "PAGO" && (
                    <button
                      onClick={() => handleMarcarPago(selectedFatura.id)}
                      className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors w-full sm:w-auto"
                    >
                      <CheckCircle className="mr-2 h-5 w-5" />
                      Marcar como Pago
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setDeletingIds([selectedFatura.id]);
                      setDeleteReason("");
                      setErrorMessage("");
                      setShowDeleteModal(true);
                    }}
                    className="inline-flex items-center justify-center rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700 focus:outline-none transition-colors w-full sm:w-auto border-0"
                  >
                    <Trash className="mr-2 h-5 w-5" />
                    Excluir Fatura
                  </button>
                </div>
              </div>

              {/* ANTECIPAÇÃO BANCÁRIA */}
              {(() => {
                const total = selectedFatura.total || 0;
                const baseValue = selectedFatura.frete !== undefined && selectedFatura.frete !== null && selectedFatura.frete > 0
                  ? selectedFatura.frete
                  : total;
                
                // Get vencimento and data_antecipacao as dates safely
                let diffDays = 0;
                const vencStr = selectedFatura.data_recebimento || selectedFatura.vencimento;
                const anteStr = selectedFatura.data_antecipacao || antData;
                
                const parseToUTC = (dateStr: string) => {
                  if (!dateStr) return null;
                  const cleanStr = dateStr.split("T")[0];
                  const parts = cleanStr.split("-");
                  if (parts.length === 3) {
                    return Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                  }
                  const d = new Date(dateStr);
                  if (isNaN(d.getTime())) return null;
                  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
                };

                if (vencStr && anteStr) {
                  const utc_venc = parseToUTC(vencStr);
                  const utc_ante = parseToUTC(anteStr);
                  if (utc_venc !== null && utc_ante !== null) {
                    const diffTime = utc_venc - utc_ante;
                    diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                  }
                }
                
                const days = diffDays > 0 ? diffDays : 0;
                const activeTaxa = selectedFatura.antecipado === 1 && selectedFatura.taxa_banco !== undefined && selectedFatura.taxa_banco !== null
                  ? selectedFatura.taxa_banco
                  : antTaxa;
                
                // Real discount value without pre-rounding ratePercentage
                const discountValue = activeTaxa > 0 && days > 0
                  ? parseFloat((baseValue * (activeTaxa / 100 / 30) * days).toFixed(2))
                  : 0;
                
                const receivedValue = parseFloat(Math.max(0, baseValue - discountValue).toFixed(2));
                const receivedPercent = baseValue > 0 ? parseFloat(((receivedValue / baseValue) * 100).toFixed(2)) : 100;
                
                // Percentage representation for display (e.g. 0,58%)
                const appliedRatePercent = baseValue > 0 ? (discountValue / baseValue) * 100 : 0;
                const formattedRatePercent = parseFloat(appliedRatePercent.toFixed(2));
                
                const showAntInfo = selectedFatura.antecipado === 1 || isConfiguringAnticipation;
                
                return (
                  <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm mb-8">
                    {/* Header of Section */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-widest flex items-center">
                          <TrendingUp className="mr-2 h-4 w-4 text-indigo-500" />
                          Antecipação Bancária
                        </h4>
                        {selectedFatura.antecipado === 1 && (
                          <span className="inline-flex items-center rounded-full bg-indigo-50 dark:bg-indigo-500/10 px-3 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-500/20">
                            {selectedFatura.banco_antecipacao || "BANCO ANTECIPA"}
                          </span>
                        )}
                        {selectedFatura.antecipado !== 1 && (
                          <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                            Não antecipada
                          </span>
                        )}
                      </div>
                      
                      <div className="flex gap-2 w-full sm:w-auto">
                        {selectedFatura.antecipado === 1 ? (
                          <>
                            <button
                              onClick={() => {
                                // Toggle local configure form visibility
                                setIsConfiguringAnticipation(!isConfiguringAnticipation);
                                if (!isConfiguringAnticipation) {
                                  setAntBanco(selectedFatura.banco_antecipacao || "BANCO ANTECIPA");
                                  setAntTaxa(selectedFatura.taxa_banco !== undefined && selectedFatura.taxa_banco !== null ? selectedFatura.taxa_banco : 0);
                                  setAntData(selectedFatura.data_antecipacao || (selectedFatura.data_nf ? selectedFatura.data_nf.split("T")[0] : new Date().toISOString().split("T")[0]));
                                }
                              }}
                              className="inline-flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-neutral-50 transition-colors shadow-sm"
                            >
                              <Settings className="mr-1.5 h-3.5 w-3.5" />
                              {isConfiguringAnticipation ? "Fechar Edição" : "Editar Regras"}
                            </button>
                            <button
                              onClick={() => handleSaveAnticipacao(selectedFatura.id, false)}
                              className="inline-flex items-center justify-center rounded-lg bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-455 transition-colors"
                            >
                              Remover
                            </button>
                          </>
                        ) : (
                          !isConfiguringAnticipation && (
                            <button
                              onClick={() => {
                                setIsConfiguringAnticipation(true);
                                setAntBanco(selectedFatura.banco_antecipacao || "BANCO ANTECIPA");
                                setAntTaxa(selectedFatura.taxa_banco !== undefined && selectedFatura.taxa_banco !== null ? selectedFatura.taxa_banco : 0);
                                setAntData(selectedFatura.data_antecipacao || (selectedFatura.data_nf ? selectedFatura.data_nf.split("T")[0] : new Date().toISOString().split("T")[0]));
                              }}
                              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold transition-colors w-full sm:w-auto border-0"
                            >
                              <Plus className="mr-1.5 h-3.5 w-3.5" />
                              Habilitar Antecipação
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Display info cards if we have an active anticipation OR if configuring */}
                    {showAntInfo && (
                      <div className="space-y-6">
                        {/* 3 Metrics Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* Card 1: Valor Original */}
                          <div className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                              VALOR BRUTO
                            </span>
                            <span className="text-xl font-black text-slate-900 dark:text-slate-100 block">
                              {formatCurrency(baseValue)}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500 block mt-1">
                              Fatura Original: {formatCurrency(total)}
                            </span>
                          </div>

                          {/* Card 2: Valor Recebido */}
                          <div className="bg-emerald-50/40 dark:bg-emerald-500/5 p-5 rounded-2xl border border-emerald-100/50 dark:border-emerald-500/10">
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
                              VALOR ANTECIPADO (RECEBIDO)
                            </span>
                            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 block">
                              {formatCurrency(receivedValue)}
                            </span>
                            <span className="text-[11px] font-medium text-emerald-500 dark:text-emerald-400 block mt-1">
                              Bruto menos desconto
                            </span>
                          </div>

                          {/* Card 3: Desconto Aplicado */}
                          <div className="bg-rose-50/40 dark:bg-rose-500/5 p-5 rounded-2xl border border-rose-100/50 dark:border-rose-500/10">
                            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-450 uppercase tracking-wider block mb-1">
                              DESCONTO APLICADO
                            </span>
                            <span className="text-xl font-black text-rose-600 dark:text-rose-450 block">
                              {formatCurrency(discountValue)}
                            </span>
                            <span className="text-[11px] font-semibold text-rose-500 block mt-1">
                              {formattedRatePercent.toString().replace(".", ",")}% sobre o bruto
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar Portion */}
                        <div className="pt-2">
                          <div className="flex justify-between items-center text-xs text-slate-500 mb-1.5">
                            <span className="font-semibold text-slate-650 dark:text-slate-400">Proporção retida pelo banco</span>
                            <span className="font-extrabold text-rose-600 dark:text-rose-455">{formattedRatePercent.toString().replace(".", ",")}% sobre o bruto</span>
                          </div>
                          
                          {/* Elegant Bar Track */}
                          <div className="relative w-full h-3 bg-rose-500/20 dark:bg-rose-500/15 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-emerald-500 dark:bg-emerald-600 rounded-full transition-all duration-300"
                              style={{ width: `${receivedPercent}%` }}
                            />
                          </div>
                          
                          <div className="flex justify-between items-center mt-1 text-[11px]">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{receivedPercent.toString().replace(".", ",")}% recebido do bruto</span>
                            <span className="font-bold text-rose-600 dark:text-rose-450">retido sobre o bruto</span>
                          </div>
                        </div>

                        {/* Detailed Information Rows */}
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3 text-sm">
                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Valor da Fatura (com ICMS)</span>
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {formatCurrency(total)}
                            </span>
                          </div>

                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                              Frete Bruto (Base de Cálculo)
                              <span className="inline-flex items-center rounded-full bg-indigo-50 dark:bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                                Sem ICMS
                              </span>
                            </span>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                              {formatCurrency(baseValue)}
                            </span>
                          </div>

                          {total - baseValue > 0 && (
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 dark:text-slate-400 font-semibold">ICMS Desconsiderado (Diferença)</span>
                              <span className="font-bold text-slate-500 dark:text-slate-400">
                                {formatCurrency(total - baseValue)}
                              </span>
                            </div>
                          )}

                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Data da antecipação</span>
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {(() => {
                                const activeDate = selectedFatura.antecipado === 1 ? selectedFatura.data_antecipacao : antData;
                                if (!activeDate) return "-";
                                try {
                                  const d = new Date(activeDate + "T12:00:00");
                                  if (isNaN(d.getTime())) return "-";
                                  return format(d, "dd/MM/yyyy");
                                } catch (e) {
                                  return "-";
                                }
                              })()}
                            </span>
                          </div>

                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Previsão Recebimento</span>
                            {isConfiguringDataRecebimento ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="date"
                                  value={newDataRecebimento}
                                  onChange={(e) => setNewDataRecebimento(e.target.value)}
                                  className="rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm p-1 text-slate-900 dark:text-slate-100"
                                />
                                <button onClick={() => handleSaveDataRecebimento(selectedFatura.id)} className="text-emerald-600 font-black text-xs hover:text-emerald-800">Salvar</button>
                                <button onClick={() => setIsConfiguringDataRecebimento(false)} className="text-rose-600 font-black text-xs hover:text-rose-800">X</button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-800 dark:text-slate-100">
                                  {(selectedFatura.data_recebimento || selectedFatura.vencimento) ? (() => {
                                    try {
                                      const renderDate = selectedFatura.data_recebimento || selectedFatura.vencimento;
                                      const d = new Date(renderDate + "T12:00:00");
                                      if (isNaN(d.getTime())) return "-";
                                      return format(d, "dd/MM/yyyy");
                                    } catch (e) {
                                      return "-";
                                    }
                                  })() : "-"}
                                </span>
                                <button
                                  onClick={() => {
                                    setNewDataRecebimento(selectedFatura.data_recebimento || (selectedFatura.vencimento ? selectedFatura.vencimento.split("T")[0] : new Date().toISOString().split("T")[0]));
                                    setIsConfiguringDataRecebimento(true);
                                  }}
                                  className="text-indigo-600 hover:text-indigo-800 transition-colors"                
                                >
                                  <Calendar className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Dias para vencer</span>
                            <span className="font-bold text-indigo-650 dark:text-indigo-400">
                              {days} {days === 1 ? "dia" : "dias"}
                            </span>
                          </div>

                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Taxa do banco (a.m.)</span>
                            <span className="font-bold text-rose-600 dark:text-rose-400">
                              {activeTaxa.toString().replace(".", ",")}% a.m.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Configuration panel (collapsible edit form) */}
                    {isConfiguringAnticipation && (
                      <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                        <h5 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">
                          Configurações de Antecipação
                        </h5>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                              Banco Parceiro
                            </label>
                            <input
                              type="text"
                              value={antBanco}
                              onChange={(e) => setAntBanco(e.target.value)}
                              placeholder="Ex: BANCO ANTECIPA"
                              className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm px-3.5 py-2 transition-colors text-slate-900 dark:text-slate-100"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                              Taxa do Banco (a.m. %)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={antTaxa}
                              onChange={(e) => setAntTaxa(parseFloat(e.target.value) || 0)}
                              placeholder="Ex: 3,50"
                              className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm px-3.5 py-2 transition-colors text-slate-900 dark:text-slate-100"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                              Data de Execução
                            </label>
                            <input
                              type="date"
                              value={antData}
                              onChange={(e) => setAntData(e.target.value)}
                              className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm px-3.5 py-2 transition-colors text-slate-900 dark:text-slate-100 [color-scheme:dark]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row justify-end gap-2 pt-4">
                          <button
                            type="button"
                            onClick={() => setIsConfiguringAnticipation(false)}
                            className="inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 transition-colors w-full sm:w-auto"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveAnticipacao(selectedFatura.id, true)}
                            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white transition-colors w-full sm:w-auto border-0 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                          >
                            Salvar Antecipação
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Baixo: Historico */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center uppercase tracking-widest">
                  <History className="mr-2 h-4 w-4 text-indigo-500" />
                  Histórico de Alterações ({historico.length})
                </h4>

                {historico.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700 shadow-sm border-dashed">
                    <History className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 dark:text-slate-400 font-medium text-sm">
                      Nenhuma alteração registrada em sistema.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                    {historico.map((item, idx) => (
                      <div
                        key={item.id}
                        className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                      >
                        <div className="flex items-center justify-center w-10 h-10 rounded-full border-2 border-white bg-indigo-50 dark:bg-indigo-500/10 text-indigo-500 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm relative z-10">
                          <History className="h-4 w-4" />
                        </div>
                        <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-2xl border border-slate-100 dark:border-slate-700/50 bg-white dark:bg-slate-900 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] hover:shadow-md transition-shadow">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2">
                            <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                              Registro de Alteração
                            </div>
                            <time className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 px-2 py-0.5 rounded-md border border-slate-100 dark:border-slate-700/50">
                              {new Date(item.data_alteracao).toLocaleString(
                                "pt-BR",
                              )}
                            </time>
                          </div>
                          <div className="text-slate-700 dark:text-slate-300 text-sm">
                            <span className="font-semibold block mb-1 text-slate-600 dark:text-slate-300">
                              Descrição / Motivo:
                            </span>
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-700/50 text-slate-800 dark:text-slate-200 italic">
                              "{item.motivo}"
                            </div>
                          </div>

                          {item.detalhes && (
                            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/50">
                              <span className="font-bold text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">
                                Dados Alterados
                              </span>
                              {(() => {
                                try {
                                  const detalhes = JSON.parse(item.detalhes);
                                  const { antes, depois } = detalhes;
                                  const mudancas = Object.keys(depois).filter(
                                    (key) =>
                                      String(antes[key]) !==
                                        String(depois[key]) &&
                                      key !== "motivo_alteracao",
                                  );

                                  if (mudancas.length === 0)
                                    return (
                                      <span className="text-xs text-slate-400">
                                        Nenhuma mudança identificada.
                                      </span>
                                    );

                                  return (
                                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                                      {mudancas.map((key, i) => (
                                        <div
                                          key={key}
                                          className={`flex flex-col sm:flex-row sm:items-center p-2 sm:p-3 text-xs ${i !== mudancas.length - 1 ? "border-b border-slate-100 dark:border-slate-700/50" : ""}`}
                                        >
                                          <div className="font-medium text-slate-500 dark:text-slate-400 w-full sm:w-1/3 mb-1 sm:mb-0">
                                            {formatHistoryKey(key)}:
                                          </div>
                                          <div className="flex items-center flex-1 space-x-2">
                                            <span
                                              className="line-through text-red-500 bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 rounded border border-red-100 dark:border-red-500/20 truncate max-w-[150px]"
                                              title={String(
                                                antes[key] || "Vazio",
                                              )}
                                            >
                                              {formatHistoryValue(
                                                key,
                                                antes[key],
                                                motoristas,
                                                clientes,
                                              )}
                                            </span>
                                            <span className="text-slate-300">
                                              →
                                            </span>
                                            <span
                                              className="text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-100 dark:border-emerald-500/20 font-medium truncate max-w-[150px]"
                                              title={String(
                                                depois[key] || "Vazio",
                                              )}
                                            >
                                              {formatHistoryValue(
                                                key,
                                                depois[key],
                                                motoristas,
                                                clientes,
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  );
                                } catch (e) {
                                  return (
                                    <span className="text-xs text-red-500">
                                      Erro ao decodificar detalhes
                                    </span>
                                  );
                                }
                              })()}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-850 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center text-red-600">
                  <Trash className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Confirmar Exclusão
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {deletingIds.length === 1 
                      ? "Excluindo 1 CT-e selecionado" 
                      : `Excluindo ${deletingIds.length} CT-es selecionados`
                    }
                  </p>
                </div>
              </div>
              <button
                disabled={isExcluting}
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingIds([]);
                }}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 dark:bg-slate-800 p-2 rounded-full transition-colors disabled:opacity-50 border-0 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                Esta ação é irreversível. Os dados do CT-e serão removidos das faturas ativas e enviados para a lista de excluídos.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                  Motivo da Exclusão <span className="text-red-500">*</span>
                </label>
                <textarea
                  disabled={isExcluting}
                  rows={3}
                  value={deleteReason}
                  onChange={(e) => {
                    setDeleteReason(e.target.value);
                    if (e.target.value.trim() && errorMessage) setErrorMessage("");
                  }}
                  placeholder="Ex: CT-e refeito por erro de valores da tarifa, CTe substituído..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium p-3 bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-red-550 focus:border-red-550 transition-shadow disabled:opacity-50"
                  required
                />
              </div>

              {errorMessage && (
                <div className="p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 flex items-center animate-in fade-in duration-150">
                  <AlertCircle className="mr-2 h-4 w-4 shrink-0" />
                  {errorMessage}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-700/50 flex space-x-3 justify-end">
              <button
                disabled={isExcluting}
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingIds([]);
                }}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                disabled={isExcluting || !deleteReason.trim()}
                onClick={handleConfirmExcluir}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm focus:outline-none transition-colors border-0 disabled:opacity-55 disabled:cursor-not-allowed flex items-center cursor-pointer"
              >
                {isExcluting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Excluindo...
                  </>
                ) : (
                  "Confirmar Exclusão"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
