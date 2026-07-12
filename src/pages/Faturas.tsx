import React, { useState, useEffect, useRef } from "react";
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
  FileDown,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format, isPast, isToday, addDays, isBefore } from "date-fns";
import {
  formatCurrency,
  formatHistoryKey,
  formatHistoryValue,
  cn,
} from "../lib/utils";
import { useAuth } from "../components/AuthContext";
import { FaturasPdfModal } from "../components/FaturasPdfModal";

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
  data_pagamento?: string;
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

const formatBRL = (val: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(val);
};

const getValueFontSizeClass = (valueStr: string) => {
  const len = valueStr.length;
  if (len > 14) {
    return "text-xs min-[380px]:text-sm sm:text-lg md:text-xl xl:text-[10px] min-[1350px]:text-xs min-[1480px]:text-sm min-[1650px]:text-base min-[1750px]:text-lg 2xl:text-xl font-black";
  }
  if (len > 10) {
    return "text-sm min-[380px]:text-base sm:text-xl md:text-2xl xl:text-[11px] min-[1350px]:text-xs min-[1480px]:text-sm min-[1650px]:text-lg min-[1750px]:text-xl 2xl:text-2xl font-black";
  }
  return "text-base min-[380px]:text-lg sm:text-2xl md:text-3xl xl:text-xs min-[1350px]:text-sm min-[1480px]:text-base min-[1650px]:text-xl min-[1750px]:text-2xl 2xl:text-3xl font-black";
};

export function Faturas() {
  const { user } = useAuth();
  
  // Reopen states
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenPassword, setReopenPassword] = useState("");
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [reopenError, setReopenError] = useState("");
  const [reopenLoading, setReopenLoading] = useState(false);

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
  const [periodFilter, setPeriodFilter] = useState("Este Mês");
  const [dateType, setDateType] = useState<"vencimento" | "emissao">("vencimento");
  const [showFilters, setShowFilters] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);

  // Anticipation states (Módulo de Antecipação Bancária)
  const [isConfiguringAnticipation, setIsConfiguringAnticipation] = useState(false);
  const [antBanco, setAntBanco] = useState("BANCO ANTECIPA");
  const [antTaxa, setAntTaxa] = useState(0);
  const [antData, setAntData] = useState("");

  // Data de recebimento editing
  const [isConfiguringDataRecebimento, setIsConfiguringDataRecebimento] = useState(false);
  const [newDataRecebimento, setNewDataRecebimento] = useState("");

  // Vencimento editing
  const [isConfiguringVencimento, setIsConfiguringVencimento] = useState(false);
  const [newVencimento, setNewVencimento] = useState("");

  // Data de pagamento editing
  const [isConfiguringDataPagamento, setIsConfiguringDataPagamento] = useState(false);
  const [newDataPagamento, setNewDataPagamento] = useState("");

  // Payment confirmation modal states
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payingFaturaId, setPayingFaturaId] = useState<number | null>(null);
  const [paymentDateOption, setPaymentDateOption] = useState<"today" | "custom">("today");
  const [customPaymentDate, setCustomPaymentDate] = useState("");

  // Retention states
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showRetidoModal, setShowRetidoModal] = useState(false);
  const [retidoReason, setRetidoReason] = useState("");
  const [retidoId, setRetidoId] = useState<number | null>(null);
  const [isSavingRetido, setIsSavingRetido] = useState(false);
  const [retidoErrorMessage, setRetidoErrorMessage] = useState("");

  const handleConfirmRetido = async () => {
    if (!retidoReason.trim()) {
      setRetidoErrorMessage("Por favor, informe a infração do motorista / motivo da retenção.");
      return;
    }
    
    setIsSavingRetido(true);
    setRetidoErrorMessage("");

    try {
      const idsToMark = retidoId ? [retidoId] : selectedIds;
      if (idsToMark.length === 0) {
        setRetidoErrorMessage("Nenhuma fatura selecionada.");
        setIsSavingRetido(false);
        return;
      }

      for (const id of idsToMark) {
        const response = await fetch(`/api/viagens/${id}/retido`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ motivo: retidoReason }),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Erro ao marcar fatura como retida.");
        }
      }

      // Success
      fetchFaturas();
      
      // If we are currently viewing one of the marked ones, refresh its details in state
      if (selectedFatura && idsToMark.includes(selectedFatura.id)) {
        setSelectedFatura((prev) =>
          prev ? { ...prev, status: "RETIDO" } : null
        );
        // Refresh history
        fetch(`/api/viagens/${selectedFatura.id}/historico`)
          .then((resSub) => resSub.json())
          .then((hData) => setHistorico(hData))
          .catch(console.error);
      }

      setShowRetidoModal(false);
      setRetidoReason("");
      setRetidoId(null);
      setSelectedIds([]); // Clear selection checklist
    } catch (e: any) {
      console.error(e);
      setRetidoErrorMessage("Erro ao salvar retenção: " + e.message);
    } finally {
      setIsSavingRetido(false);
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
    setPayingFaturaId(id);
    setPaymentDateOption("today");
    setCustomPaymentDate(new Date().toISOString().split("T")[0]);
    setShowPaymentModal(true);
  };

  const executeMarcarPago = (id: number, dataPagamento: string) => {
    fetch(`/api/viagens/${id}/pago`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ data_pagamento: dataPagamento }),
    })
      .then((res) => {
        if (res.ok) {
          fetchFaturas();
          if (selectedFatura && selectedFatura.id === id) {
            setSelectedFatura((prev) =>
              prev ? { ...prev, status: "PAGO", data_pagamento: dataPagamento } : null,
            );
          }
          setShowPaymentModal(false);
          setPayingFaturaId(null);
        }
      })
      .catch(console.error);
  };

  const executeReabrirFatura = (id: number) => {
    if (!reopenPassword.trim()) {
      setReopenError("Por favor, digite sua senha.");
      return;
    }
    setReopenLoading(true);
    setReopenError("");

    fetch(`/api/viagens/${id}/reabrir`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: user?.username || "admin",
        password: reopenPassword,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && data.success) {
          fetchFaturas();
          setSelectedFatura((prev) =>
            prev ? { ...prev, status: "PENDENTE", data_pagamento: undefined } : null,
          );
          setReopenPassword("");
          setShowReopenModal(false);
          // Refresh history log too!
          fetch(`/api/viagens/${id}/historico`)
            .then((resSub) => resSub.json())
            .then((hData) => setHistorico(hData))
            .catch(console.error);
        } else {
          setReopenError(data.error || "Erro ao reabrir a fatura. Verifique a senha.");
        }
      })
      .catch((err) => {
        console.error(err);
        setReopenError("Erro de conexão com o servidor.");
      })
      .finally(() => {
        setReopenLoading(false);
      });
  };

  const handleSaveDataPagamento = (id: number) => {
    fetch(`/api/viagens/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...selectedFatura,
        data_pagamento: newDataPagamento,
        motivo_alteracao: "Alteração manual da data de pagamento"
      })
    })
    .then((res) => {
      if (res.ok) {
        fetchFaturas();
        setSelectedFatura((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            data_pagamento: newDataPagamento
          };
        });
        setIsConfiguringDataPagamento(false);
        // Refresh history log too!
        fetch(`/api/viagens/${id}/historico`)
          .then((res) => res.json())
          .then((data) => setHistorico(data))
          .catch(console.error);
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

  const handleSaveVencimento = (id: number) => {
    fetch(`/api/viagens/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...selectedFatura,
        vencimento: newVencimento,
        motivo_alteracao: "Alteração manual da data de vencimento"
      })
    })
    .then((res) => {
      if (res.ok) {
        fetchFaturas();
        setSelectedFatura((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            vencimento: newVencimento
          };
        });
        setIsConfiguringVencimento(false);
      }
    })
    .catch(console.error);
  };

  const isDateInPeriod = (targetDate: string) => {
    if (!targetDate) {
      return periodFilter === "Todo o Período";
    }

    const compDate = targetDate.includes("T") ? targetDate.split("T")[0] : targetDate;

    if (periodFilter === "Este Mês") {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, "0");
      return compDate.startsWith(`${year}-${month}`);
    }
    
    if (periodFilter === "Últimos 30 dias") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(today.getDate() - 30);
      thirtyDaysAgo.setHours(0, 0, 0, 0);

      const parts = compDate.split("-");
      if (parts.length === 3) {
        const vYear = parseInt(parts[0], 10);
        const vMonth = parseInt(parts[1], 10);
        const vDay = parseInt(parts[2], 10);
        const vDate = new Date(vYear, vMonth - 1, vDay);
        vDate.setHours(0, 0, 0, 0);
        return vDate >= thirtyDaysAgo && vDate <= today;
      }
      return false;
    }
    
    if (periodFilter === "Este Ano") {
      const today = new Date();
      return compDate.startsWith(`${today.getFullYear()}-`);
    }
    
    if (periodFilter === "Personalizado") {
      if (startDate && compDate < startDate) return false;
      if (endDate && compDate > endDate) return false;
      return true;
    }
    
    return true; // "Todo o Período"
  };

  const dateFilteredFaturas = (Array.isArray(faturas) ? faturas : []).filter((fatura) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || 
      (fatura.cliente_nome && fatura.cliente_nome.toLowerCase().includes(term)) ||
      (fatura.nota_fiscal && fatura.nota_fiscal.toLowerCase().includes(term)) ||
      (fatura.cte && String(fatura.cte).includes(term));

    const targetDate = dateType === "vencimento" ? fatura.vencimento : fatura.data_nf;
    if (!isDateInPeriod(targetDate || "")) return false;

    return matchesSearch;
  });

  const getBruto = (f: ViagemFatura) => f.frete !== undefined && f.frete !== null && f.frete > 0 ? f.frete : (f.total || 0);

  const totalValor = dateFilteredFaturas
    .filter((f) => f.status !== "RETIDO")
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalValorBruto = dateFilteredFaturas
    .filter((f) => f.status !== "RETIDO")
    .reduce((acc, f) => acc + getBruto(f), 0);
  
   const totalPago = dateFilteredFaturas
    .filter((f) => f.status === "PAGO")
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalPagoBruto = dateFilteredFaturas
    .filter((f) => f.status === "PAGO")
    .reduce((acc, f) => acc + getBruto(f), 0);

  const totalRetido = dateFilteredFaturas
    .filter((f) => f.status === "RETIDO")
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalRetidoBruto = dateFilteredFaturas
    .filter((f) => f.status === "RETIDO")
    .reduce((acc, f) => acc + getBruto(f), 0);
     
  const totalVencido = dateFilteredFaturas
    .filter((f) => f && f.status !== "PAGO" && f.status !== "RETIDO" && isVencido(f.vencimento))
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalVencidoBruto = dateFilteredFaturas
    .filter((f) => f && f.status !== "PAGO" && f.status !== "RETIDO" && isVencido(f.vencimento))
    .reduce((acc, f) => acc + getBruto(f), 0);
     
  const totalPendente = dateFilteredFaturas
    .filter((f) => f && f.status !== "PAGO" && f.status !== "RETIDO")
    .reduce((acc, f) => acc + (f.total || 0), 0);
  const totalPendenteBruto = dateFilteredFaturas
    .filter((f) => f && f.status !== "PAGO" && f.status !== "RETIDO")
    .reduce((acc, f) => acc + getBruto(f), 0);
   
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
     if (status === "RETIDO") {
       return {
         label: "Retido",
         color: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
         icon: AlertCircle,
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
         matchesStatus = fatura.status !== "PAGO" && fatura.status !== "RETIDO" && !isVencido(fatura.vencimento);
       } else if (statusFilter === "Vencido") {
         matchesStatus = fatura.status !== "PAGO" && fatura.status !== "RETIDO" && isVencido(fatura.vencimento);
       } else if (statusFilter === "Retido") {
         matchesStatus = fatura.status === "RETIDO";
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
        <div className="mt-4 sm:mt-0 w-full sm:w-auto flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => setShowPdfModal(true)}
            className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 w-full sm:w-auto transition-colors cursor-pointer"
          >
            <FileDown className="-ml-1 mr-2 h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            Exportar PDF
          </button>
          <Link target="_self"
            to="/viagens/nova"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 w-full sm:w-auto transition-colors"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
            Nova Fatura
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-visible min-w-0 transition-all">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6 text-indigo-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 whitespace-normal break-words leading-tight" title="Total Faturado">
              Total Faturado
            </p>
            <p className={`${getValueFontSizeClass(formatBRL(totalValor))} tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap mt-0.5`} title={formatBRL(totalValor)}>
              {formatBRL(totalValor)}
            </p>
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-[11px] font-semibold text-slate-500 block mt-1 whitespace-normal break-words leading-tight" title={formatBRL(totalValorBruto)}>
              Bruto (sem ICMS): {formatBRL(totalValorBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-visible min-w-0 transition-all">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center shrink-0">
              <CheckCircle className="h-6 w-6 text-emerald-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 whitespace-normal break-words leading-tight" title="Total Recebido">
              Total Recebido
            </p>
            <p className={`${getValueFontSizeClass(formatBRL(totalPago))} tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap mt-0.5`} title={formatBRL(totalPago)}>
              {formatBRL(totalPago)}
            </p>
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-[11px] font-semibold text-slate-500 block mt-1 whitespace-normal break-words leading-tight" title={formatBRL(totalPagoBruto)}>
              Bruto (sem ICMS): {formatBRL(totalPagoBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-visible min-w-0 transition-all">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center shrink-0">
              <AlertCircle className="h-6 w-6 text-orange-600" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 whitespace-normal break-words leading-tight" title="Total Pendente">
              Total Pendente
            </p>
            <p className={`${getValueFontSizeClass(formatBRL(totalPendente))} tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap mt-0.5`} title={formatBRL(totalPendente)}>
              {formatBRL(totalPendente)}
            </p>
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-[11px] font-semibold text-slate-500 block mt-1 whitespace-normal break-words leading-tight" title={formatBRL(totalPendenteBruto)}>
              Bruto (sem ICMS): {formatBRL(totalPendenteBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-visible min-w-0 transition-all">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center shrink-0">
              <AlertCircle className="h-6 w-6 text-red-500" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 whitespace-normal break-words leading-tight" title="Total Vencido">
              Total Vencido
            </p>
            <p className={`${getValueFontSizeClass(formatBRL(totalVencido))} tracking-tight text-red-600 dark:text-red-400 whitespace-nowrap mt-0.5`} title={formatBRL(totalVencido)}>
              {formatBRL(totalVencido)}
            </p>
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-[11px] font-semibold text-slate-500 block mt-1 whitespace-normal break-words leading-tight" title={formatBRL(totalVencidoBruto)}>
              Bruto (sem ICMS): {formatBRL(totalVencidoBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-visible min-w-0 transition-all">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-red-100/60 dark:bg-red-950/20 flex items-center justify-center shrink-0">
              <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 whitespace-normal break-words leading-tight" title="Total Retido">
              Total Retido
            </p>
            <p className={`${getValueFontSizeClass(formatBRL(totalRetido))} tracking-tight text-red-700 dark:text-red-400 whitespace-nowrap mt-0.5`} title={formatBRL(totalRetido)}>
              {formatBRL(totalRetido)}
            </p>
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-[11px] font-semibold text-slate-500 block mt-1 whitespace-normal break-words leading-tight" title={formatBRL(totalRetidoBruto)}>
              Bruto (sem ICMS): {formatBRL(totalRetidoBruto)}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 xl:p-4 2xl:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between overflow-visible min-w-0 transition-all">
          <div className="flex items-start justify-between mb-2">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center shrink-0">
              <TrendingUp className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 whitespace-normal break-words leading-tight" title="Valor Antecipado">
              VALOR ANTECIPADO
            </p>
            <p className={`${getValueFontSizeClass(formatBRL(totalAntecipado))} tracking-tight text-indigo-600 dark:text-indigo-400 whitespace-nowrap mt-0.5`} title={formatBRL(totalAntecipado)}>
              {formatBRL(totalAntecipado)}
            </p>
            <p className="text-[10px] xl:text-[9px] min-[1350px]:text-[10px] min-[1480px]:text-[11px] font-semibold text-slate-500 block mt-1 whitespace-normal break-words leading-tight" title={formatBRL(totalAntecipadoBruto)}>
              Bruto (sem ICMS): {formatBRL(totalAntecipadoBruto)}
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-auto">
            <div className="flex items-center space-x-2 w-full lg:w-[260px]">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">Período:</span>
              <select
                className="rounded-xl border-slate-200 dark:border-slate-700 text-sm font-bold focus:border-indigo-500 focus:ring-indigo-500 h-11 px-4 border text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 shadow-sm transition-colors w-full"
                value={periodFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setPeriodFilter(val);
                  if (val === "Personalizado") {
                    setShowFilters(true);
                  }
                }}
              >
                <option value="Este Mês">Este Mês</option>
                <option value="Últimos 30 dias">Últimos 30 dias</option>
                <option value="Este Ano">Este Ano</option>
                <option value="Todo o Período">Todo o Período</option>
                <option value="Personalizado">Personalizado</option>
              </select>
            </div>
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
              <option value="Retido">Retido</option>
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
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPeriodFilter("Personalizado");
                }}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Data Final</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPeriodFilter("Personalizado");
                }}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              />
            </div>
            {(startDate || endDate || periodFilter !== "Este Mês") && (
              <div className="md:col-span-3 flex justify-end">
                <button
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                    setPeriodFilter("Este Mês");
                  }}
                  className="text-xs font-bold text-rose-600 flex items-center hover:text-rose-700"
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Limpar filtros de período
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
                setRetidoId(null);
                setRetidoReason("");
                setRetidoErrorMessage("");
                setShowRetidoModal(true);
              }}
              className="inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-red-700/90 focus:outline-none transition-colors border-0 cursor-pointer"
            >
              <AlertCircle className="mr-2 h-4 w-4" />
              Marcar como Retido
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
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={`font-bold ${vencido && fatura.status !== "PAGO" ? "text-red-600" : "text-slate-900 dark:text-slate-100"}`}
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
                          {fatura.status === "PAGO" && fatura.data_pagamento && (
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                              Pago em: {(() => {
                                try {
                                  const d = new Date(fatura.data_pagamento + "T12:00:00");
                                  if (isNaN(d.getTime())) return "-";
                                  return format(d, "dd/MM/yyyy");
                                } catch (e) {
                                  return "-";
                                }
                              })()}
                            </div>
                          )}
                          {vencido && fatura.status !== "PAGO" && (
                            <div className="text-[11px] text-red-600 dark:text-red-400 font-bold mt-0.5">
                              Vencido
                            </div>
                          )}
                          {vencendo && !vencido && fatura.status !== "PAGO" && (
                            <div className="text-[11px] text-orange-600 dark:text-orange-400 font-bold mt-0.5">
                              Vence breve
                            </div>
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
                              Antecipada{fatura.data_antecipacao ? ` em ${(() => {
                                try {
                                  const d = new Date(fatura.data_antecipacao + "T12:00:00");
                                  if (isNaN(d.getTime())) return "";
                                  return format(d, "dd/MM/yyyy");
                                } catch (e) {
                                  return "";
                                }
                              })()}` : ""}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="relative whitespace-nowrap py-5 pl-3 pr-6 text-right text-sm font-bold space-x-3">
                        {fatura.status !== "PAGO" && fatura.status !== "RETIDO" && (
                          <button
                            onClick={() => handleMarcarPago(fatura.id)}
                            className="text-emerald-600 hover:text-emerald-950 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                          >
                            Pago
                          </button>
                        )}
                        <button
                          onClick={() => openDetalhes(fatura)}
                          className="text-indigo-600 hover:text-indigo-950 dark:hover:text-indigo-450 transition-colors cursor-pointer"
                        >
                          Detalhes
                        </button>
                        {fatura.status !== "PAGO" && fatura.status !== "RETIDO" && (
                          <button
                            onClick={() => {
                              setRetidoId(fatura.id);
                              setRetidoReason("");
                              setRetidoErrorMessage("");
                              setShowRetidoModal(true);
                            }}
                            className="text-rose-600 hover:text-rose-900 dark:text-rose-400 dark:hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            Retido
                          </button>
                        )}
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
                      {fatura.status === "PAGO" && fatura.data_pagamento && (
                        <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 tracking-wide mt-0.5">
                          {(() => {
                            try {
                              const d = new Date(fatura.data_pagamento + "T12:00:00");
                              if (isNaN(d.getTime())) return "";
                              return format(d, "dd/MM/yyyy");
                            } catch (e) {
                              return "";
                            }
                          })()}
                        </span>
                      )}
                      {fatura.antecipado === 1 && (
                        <span className="inline-flex items-center rounded bg-indigo-50 dark:bg-indigo-500/10 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-400 border border-indigo-200/40 dark:border-indigo-500/10 uppercase tracking-wide">
                          Antecipada{fatura.data_antecipacao ? ` em ${(() => {
                            try {
                              const d = new Date(fatura.data_antecipacao + "T12:00:00");
                              if (isNaN(d.getTime())) return "";
                              return format(d, "dd/MM/yyyy");
                            } catch (e) {
                              return "";
                            }
                          })()}` : ""}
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
                      <div className="flex flex-col gap-0.5 mt-0.5">
                        <span
                          className={`font-semibold text-sm ${vencido && fatura.status !== "PAGO" ? "text-red-600 dark:text-red-400" : "text-slate-800 dark:text-slate-200"}`}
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
                        {fatura.status === "PAGO" && fatura.data_pagamento && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold">
                            Pago em: {(() => {
                              try {
                                const d = new Date(fatura.data_pagamento + "T12:00:00");
                                if (isNaN(d.getTime())) return "-";
                                return format(d, "dd/MM/yyyy");
                              } catch (e) {
                                return "-";
                              }
                            })()}
                          </div>
                        )}
                        {vencido && fatura.status !== "PAGO" && (
                          <div className="text-[10px] text-red-600 dark:text-red-400 font-extrabold">
                            Vencido
                          </div>
                        )}
                        {vencendo && !vencido && fatura.status !== "PAGO" && (
                          <div className="text-[10px] text-orange-600 dark:text-orange-400 font-extrabold">
                            Breve
                          </div>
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
                    <div className="flex gap-1.5 font-bold">
                      {fatura.status !== "PAGO" && fatura.status !== "RETIDO" && (
                        <button
                          onClick={() => handleMarcarPago(fatura.id)}
                          className="inline-flex items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 px-3 py-2 text-xs font-black text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                        >
                          Pagar
                        </button>
                      )}
                      <button
                        onClick={() => openDetalhes(fatura)}
                        className="inline-flex items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 px-3 py-2 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                      >
                        Detalhes
                      </button>
                      {fatura.status !== "PAGO" && fatura.status !== "RETIDO" && (
                        <button
                          onClick={() => {
                            setRetidoId(fatura.id);
                            setRetidoReason("");
                            setRetidoErrorMessage("");
                            setShowRetidoModal(true);
                          }}
                          className="inline-flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/45 dark:hover:bg-red-950/90 p-2 text-xs font-bold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                          title="Marcar como Retido"
                        >
                          <AlertCircle className="h-4 w-4" />
                        </button>
                      )}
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
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                    <div className="flex items-center">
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
                    {selectedFatura.status !== "PAGO" && selectedFatura.status !== "RETIDO" && !isConfiguringVencimento && (
                      <button
                        onClick={() => {
                          setNewVencimento(selectedFatura.vencimento ? selectedFatura.vencimento.split("T")[0] : new Date().toISOString().split("T")[0]);
                          setIsConfiguringVencimento(true);
                        }}
                        className="text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer ml-2"
                      >
                        <Calendar className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {selectedFatura.status !== "PAGO" && selectedFatura.status !== "RETIDO" && isConfiguringVencimento && (
                    <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60">
                      <input
                        type="date"
                        value={newVencimento}
                        onChange={(e) => setNewVencimento(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs p-1.5 font-normal flex-1"
                      />
                      <button onClick={() => handleSaveVencimento(selectedFatura.id)} className="text-emerald-600 hover:text-emerald-800 cursor-pointer p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-850 shrink-0" title="Salvar"><CheckCircle className="h-4 w-4" /></button>
                      <button onClick={() => setIsConfiguringVencimento(false)} className="text-rose-600 hover:text-rose-800 cursor-pointer p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-850 shrink-0" title="Cancelar"><X className="h-4 w-4" /></button>
                    </div>
                  )}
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
                  className={`p-4 rounded-2xl border shadow-sm flex flex-col justify-center ${
                    selectedFatura.status === "PAGO"
                      ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                      : selectedFatura.status === "RETIDO"
                      ? "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-400"
                      : "bg-orange-50 dark:bg-orange-500/10 border-orange-200 dark:border-orange-500/20 text-orange-700 dark:text-orange-400"
                  }`}
                >
                  <div className="flex items-center mb-1">
                    <span className="text-xs font-bold uppercase tracking-wider opacity-70">
                      Status
                    </span>
                  </div>
                  <div className="font-bold flex items-center text-lg">
                    {selectedFatura.status === "PAGO" ? (
                      <CheckCircle className="h-5 w-5 mr-1.5" />
                    ) : selectedFatura.status === "RETIDO" ? (
                      <AlertCircle className="h-5 w-5 mr-1.5" />
                    ) : (
                      <Clock className="h-5 w-5 mr-1.5" />
                    )}
                    {selectedFatura.status || "PENDENTE"}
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
                        {selectedFatura.status !== "PAGO" && selectedFatura.status !== "RETIDO" && (
                          isConfiguringDataRecebimento ? (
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
                              className="text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                            >
                              <Calendar className="h-4 w-4" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto mt-4 sm:mt-0 font-bold">
                  {selectedFatura.status !== "PAGO" && selectedFatura.status !== "RETIDO" ? (
                    <>
                      <button
                        onClick={() => handleMarcarPago(selectedFatura.id)}
                        className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors w-full sm:w-auto cursor-pointer"
                      >
                        <CheckCircle className="mr-2 h-5 w-5" />
                        Marcar como Pago
                      </button>
                      <button
                        onClick={() => {
                          setRetidoId(selectedFatura.id);
                          setRetidoReason("");
                          setRetidoErrorMessage("");
                          setShowRetidoModal(true);
                        }}
                        className="inline-flex items-center justify-center rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700 focus:outline-none transition-colors w-full sm:w-auto border-0 cursor-pointer"
                      >
                        <AlertCircle className="mr-2 h-5 w-5" />
                        Retido (Infração)
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setShowReopenModal(true);
                        setReopenPassword("");
                        setReopenError("");
                      }}
                      className="inline-flex items-center justify-center rounded-xl bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-bold text-white shadow-sm focus:outline-none transition-colors w-full sm:w-auto border-0 cursor-pointer"
                    >
                      <History className="mr-2 h-5 w-5" />
                      Reabrir Fatura
                    </button>
                  )}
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
                      
                      {selectedFatura.status !== "PAGO" ? (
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
                      ) : (
                        <div className="inline-flex items-center rounded-full bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs font-extrabold text-amber-600 dark:text-amber-400 border border-slate-200 dark:border-slate-700">
                          <AlertCircle className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                          Modificações Bloqueadas (Pago)
                        </div>
                      )}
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
                            <span className="font-semibold text-slate-600 dark:text-slate-400">Proporção retida pelo banco</span>
                            <span className="font-extrabold text-rose-600 dark:text-rose-400">{formattedRatePercent.toString().replace(".", ",")}% sobre o bruto</span>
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

                          {selectedFatura.status === "PAGO" && (
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 dark:text-slate-400 font-semibold">Data do Pagamento</span>
                              {isConfiguringDataPagamento ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="date"
                                    value={newDataPagamento}
                                    onChange={(e) => setNewDataPagamento(e.target.value)}
                                    className="rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm p-1 text-slate-900 dark:text-slate-100"
                                  />
                                  <button onClick={() => handleSaveDataPagamento(selectedFatura.id)} className="text-emerald-600 font-black text-xs hover:text-emerald-800">Salvar</button>
                                  <button onClick={() => setIsConfiguringDataPagamento(false)} className="text-rose-600 font-black text-xs hover:text-rose-800">X</button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                    {selectedFatura.data_pagamento ? (() => {
                                      try {
                                        const d = new Date(selectedFatura.data_pagamento + "T12:00:00");
                                        if (isNaN(d.getTime())) return "-";
                                        return format(d, "dd/MM/yyyy");
                                      } catch (e) {
                                        return "-";
                                      }
                                    })() : "-"}
                                  </span>
                                  <button
                                    onClick={() => {
                                      setNewDataPagamento(selectedFatura.data_pagamento || new Date().toISOString().split("T")[0]);
                                      setIsConfiguringDataPagamento(true);
                                    }}
                                    className="text-emerald-600 hover:text-emerald-800 transition-colors"
                                  >
                                    <Calendar className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Dias para vencer</span>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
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

      {showPaymentModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                  <CheckCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Confirmar Pagamento
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Selecione a data de liquidação da fatura
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowPaymentModal(false);
                  setPayingFaturaId(null);
                }}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 dark:bg-slate-800 p-2 rounded-full transition-colors border-0 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                Deseja marcar esta fatura como paga? Escolha a data correspondente do pagamento.
              </p>

              <div className="space-y-3">
                <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/20 cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="paymentDateOption"
                    checked={paymentDateOption === "today"}
                    onChange={() => setPaymentDateOption("today")}
                    className="h-4 w-4 text-emerald-600 border-slate-300 focus:ring-emerald-500"
                  />
                  <div className="flex-1">
                    <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                      Pago hoje
                    </span>
                    <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {(() => {
                        try {
                          return format(new Date(), "dd/MM/yyyy");
                        } catch (e) {
                          return "";
                        }
                      })()}
                    </span>
                  </div>
                </label>

                <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/20 cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="paymentDateOption"
                    checked={paymentDateOption === "custom"}
                    onChange={() => setPaymentDateOption("custom")}
                    className="h-4 w-4 text-emerald-600 border-slate-300 focus:ring-emerald-500"
                  />
                  <div className="flex-1 space-y-2">
                    <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                      Outra data anterior
                    </span>
                    {paymentDateOption === "custom" && (
                      <div className="custom-date-picker-container relative mt-1">
                        <input
                          ref={dateInputRef}
                          type="date"
                          value={customPaymentDate}
                          onChange={(e) => setCustomPaymentDate(e.target.value)}
                          onClick={(e) => {
                            try {
                              e.currentTarget.showPicker();
                            } catch (err) {
                              // fallback
                            }
                          }}
                          className="custom-date-picker-input block w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-3 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer z-10"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center text-slate-400 dark:text-white pointer-events-none z-20">
                          <Calendar className="h-5 w-5" />
                        </div>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-700/50 flex space-x-3 justify-end">
              <button
                onClick={() => {
                  setShowPaymentModal(false);
                  setPayingFaturaId(null);
                }}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (payingFaturaId) {
                    const finalDate = paymentDateOption === "today" 
                      ? new Date().toISOString().split("T")[0] 
                      : customPaymentDate;
                    executeMarcarPago(payingFaturaId, finalDate);
                  }
                }}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm focus:outline-none transition-colors border-0 flex items-center cursor-pointer"
              >
                Confirmar Pagamento
              </button>
            </div>
          </div>
        </div>
      )}

      {showRetidoModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-850 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center text-red-600">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Definir como Retido
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {retidoId 
                      ? "Retendo pagamento de 1 fatura" 
                      : `Retendo pagamento de ${selectedIds.length} faturas`
                    }
                  </p>
                </div>
              </div>
              <button
                disabled={isSavingRetido}
                onClick={() => {
                  setShowRetidoModal(false);
                  setRetidoId(null);
                }}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 dark:bg-slate-800 p-2 rounded-full transition-colors disabled:opacity-50 border-0 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                Esta ação altera a situação da(s) fatura(s) para <strong>RETIDO</strong>. A empresa reterá o valor por conta de uma infração do motorista durante o transporte.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                  Infração / Motivo da Retenção <span className="text-red-500">*</span>
                </label>
                <textarea
                  disabled={isSavingRetido}
                  rows={3}
                  value={retidoReason}
                  onChange={(e) => {
                    setRetidoReason(e.target.value);
                    if (e.target.value.trim() && retidoErrorMessage) setRetidoErrorMessage("");
                  }}
                  placeholder="Ex: Motorista cometeu infração de excesso de velocidade / avaria na carga..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium p-3 bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-red-550 focus:border-red-550 transition-shadow disabled:opacity-50"
                  required
                />
              </div>

              {retidoErrorMessage && (
                <div className="p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 flex items-center animate-in fade-in duration-150">
                  <AlertCircle className="mr-2 h-4 w-4 shrink-0" />
                  {retidoErrorMessage}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-700/50 flex space-x-3 justify-end">
              <button
                disabled={isSavingRetido}
                onClick={() => {
                  setShowRetidoModal(false);
                  setRetidoId(null);
                }}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                disabled={isSavingRetido || !retidoReason.trim()}
                onClick={handleConfirmRetido}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm focus:outline-none transition-colors border-0 disabled:opacity-55 disabled:cursor-not-allowed flex items-center cursor-pointer font-bold"
              >
                {isSavingRetido ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Salvando...
                  </>
                ) : (
                  "Confirmar Retenção"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showReopenModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-850 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center text-amber-600">
                  <History className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Reabrir Nota Fiscal
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Confirmação de segurança necessária
                  </p>
                </div>
              </div>
              <button
                disabled={reopenLoading}
                onClick={() => setShowReopenModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 dark:bg-slate-800 p-2 rounded-full transition-colors disabled:opacity-50 border-0 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                Esta fatura está marcada como <strong>PAGO</strong> e está totalmente bloqueada para alterações. Para reabri-la para correções, confirme a sua senha.
              </p>

              <div className="bg-slate-50 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                  USUÁRIO ATIVO
                </span>
                <span className="text-sm font-bold text-slate-700 dark:text-slate-300 block">
                  {user?.nome || user?.username || "admin"} ({user?.username || "admin"})
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                  Senha do Usuário Logado <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  disabled={reopenLoading}
                  value={reopenPassword}
                  onChange={(e) => {
                    setReopenPassword(e.target.value);
                    if (reopenError) setReopenError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && reopenPassword.trim() && !reopenLoading) {
                      executeReabrirFatura(selectedFatura!.id);
                    }
                  }}
                  placeholder="Digite sua senha de acesso"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium p-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-shadow disabled:opacity-50"
                  required
                  autoFocus
                />
              </div>

              {reopenError && (
                <div className="p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 flex items-center animate-in fade-in duration-150">
                  <AlertCircle className="mr-2 h-4 w-4 shrink-0" />
                  {reopenError}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-700/50 flex space-x-3 justify-end">
              <button
                disabled={reopenLoading}
                onClick={() => setShowReopenModal(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                disabled={reopenLoading || !reopenPassword.trim()}
                onClick={() => executeReabrirFatura(selectedFatura!.id)}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-sm focus:outline-none transition-colors border-0 disabled:opacity-55 disabled:cursor-not-allowed flex items-center cursor-pointer"
              >
                {reopenLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Validando...
                  </>
                ) : (
                  "Confirmar Reabertura"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <FaturasPdfModal
        isOpen={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        faturas={faturas}
        initialFilters={{
          periodFilter,
          startDate,
          endDate,
          dateType,
        }}
      />
    </div>
  );
}
