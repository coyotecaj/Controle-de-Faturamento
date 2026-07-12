import { useState, useEffect } from "react";
import {
  Plus,
  Search,
  Filter,
  History,
  X,
  Trash2,
  FileCode2,
  AlertTriangle,
  ArrowRight,
  Printer,
} from "lucide-react";
import { Link } from "react-router-dom";
import { formatHistoryKey, formatHistoryValue, cn } from "../lib/utils";
import { XmlImportModal } from "../components/XmlImportModal";
import { ReportPdfModal } from "../components/ReportPdfModal";
import { DriverCtesModal } from "../components/DriverCtesModal";

interface Viagem {
  id: number;
  data_nf: string;
  nota_fiscal: string;
  cte: number;
  chave_cte?: string;
  parent_cte_id?: number | null;
  status: string;
  motorista_nome: string;
  cliente_nome: string;
  destino: string;
  frete: number;
  icms?: number;
  total: number;
  observacoes?: string;
  vencimento?: string;
}

export function Viagens() {
  const [viagens, setViagens] = useState<Viagem[]>([]);
  const [motoristas, setMotoristas] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [decendioFilter, setDecendioFilter] = useState("Todos os decêndios");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [motoristaFilter, setMotoristaFilter] = useState("");
  const [clienteFilter, setClienteFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [periodFilter, setPeriodFilter] = useState("Este Mês");
  const [showFilters, setShowFilters] = useState(false);
  const [tipoCteFilter, setTipoCteFilter] = useState<"Todos" | "Origens" | "Complementos">("Todos");
  const [selectedViagem, setSelectedViagem] = useState<Viagem | null>(null);
  const [historico, setHistorico] = useState<any[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [viagemToDelete, setViagemToDelete] = useState<Viagem | null>(null);
  const [deleteMotivo, setDeleteMotivo] = useState("");
  const [isXmlModalOpen, setIsXmlModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [selectedDriverForModal, setSelectedDriverForModal] = useState<string>("");
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);

  const loadHistorico = (viagem: Viagem) => {
    setSelectedViagem(viagem);
    fetch(`/api/viagens/${viagem.id}/historico`)
      .then((res) => res.json())
      .then((data) => setHistorico(data))
      .catch(console.error);
  };

  useEffect(() => {
    fetchViagens();
    fetch("/api/motoristas")
      .then((res) => res.json())
      .then((d) => setMotoristas(d))
      .catch(console.error);
    fetch("/api/clientes")
      .then((res) => res.json())
      .then((d) => setClientes(d))
      .catch(console.error);

    const fetchCounts = async () => {
      try {
        const [nfRes, cteRes, compRes] = await Promise.all([
          fetch("/api/viagens/duplicadas-nf/count"),
          fetch("/api/viagens/duplicadas-cte/count"),
          fetch("/api/viagens/diag-duplicate-complements/count")
        ]);
        const nfData = await nfRes.json();
        const cteData = await cteRes.json();
        const compData = await compRes.json();
        setDuplicateCount((nfData.count || 0) + (cteData.count || 0) + (compData.count || 0));
      } catch (e) {
        console.error(e);
      }
    };
    fetchCounts();

    const handleUpdate = () => {
      fetchCounts();
    };

    window.addEventListener("duplicates-updated", handleUpdate);
    return () => {
      window.removeEventListener("duplicates-updated", handleUpdate);
    };
  }, []);

  const fetchViagens = () => {
    fetch("/api/viagens")
      .then((res) => res.json())
      .then((d) => setViagens(d))
      .catch(console.error);
  };

  const handleDeleteClick = (viagem: Viagem) => {
    setViagemToDelete(viagem);
    setDeleteMotivo("");
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!viagemToDelete || !deleteMotivo) return;

    try {
      const res = await fetch(`/api/viagens/${viagemToDelete.id}/excluir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: deleteMotivo }),
      });

      if (res.ok) {
        setIsDeleteModalOpen(false);
        setViagemToDelete(null);
        setDeleteMotivo("");
        fetchViagens();
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Erro ao excluir viagem");
      }
    } catch (error) {
      console.error(error);
      alert("Erro ao excluir viagem");
    }
  };

  // Derived data for conditional filters
  const isDateInPeriod = (dataNfStr: string) => {
    if (!dataNfStr) return false;
    
    // Period and Date range filter
    if (periodFilter === "Este Mês") {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, "0");
      return dataNfStr.startsWith(`${year}-${month}`);
    }
    
    if (periodFilter === "Últimos 30 dias") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(today.getDate() - 30);
      thirtyDaysAgo.setHours(0, 0, 0, 0);

      const parts = dataNfStr.split("-");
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
      return dataNfStr.startsWith(`${today.getFullYear()}-`);
    }
    
    if (periodFilter === "Personalizado") {
      if (startDate && dataNfStr < startDate) return false;
      if (endDate && dataNfStr > endDate) return false;
      return true;
    }
    
    return true; // "Todo o Período"
  };

  const getFilteredOptions = () => {
    // Motoristas options should be filtered by selected client and dates
    const availableMotoristas = Array.from(new Set(
      viagens
        .filter(v => 
          (!clienteFilter || v.cliente_nome === clienteFilter) && 
          isDateInPeriod(v.data_nf)
        )
        .map(v => v.motorista_nome)
    )).filter(Boolean).sort();

    // Clientes options should be filtered by selected motorista and dates
    const availableClientes = Array.from(new Set(
      viagens
        .filter(v => 
          (!motoristaFilter || v.motorista_nome === motoristaFilter) && 
          isDateInPeriod(v.data_nf)
        )
        .map(v => v.cliente_nome)
    )).filter(Boolean).sort();

    return { availableMotoristas, availableClientes };
  };

  const { availableMotoristas, availableClientes } = getFilteredOptions();

  // Precalculate matched IDs for family relationships when searching
  const matchedIdsSet = new Set<number>();
  if (searchTerm) {
    const term = searchTerm.toLowerCase().trim();
    const directMatches = viagens.filter((v) => {
      return (
        v.nota_fiscal?.toLowerCase().includes(term) ||
        String(v.cte).toLowerCase().includes(term) ||
        v.chave_cte?.toLowerCase().includes(term) ||
        v.motorista_nome?.toLowerCase().includes(term) ||
        v.cliente_nome?.toLowerCase().includes(term) ||
        v.destino?.toLowerCase().includes(term)
      );
    });

    directMatches.forEach((dm) => {
      matchedIdsSet.add(dm.id);
      if (dm.parent_cte_id) {
        matchedIdsSet.add(dm.parent_cte_id);
      }
      viagens.forEach((v) => {
        if (v.parent_cte_id === dm.id) {
          matchedIdsSet.add(v.id);
        }
        if (dm.parent_cte_id && v.parent_cte_id === dm.parent_cte_id) {
          matchedIdsSet.add(v.id);
        }
        if (dm.nota_fiscal && v.nota_fiscal && v.nota_fiscal.toLowerCase().trim() === dm.nota_fiscal.toLowerCase().trim()) {
          matchedIdsSet.add(v.id);
        }
        if (dm.cte && v.cte === dm.cte) {
          matchedIdsSet.add(v.id);
        }
        if (dm.chave_cte && v.chave_cte && v.chave_cte.toLowerCase().trim() === dm.chave_cte.toLowerCase().trim()) {
          matchedIdsSet.add(v.id);
        }
      });
    });
  }

  const baseFilteredViagens = viagens.filter((viagem) => {
    // Search filter with link awareness
    if (searchTerm && !matchedIdsSet.has(viagem.id)) {
      return false;
    }

    // Decendio filter
    if (decendioFilter !== "Todos os decêndios") {
      if (!viagem.data_nf) return false;
      const day = parseInt(viagem.data_nf.split("-")[2], 10);
      if (decendioFilter === "1º Decêndio" && (day < 1 || day > 10)) return false;
      if (decendioFilter === "2º Decêndio" && (day < 11 || day > 20)) return false;
      if (decendioFilter === "3º Decêndio" && (day < 21 || day > 31)) return false;
    }

    // Motorista filter
    if (motoristaFilter && viagem.motorista_nome !== motoristaFilter) return false;

    // Cliente filter
    if (clienteFilter && viagem.cliente_nome !== clienteFilter) return false;

    // Period and Date range filter
    if (!isDateInPeriod(viagem.data_nf)) return false;

    // Status filter
    if (statusFilter !== "Todos") {
      const todayStr = new Date().toISOString().split("T")[0];
      const isPaid = viagem.status === "PAGO";
      const isExpired = !isPaid && viagem.vencimento && viagem.vencimento < todayStr;
      
      if (statusFilter === "Recebido" && !isPaid) return false;
      if (statusFilter === "Pendente" && (isPaid || isExpired)) return false;
      if (statusFilter === "Vencido" && !isExpired) return false;
    }

    return true;
  });

  // Calculate statistics reactive to active filters (clients, drivers, search, dates, status)
  const totalGeral = baseFilteredViagens.reduce((sum, v) => sum + (v.total || 0), 0);
  const countGeral = baseFilteredViagens.length;

  // Complements in current period
  const complementsInPeriod = baseFilteredViagens.filter(
    (v) => v.parent_cte_id !== null && v.parent_cte_id !== undefined
  );
  const parentIdsOfComplementsInPeriod = complementsInPeriod.map(v => v.parent_cte_id).filter(Boolean) as number[];

  // Parent voyages in current period (whose own date is in the period)
  const parentsInPeriodOwnDate = baseFilteredViagens.filter((v) =>
    viagens.some((child) => child.parent_cte_id === v.id)
  );

  // Unique list of all parent (origens) voyages linked to this period
  const allOrigensInPeriodMap = new Map<number, Viagem>();
  
  // Add parents by own date first
  parentsInPeriodOwnDate.forEach(p => allOrigensInPeriodMap.set(p.id, p));
  
  // Add parents of complements in period
  viagens.forEach(v => {
    if (parentIdsOfComplementsInPeriod.includes(v.id)) {
      allOrigensInPeriodMap.set(v.id, v);
    }
  });

  const allOrigensInPeriod = Array.from(allOrigensInPeriodMap.values());

  const totalOrigens = allOrigensInPeriod.reduce((sum, v) => sum + (v.total || 0), 0);
  
  // Calculate count based on unique IDs (including missing parent references) to ensure consistency with complementary count
  const allUniqueOriginIds = new Set([
    ...parentsInPeriodOwnDate.map(p => p.id),
    ...parentIdsOfComplementsInPeriod
  ]);
  const countOrigens = allUniqueOriginIds.size;

  const totalComplementos = complementsInPeriod.reduce((sum, v) => sum + (v.total || 0), 0);
  const countComplementos = complementsInPeriod.length;

  // Apply final type of CT-e filter
  let filteredViagens = [...baseFilteredViagens];
  if (tipoCteFilter === "Origens") {
    filteredViagens = allOrigensInPeriod;
  } else if (tipoCteFilter === "Complementos") {
    filteredViagens = complementsInPeriod;
  }

  return (
    <div className="space-y-6">
      <div className="sm:flex sm:items-center sm:justify-between py-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Viagens (CT-e)
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
            Gerencie e acompanhe todos os fretes e conhecimentos de transporte
            eletrônico.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex flex-wrap sm:flex-nowrap gap-2 w-full sm:w-auto">
          <Link target="_self"
            to="/viagens/exclusoes"
            className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 w-full sm:w-auto transition-colors"
          >
            <Trash2
              className="-ml-1 mr-2 h-4 w-4 text-red-500"
              aria-hidden="true"
            />
            Exclusões
          </Link>
          <button
            onClick={() => setIsReportModalOpen(true)}
            className="inline-flex items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/50 px-5 py-2.5 text-sm font-bold text-blue-700 dark:text-blue-400 shadow-sm hover:bg-blue-100 dark:hover:bg-blue-900/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 w-full sm:w-auto transition-colors cursor-pointer"
          >
            <Printer className="-ml-1 mr-2 h-5 w-5 text-blue-650 dark:text-blue-400" aria-hidden="true" />
            Exportar PDF
          </button>
          <button
            onClick={() => setIsXmlModalOpen(true)}
            className="inline-flex items-center justify-center rounded-xl bg-orange-100 px-5 py-2.5 text-sm font-bold text-orange-700 shadow-sm hover:bg-orange-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 w-full sm:w-auto transition-colors"
          >
            <FileCode2 className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
            Importar XML
          </button>
          <Link target="_self"
            to="/viagens/nova"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 w-full sm:w-auto transition-colors"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
            Nova Viagem
          </Link>
        </div>
      </div>

      {duplicateCount > 0 && (
        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800 rounded-2xl p-4 flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-orange-100 dark:bg-orange-800 flex items-center justify-center mr-4 rounded-full">
              <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <h4 className="font-bold text-orange-900 dark:text-orange-300 text-sm">
                Viagens Duplicadas
              </h4>
              <p className="text-orange-700 dark:text-orange-400 text-xs mt-0.5">
                Existem {duplicateCount} grupos de notas fiscais ou CT-es com o mesmo número
                importados no sistema.
              </p>
            </div>
          </div>
          <Link
            target="_self"
            to="/viagens/duplicadas"
            className="flex items-center text-sm font-bold text-orange-700 dark:text-orange-300 hover:text-orange-900 dark:hover:text-orange-200 transition-colors"
          >
            Verificar agora
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Link>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 p-4 sm:p-8 shadow-sm rounded-3xl border border-slate-200 dark:border-slate-700">
        {/* Banner de Métricas e Filtro Rápido */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {/* Card Todos */}
          <button
            onClick={() => setTipoCteFilter("Todos")}
            type="button"
            className={cn(
              "p-5 rounded-2xl border text-left transition-all relative overflow-hidden flex flex-col justify-between h-28 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer",
              tipoCteFilter === "Todos"
                ? "bg-slate-900 border-slate-900 dark:bg-indigo-600 dark:border-indigo-500 shadow-md text-white font-extrabold"
                : "bg-slate-50 hover:bg-slate-100/80 dark:bg-slate-800/60 dark:hover:bg-slate-800 dark:border-slate-700 text-slate-800 dark:text-slate-100 border-slate-200"
            )}
          >
            <div className="flex justify-between items-start w-full">
              <span className={cn(
                "text-xs font-black uppercase tracking-wider",
                tipoCteFilter === "Todos" ? "text-indigo-100" : "text-slate-550 dark:text-slate-405 text-slate-500 dark:text-slate-400"
              )}>Todos os Fretes</span>
              {tipoCteFilter === "Todos" && (
                <span className="text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-white/20 text-white">Ativo</span>
              )}
            </div>
            <div>
              <div className={cn(
                "text-2xl font-black tracking-tight leading-none",
                tipoCteFilter === "Todos" ? "text-white" : "text-slate-900 dark:text-white"
              )}>
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(totalGeral)}
              </div>
              <div className={cn(
                "text-xs mt-1.5 font-bold",
                tipoCteFilter === "Todos" ? "text-indigo-150/90 text-white/90" : "text-slate-500 dark:text-slate-400"
              )}>
                {countGeral} registro(s) no total
              </div>
            </div>
          </button>

          {/* Card Origens */}
          <button
            onClick={() => setTipoCteFilter(tipoCteFilter === "Origens" ? "Todos" : "Origens")}
            type="button"
            className={cn(
              "p-5 rounded-2xl border text-left transition-all relative overflow-hidden flex flex-col justify-between h-28 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer",
              tipoCteFilter === "Origens"
                ? "bg-sky-600 border-sky-600 dark:bg-sky-600 dark:border-sky-500 shadow-md text-white font-extrabold"
                : "bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/60 text-slate-800 dark:text-slate-100 border-sky-200 dark:border-sky-900/50"
            )}
          >
            <div className="flex justify-between items-start w-full">
              <div className="flex items-center gap-2">
                <span className={cn(
                  "w-2 h-2 rounded-full",
                  tipoCteFilter === "Origens" ? "bg-white animate-pulse" : "bg-sky-500"
                )}></span>
                <span className={cn(
                  "text-xs font-black uppercase tracking-wider",
                  tipoCteFilter === "Origens" ? "text-sky-100" : "text-sky-700 dark:text-sky-305 text-sky-700 dark:text-sky-300"
                )}>Origens com compl.</span>
              </div>
              {tipoCteFilter === "Origens" && (
                <span className="text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-white/20 text-white">Filtrando</span>
              )}
            </div>
            <div>
              <div className={cn(
                "text-2xl font-black tracking-tight leading-none",
                tipoCteFilter === "Origens" ? "text-white" : "text-sky-600 dark:text-sky-300"
              )}>
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(totalOrigens)}
              </div>
              <div className={cn(
                "text-xs mt-1.5 font-bold",
                tipoCteFilter === "Origens" ? "text-sky-100" : "text-sky-600 dark:text-sky-400"
              )}>
                {countOrigens} CT-e(s) de origem
              </div>
            </div>
          </button>

          {/* Card Complementos */}
          <button
            onClick={() => setTipoCteFilter(tipoCteFilter === "Complementos" ? "Todos" : "Complementos")}
            type="button"
            className={cn(
              "p-5 rounded-2xl border text-left transition-all relative overflow-hidden flex flex-col justify-between h-28 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer",
              tipoCteFilter === "Complementos"
                ? "bg-emerald-600 border-emerald-600 dark:bg-emerald-600 dark:border-emerald-500 shadow-md text-white font-extrabold"
                : "bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 text-slate-800 dark:text-slate-100 border-emerald-200 dark:border-emerald-900/50"
            )}
          >
            <div className="flex justify-between items-start w-full">
              <div className="flex items-center gap-2">
                <span className={cn(
                  "w-2 h-2 rounded-full",
                  tipoCteFilter === "Complementos" ? "bg-white animate-pulse" : "bg-emerald-500"
                )}></span>
                <span className={cn(
                  "text-xs font-black uppercase tracking-wider",
                  tipoCteFilter === "Complementos" ? "text-emerald-100" : "text-emerald-700 dark:text-emerald-300"
                )}>Complementares</span>
              </div>
              {tipoCteFilter === "Complementos" && (
                <span className="text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-white/20 text-white">Filtrando</span>
              )}
            </div>
            <div>
              <div className={cn(
                "text-2xl font-black tracking-tight leading-none",
                tipoCteFilter === "Complementos" ? "text-white" : "text-emerald-600 dark:text-emerald-300"
              )}>
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(totalComplementos)}
              </div>
              <div className={cn(
                "text-xs mt-1.5 font-bold",
                tipoCteFilter === "Complementos" ? "text-emerald-100" : "text-emerald-600 dark:text-emerald-400"
              )}>
                {countComplementos} complemento(s) vinculados
              </div>
            </div>
          </button>
        </div>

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
              placeholder="Buscar por NF, CT-e, Motorista..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 w-full lg:w-auto">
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
            <select
              className="rounded-xl border-slate-200 dark:border-slate-700 text-sm font-bold focus:border-indigo-500 focus:ring-indigo-500 h-11 px-4 border text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 shadow-sm transition-colors w-full"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="Todos">Todos os status</option>
              <option value="Recebido">Recebido</option>
              <option value="Pendente">Pendente</option>
              <option value="Vencido">Vencido</option>
            </select>
            <select
              className="rounded-xl border-slate-200 dark:border-slate-700 text-sm font-bold focus:border-indigo-500 focus:ring-indigo-500 h-11 px-4 border text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 shadow-sm transition-colors w-full"
              value={decendioFilter}
              onChange={(e) => setDecendioFilter(e.target.value)}
            >
              <option>Todos os decêndios</option>
              <option>1º Decêndio</option>
              <option>2º Decêndio</option>
              <option>3º Decêndio</option>
            </select>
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
        </div>

        {showFilters && (
          <div className="mb-8 p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 animate-in slide-in-from-top-2 duration-200">
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              >
                <option value="Todos">Todos os status</option>
                <option value="Recebido">Recebido</option>
                <option value="Pendente">Pendente</option>
                <option value="Vencido">Vencido</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Motorista</label>
              <select
                value={motoristaFilter}
                onChange={(e) => setMotoristaFilter(e.target.value)}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              >
                <option value="">Todos os motoristas</option>
                {availableMotoristas.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Cliente</label>
              <select
                value={clienteFilter}
                onChange={(e) => setClienteFilter(e.target.value)}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              >
                <option value="">Todos os clientes</option>
                {availableClientes.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Tipo de CT-e</label>
              <select
                value={tipoCteFilter}
                onChange={(e) => setTipoCteFilter(e.target.value as any)}
                className="w-full rounded-xl border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900"
              >
                <option value="Todos">Todos os CT-es</option>
                <option value="Origens">Origens (com compl.)</option>
                <option value="Complementos">Complementares</option>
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
            {(motoristaFilter || clienteFilter || startDate || endDate || statusFilter !== "Todos" || tipoCteFilter !== "Todos" || periodFilter !== "Este Mês") && (
              <div className="lg:col-span-6 flex justify-end mt-2">
                <button
                  onClick={() => {
                    setMotoristaFilter("");
                    setClienteFilter("");
                    setStartDate("");
                    setEndDate("");
                    setStatusFilter("Todos");
                    setTipoCteFilter("Todos");
                    setPeriodFilter("Este Mês");
                  }}
                  className="text-xs font-bold text-rose-600 flex items-center hover:text-rose-700"
                >
                  <X className="w-3 h-3 mr-1" />
                  Limpar Todos os Filtros
                </button>
              </div>
            )}
          </div>
        )}

        {/* Desktop View Table */}
        <div className="hidden lg:block max-h-[600px] overflow-y-auto overflow-x-auto ring-1 ring-slate-100 dark:ring-slate-700/50 rounded-2xl bg-white dark:bg-slate-900 scrollbar-thin">
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0 z-10 bg-opacity-95 dark:bg-opacity-95 backdrop-blur-sm">
              <tr>
                <th
                  scope="col"
                  className="py-4 pl-6 pr-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Data NF / CT-e
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Motorista
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Cliente / Destino
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Valores
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Status
                </th>
                <th scope="col" className="relative py-4 pl-3 pr-6">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white dark:bg-slate-900">
              {filteredViagens.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-sm font-medium text-slate-500 dark:text-slate-400"
                  >
                    Nenhuma viagem encontrada.
                  </td>
                </tr>
              ) : (
                filteredViagens.map((viagem) => (
                  <tr
                    key={viagem.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <td className="whitespace-nowrap py-5 pl-6 pr-3 text-sm">
                      <div className="font-bold text-slate-900 dark:text-slate-100 mb-0.5">
                        {viagem.data_nf
                          ? viagem.data_nf.split("-").reverse().join("/")
                          : "-"}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-xs">
                        CT-e: {viagem.cte || "-"} | NF: {viagem.nota_fiscal}
                      </div>
                      {viagem.parent_cte_id && (() => {
                        const original = viagens.find(v => v.id === viagem.parent_cte_id);
                        return (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-sky-650 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400 px-1.5 py-0.5 rounded-lg border border-sky-100 dark:border-sky-900/50">
                            <span>🔗 Origem: CT-e {original ? original.cte : "original"}</span>
                          </div>
                        );
                      })()}
                      {(() => {
                        const comps = viagens.filter(v => v.parent_cte_id === viagem.id);
                        if (comps.length > 0) {
                          return (
                            <div className="mt-1 flex flex-col gap-1">
                              {comps.map(comp => (
                                <div key={comp.id} className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400 px-1.5 py-0.5 rounded-lg border border-emerald-100 dark:border-emerald-900/50 w-fit">
                                  <span>✨ Complemento: CT-e {comp.cte}</span>
                                </div>
                              ))}
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDriverForModal(viagem.motorista_nome);
                          setIsDriverModalOpen(true);
                        }}
                        className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 underline underline-offset-4 cursor-pointer text-left bg-transparent border-0 p-0 font-bold"
                        title={`Ver CT-es de ${viagem.motorista_nome}`}
                      >
                        {viagem.motorista_nome}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm">
                      <div className="text-slate-900 dark:text-slate-100 font-bold mb-0.5">
                        {viagem.cliente_nome}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-xs">
                        {viagem.destino}
                      </div>
                      {viagem.observacoes && (
                        <div
                          className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-400 bg-amber-500/5 dark:bg-amber-950/20 px-2 py-1 rounded-lg border border-amber-500/10 dark:border-amber-900/30 max-w-xs whitespace-normal"
                          title={viagem.observacoes}
                        >
                          <span className="bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-mono text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded leading-none shrink-0 mt-[1px]">
                            OBS
                          </span>
                          <span className="line-clamp-2 leading-relaxed">
                            {viagem.observacoes}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm">
                      <div className="font-bold text-slate-900 dark:text-slate-100 mb-0.5">
                        Total:{" "}
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(viagem.total || 0)}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-xs">
                        Frete:{" "}
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(viagem.frete || 0)}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-xs mt-0.5">
                        ICMS:{" "}
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(viagem.icms || 0)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm">
                      <span className="inline-flex items-center rounded-lg bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700 tracking-wide uppercase">
                        {viagem.status}
                      </span>
                    </td>
                    <td className="relative whitespace-nowrap py-5 pl-3 pr-6 text-right text-sm font-bold flex flex-col items-end space-y-2">
                      <Link target="_self"
                        to={`/viagens/editar/${viagem.id}`}
                        className="text-indigo-600 hover:text-indigo-900 transition-colors"
                      >
                        Editar
                      </Link>
                      <div className="flex gap-3">
                        <button
                          onClick={() => loadHistorico(viagem)}
                          className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:text-slate-200 transition-colors flex items-center justify-end text-xs"
                        >
                          <History className="h-3 w-3 mr-1" />
                          Timeline
                        </button>
                        <button
                          onClick={() => handleDeleteClick(viagem)}
                          className="text-red-500 hover:text-red-700 transition-colors flex items-center justify-end text-xs"
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View Card List */}
        <div className="block lg:hidden space-y-4">
          {filteredViagens.length === 0 ? (
            <div className="text-center text-slate-500 dark:text-slate-400 py-12 text-sm font-medium">
              Nenhuma viagem encontrada.
            </div>
          ) : (
            filteredViagens.map((viagem) => {
              const dataFormatada = viagem.data_nf
                ? viagem.data_nf.split("-").reverse().join("/")
                : "-";
              return (
                <div
                  key={viagem.id}
                  className="p-5 bg-slate-50/50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col gap-3 shadow-sm hover:border-indigo-200 dark:hover:border-indigo-900 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-405 text-slate-400 uppercase tracking-wide">
                        {dataFormatada}
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
                        CT-e: {viagem.cte || "-"}
                        {viagem.nota_fiscal && <span className="text-slate-400 font-medium ml-1">| NF: {viagem.nota_fiscal}</span>}
                      </div>
                      {viagem.parent_cte_id && (() => {
                        const original = viagens.find(v => v.id === viagem.parent_cte_id);
                        return (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-sky-650 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400 px-1.5 py-0.5 rounded-lg border border-sky-100 dark:border-sky-900/50 w-fit">
                            <span>🔗 Origem: CT-e {original ? original.cte : "original"}</span>
                          </div>
                        );
                      })()}
                      {(() => {
                        const comps = viagens.filter(v => v.parent_cte_id === viagem.id);
                        if (comps.length > 0) {
                          return (
                            <div className="mt-1 flex flex-col gap-1">
                              {comps.map(comp => (
                                <div key={comp.id} className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400 px-1.5 py-0.5 rounded-lg border border-emerald-100 dark:border-emerald-900/50 w-fit">
                                  <span>✨ Complemento: CT-e {comp.cte}</span>
                                </div>
                              ))}
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    <span className="inline-flex items-center rounded-lg bg-orange-150 bg-orange-100 dark:bg-orange-950 px-2.5 py-1 text-[10px] font-black text-orange-700 dark:text-orange-400 uppercase tracking-wide">
                      {viagem.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Motorista</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDriverForModal(viagem.motorista_nome);
                          setIsDriverModalOpen(true);
                        }}
                        className="font-extrabold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 underline underline-offset-4 cursor-pointer text-left bg-transparent border-0 p-0 text-sm"
                        title={`Ver CT-es de ${viagem.motorista_nome}`}
                      >
                        {viagem.motorista_nome}
                      </button>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Cliente / Destino</span>
                      <span className="font-extrabold text-slate-800 dark:text-slate-200">{viagem.cliente_nome}</span>
                      <span className="text-slate-500 dark:text-slate-400 font-medium ml-1">({viagem.destino})</span>
                    </div>
                  </div>

                  {viagem.observacoes && (
                    <div className="text-[11px] text-amber-800 dark:text-amber-400 bg-amber-500/5 dark:bg-amber-950/20 px-2.5 py-1.5 rounded-xl border border-amber-500/10 dark:border-amber-900/30 max-w-full flex items-start gap-1.5">
                      <span className="bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-mono text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded leading-none shrink-0 mt-[1px]">
                        OBS
                      </span>
                      <span className="leading-relaxed">
                        {viagem.observacoes}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Total: <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(viagem.total || 0)}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <Link target="_self"
                        to={`/viagens/editar/${viagem.id}`}
                        className="inline-flex items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 px-3.5 py-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 transition-colors"
                      >
                        Editar
                      </Link>
                      <button
                        onClick={() => loadHistorico(viagem)}
                        className="inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors"
                        title="Ver Historico"
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(viagem)}
                        className="inline-flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/80 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {selectedViagem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center">
                <History className="h-5 w-5 mr-2 text-indigo-600" />
                Timeline do CT-e
              </h3>
              <button
                onClick={() => setSelectedViagem(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 px-6 py-4 border-b border-slate-100 dark:border-slate-700/50">
              <div className="font-medium text-sm text-slate-700 dark:text-slate-300">
                <span className="font-bold">CT-e:</span>{" "}
                {selectedViagem.cte || "-"} &nbsp;|&nbsp;
                <span className="font-bold"> NF:</span>{" "}
                {selectedViagem.nota_fiscal}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Cliente: {selectedViagem.cliente_nome}
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {historico.length === 0 ? (
                <p className="text-center text-slate-500 dark:text-slate-400 py-8">
                  Nenhuma alteração registrada para esta viagem.
                </p>
              ) : (
                <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                  {historico.map((item) => (
                    <div
                      key={item.id}
                      className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                    >
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-2 border-white bg-indigo-100 text-indigo-600 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm relative z-10">
                        <History className="h-4 w-4" />
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-2xl border border-slate-100 dark:border-slate-700/50 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between space-x-2 mb-1">
                          <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            Atualização
                          </div>
                          <time className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {new Date(item.data_alteracao).toLocaleString(
                              "pt-BR",
                            )}
                          </time>
                        </div>
                        <div className="text-slate-700 dark:text-slate-300 text-sm mt-2">
                          <span className="font-semibold block mb-1">
                            Motivo:
                          </span>
                          <p className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-700/50">
                            {item.motivo}
                          </p>
                        </div>

                        {item.detalhes && (
                          <div className="mt-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                            <span className="font-bold block mb-2">
                              Alterações:
                            </span>
                            {(() => {
                              try {
                                const detalhes = JSON.parse(item.detalhes);
                                const { antes, depois } = detalhes;
                                const mudancas = Object.keys(depois).filter(
                                  (key) =>
                                    String(antes[key]) !==
                                      String(depois[key]) &&
                                    key !== "motivo_alteracao" &&
                                    key !== "updated_at",
                                );

                                if (mudancas.length === 0)
                                  return (
                                    <span className="text-slate-400">
                                      Nenhuma alteração mapeada.
                                    </span>
                                  );

                                return (
                                  <ul className="space-y-2">
                                    {mudancas.map((key) => (
                                      <li
                                        key={key}
                                        className="flex flex-col border-b border-slate-100 dark:border-slate-700/50 pb-1 last:border-0 last:pb-0"
                                      >
                                        <span className="font-medium text-slate-700 dark:text-slate-300">
                                          {formatHistoryKey(key)}:
                                        </span>
                                        <div className="flex items-center space-x-2 mt-1">
                                          <span
                                            className="line-through text-red-500 bg-red-50 px-1 rounded truncate max-w-[150px]"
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
                                          <span className="text-slate-400">
                                            →
                                          </span>
                                          <span
                                            className="text-emerald-600 bg-emerald-50 px-1 rounded truncate max-w-[150px]"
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
                                      </li>
                                    ))}
                                  </ul>
                                );
                              } catch (e) {
                                return <span>Erro ao ler detalhes</span>;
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
      )}

      {isDeleteModalOpen && viagemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-red-50/50">
              <h3 className="text-lg font-bold text-red-900 flex items-center">
                <Trash2 className="h-5 w-5 mr-2 text-red-600" />
                Excluir Viagem
              </h3>
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 px-6 py-4 border-b border-slate-100 dark:border-slate-700/50">
              <div className="font-medium text-sm text-slate-700 dark:text-slate-300">
                <span className="font-bold">CT-e:</span>{" "}
                {viagemToDelete.cte || "-"} &nbsp;|&nbsp;
                <span className="font-bold"> NF:</span>{" "}
                {viagemToDelete.nota_fiscal}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Cliente: {viagemToDelete.cliente_nome}
              </div>
            </div>

            <div className="p-6">
              <p className="text-sm text-slate-700 dark:text-slate-300 mb-4 font-medium leading-relaxed">
                Tem certeza que deseja excluir esta viagem? <br />
                <span className="font-bold text-red-600 border-b border-red-200 pb-0.5 inline-block mt-1">
                  Esta ação é irreversível e o registro será movido para o
                  histórico de exclusões.
                </span>
              </p>

              <div>
                <label
                  htmlFor="motivo"
                  className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-2"
                >
                  Motivo da exclusão <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="motivo"
                  rows={3}
                  value={deleteMotivo}
                  onChange={(e) => setDeleteMotivo(e.target.value)}
                  className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:focus:bg-slate-800 transition-colors focus:border-red-500 focus:ring-red-500 sm:text-sm border p-3 text-slate-900 dark:text-slate-100 focus:text-slate-950 dark:focus:text-white placeholder-slate-400"
                  placeholder="Justifique o motivo de estar excluindo esta viagem..."
                  required
                />
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-700/50 flex justify-end gap-3 bg-slate-50 dark:bg-slate-800/50 mt-auto">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="rounded-xl px-4 py-2 font-bold text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                disabled={!deleteMotivo}
                className="rounded-xl px-4 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Excluir Viagem
              </button>
            </div>
          </div>
        </div>
      )}

      <XmlImportModal
        isOpen={isXmlModalOpen}
        onClose={() => setIsXmlModalOpen(false)}
        onImportComplete={fetchViagens}
      />

      <ReportPdfModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        viagens={viagens}
        initialFilters={{
          motoristaFilter,
          clienteFilter,
          periodFilter,
          startDate,
          endDate,
        }}
      />

      <DriverCtesModal
        isOpen={isDriverModalOpen}
        onClose={() => {
          setIsDriverModalOpen(false);
          setSelectedDriverForModal("");
        }}
        driverName={selectedDriverForModal}
      />
    </div>
  );
}
