import React, { useState, useEffect } from "react";
import { 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Search, 
  Trash2, 
  Building2, 
  Check, 
  AlertCircle, 
  Filter, 
  ChevronDown
} from "lucide-react";
import { formatCurrency } from "../lib/utils";

interface Viagem {
  id: number;
  cte: number;
  nota_fiscal: string;
  data_nf: string;
  cliente_nome: string;
  motorista_nome: string;
  total: number;
}

interface Alerta {
  id: number;
  viagem_id: number;
  cte_numero: string;
  motivo: string;
  filial: string;
  centro_operador?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  resolvido_em?: string;
  viagem_cte?: number;
  viagem_nf?: string;
  viagem_data?: string;
  motorista_nome?: string;
  cliente_nome?: string;
}

export function Alertas() {
  const [viagens, setViagens] = useState<Viagem[]>([]);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [selectedViagem, setSelectedViagem] = useState<Viagem | null>(null);
  const [motivo, setMotivo] = useState("");
  const [filial, setFilial] = useState("");
  const [centroOperador, setCentroOperador] = useState("");
  const [filiais, setFiliais] = useState<{ id: number; nome: string; ativo: number }[]>([]);
  
  // Search state for autocomplete CTE
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  
  // Search state for filtering the existing alerts table
  const [searchTermAlertas, setSearchTermAlertas] = useState("");
 
  // Success/error messages
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [alertToDelete, setAlertToDelete] = useState<number | null>(null);
 
  useEffect(() => {
    fetchData();
  }, []);
 
  const fetchData = async () => {
    setLoading(true);
    try {
      const [resViagens, resAlertas, resFiliais] = await Promise.all([
        fetch("/api/viagens"),
        fetch("/api/alertas"),
        fetch("/api/filiais")
      ]);
      
      const dataViagens = await resViagens.json();
      const dataAlertas = await resAlertas.json();
      const dataFiliais = await resFiliais.json();
 
      setViagens(dataViagens || []);
      setAlertas(dataAlertas || []);
      setFiliais(dataFiliais || []);
      window.dispatchEvent(new CustomEvent("alertas-updated"));
    } catch (e) {
      console.error("Erro ao carregar dados da página de alertas:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedViagem) {
      showToast("error", "Por favor, selecione ou busque um CT-e válido.");
      return;
    }
    if (!motivo.trim()) {
      showToast("error", "Descreva o motivo do alerta.");
      return;
    }
    if (!filial) {
      showToast("error", "Selecione a filial geradora do CT-e.");
      return;
    }

    try {
      const response = await fetch("/api/alertas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          viagem_id: selectedViagem.id,
          cte_numero: String(selectedViagem.cte || ""),
          motivo: motivo.trim(),
          filial: filial,
          centro_operador: centroOperador.trim() || null
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Erro ao registrar o alerta.");
      }

      showToast("success", "Alerta registrado com sucesso!");
      
      // Reset form
      setSelectedViagem(null);
      setMotivo("");
      setFilial("");
      setCentroOperador("");
      setSearchQuery("");
      
      // Reload alerts
      fetchData();
    } catch (err: any) {
      showToast("error", err.message);
    }
  };

  const handleResolveAlert = async (id: number) => {
    try {
      const response = await fetch(`/api/alertas/${id}/resolver`, {
        method: "PUT"
      });
      if (!response.ok) {
        throw new Error("Erro ao marcar alerta como resolvido.");
      }
      showToast("success", "Alerta resolvido com sucesso!");
      fetchData();
    } catch (err: any) {
      showToast("error", err.message);
    }
  };

  const handleDeleteAlert = async (id: number) => {
    try {
      const response = await fetch(`/api/alertas/${id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        throw new Error("Erro ao remover alerta.");
      }
      showToast("success", "Alerta excluído.");
      setAlertToDelete(null);
      fetchData();
    } catch (err: any) {
      showToast("error", err.message);
    }
  };

  const showToast = (type: "success" | "error", text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => {
      setStatusMsg(null);
    }, 4500);
  };

  // Parser to ensure timezone-less SQLite timestamp is treated as UTC
  const parseDatabaseDate = (dtStr: string) => {
    if (!dtStr) return new Date();
    let normalized = dtStr.replace(" ", "T");
    const hasTimezone = /Z|[+-]\d{2}(:?\d{2})?$/.test(normalized);
    if (!hasTimezone) {
      normalized += "Z";
    }
    return new Date(normalized);
  };

  // Check if pending alert has passed 48h (created_at is UTC or Local)
  const getElapsedHours = (createdAtStr: string) => {
    if (!createdAtStr) return 0;
    const createdDate = parseDatabaseDate(createdAtStr);
    const now = new Date();
    const diffMs = now.getTime() - createdDate.getTime();
    return Math.floor(diffMs / (1000 * 60 * 60));
  };

  const isOverdue = (alerta: Alerta) => {
    if (alerta.status !== "PENDENTE") return false;
    return getElapsedHours(alerta.created_at) >= 48;
  };

  const formatDateTime = (dtStr: string) => {
    if (!dtStr) return "-";
    try {
      const date = parseDatabaseDate(dtStr);
      if (isNaN(date.getTime())) return dtStr;
      return date.toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (e) {
      return dtStr;
    }
  };

  // Filter viagens matching search query
  const filteredViagens = viagens.filter(v => {
    const q = searchQuery.toLowerCase();
    return (
      String(v.cte || "").includes(q) ||
      String(v.nota_fiscal || "").toLowerCase().includes(q) ||
      String(v.motorista_nome || "").toLowerCase().includes(q)
    );
  }).slice(0, 8); // show up to 8 matching entries

  // Filter existing alerts table based on search query
  const filteredAlertas = alertas.filter(alerta => {
    if (!searchTermAlertas.trim()) return true;
    const query = searchTermAlertas.toLowerCase();
    
    const cte = (alerta.viagem_cte?.toString() || alerta.cte_numero || "").toLowerCase();
    const nf = (alerta.viagem_nf || "").toLowerCase();
    const cliente = (alerta.cliente_nome || "").toLowerCase();
    const motorista = (alerta.motorista_nome || "").toLowerCase();
    const motivoStr = (alerta.motivo || "").toLowerCase();
    const filialStr = (alerta.filial || "").toLowerCase();

    return (
      cte.includes(query) ||
      nf.includes(query) ||
      cliente.includes(query) ||
      motorista.includes(query) ||
      motivoStr.includes(query) ||
      filialStr.includes(query)
    );
  });

  // KPIs
  const totalAlertas = alertas.length;
  const pendentesNormal = alertas.filter(a => a.status === "PENDENTE" && !isOverdue(a)).length;
  const pendentesAtrasados = alertas.filter(a => isOverdue(a)).length;
  const resolvidos = alertas.filter(a => a.status === "RESOLVIDO").length;

  return (
    <div className="space-y-8 p-4 sm:p-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">ALERTAS</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Registre e acompanhe alertas sobre CT-es em atraso, problemas ou inconsistências operacionais.
          </p>
        </div>
      </div>

      {/* Toast Messages */}
      {statusMsg && (
        <div 
          className={`p-4 rounded-xl flex items-center gap-3 border shadow-sm ${
            statusMsg.type === "success" 
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-300 dark:border-emerald-900/40" 
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/20 dark:text-rose-300 dark:border-rose-900/40"
          }`}
        >
          {statusMsg.type === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span className="text-sm font-semibold">{statusMsg.text}</span>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total registered */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-6 rounded-2xl flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total de Alertas</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2">{totalAlertas}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>

        {/* Regular Pending */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-6 rounded-2xl flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pendentes (&lt; 48h)</p>
            <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mt-2">{pendentesNormal}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-indigo-55 dark:bg-indigo-950/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Overdue (>48h) */}
        <div className="bg-rose-50 dark:bg-rose-950/10 border border-rose-100 dark:border-rose-900/30 p-6 rounded-2xl flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-500">Atrasados (&gt; 48h)</p>
            <p className="text-3xl font-bold text-rose-650 dark:text-rose-400 mt-2">{pendentesAtrasados}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center text-rose-600 dark:text-rose-400 animate-pulse">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        {/* Resolved */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-6 rounded-2xl flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Resolvidos</p>
            <p className="text-3xl font-bold text-emerald-650 dark:text-emerald-400 mt-2">{resolvidos}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Check className="w-6 h-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Registration form */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-6 rounded-2xl shadow-sm space-y-5">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Novo Registro de Alerta
          </h2>

          <form onSubmit={handleCreateAlert} className="space-y-4">
            {/* Search CTE */}
            <div className="relative">
              <label className="block text-xs font-bold text-slate-450 uppercase mb-1">Buscar e Selecionar CT-e</label>
              <div className="relative">
                <input
                  type="text"
                  value={selectedViagem ? `CT-e ${selectedViagem.cte} - NF ${selectedViagem.nota_fiscal}` : searchQuery}
                  onChange={(e) => {
                    if (selectedViagem) setSelectedViagem(null);
                    setSearchQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  className="w-full pl-9 pr-8 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 hover:border-slate-400 transition-colors focus:ring-1 focus:ring-indigo-600 outline-none"
                  placeholder="Digite o CT-e, Nota Fiscal ou Motorista..."
                  disabled={loading}
                />
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 select-none pointer-events-none" />
                
                {selectedViagem && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedViagem(null);
                      setSearchQuery("");
                    }}
                    className="absolute right-3 top-2.5 text-xs text-rose-500 hover:text-rose-700 font-bold border-0 cursor-pointer bg-transparent outline-none"
                  >
                    Mudar
                  </button>
                )}
              </div>

              {/* Suggestions dropdown */}
              {showDropdown && !selectedViagem && searchQuery.trim() !== "" && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl max-h-60 overflow-y-auto shadow-lg z-50">
                  {filteredViagens.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">Nenhum CT-e encontrado</div>
                  ) : (
                    filteredViagens.map(v => (
                      <div
                        key={v.id}
                        onClick={() => {
                          setSelectedViagem(v);
                          setShowDropdown(false);
                        }}
                        className="p-3 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm cursor-pointer border-b border-slate-100 last:border-0"
                      >
                        <div className="flex justify-between font-bold dark:text-white">
                          <span>CT-e: {v.cte || "-"}</span>
                          <span className="text-slate-550">NF: {v.nota_fiscal || "-"}</span>
                        </div>
                        <div className="text-slate-500 mt-1 truncate">
                          Motorista: {v.motorista_nome || "Não informado"}
                        </div>
                        <div className="text-slate-400 text-[11px] truncate mt-0.5">
                          Destino/Cliente: {v.cliente_nome || "Não informado"}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Selected Trip Quick Info card */}
            {selectedViagem && (
              <div className="bg-indigo-50/50 dark:bg-indigo-950/10 border border-indigo-150/40 p-4 rounded-xl text-xs space-y-1">
                <p className="font-bold text-slate-700 dark:text-slate-300">Resumo da Viagem Selecionada:</p>
                <div className="text-slate-600 dark:text-slate-400 space-y-0.5 mt-1">
                  <p>• <span className="font-medium">Motorista:</span> {selectedViagem.motorista_nome || "Não informado"}</p>
                  <p>• <span className="font-medium">Cliente:</span> {selectedViagem.cliente_nome || "Não informado"}</p>
                  <p>• <span className="font-medium">Valor:</span> {formatCurrency(selectedViagem.total)}</p>
                  <p>• <span className="font-medium">Data de Emissão:</span> {selectedViagem.data_nf ? selectedViagem.data_nf.split("-").reverse().join("/") : "-"}</p>
                </div>
              </div>
            )}

            {/* Branch option */}
            <div>
              <label htmlFor="filial-select" className="block text-xs font-bold text-slate-450 uppercase mb-1">Filial Geradora do CT-e</label>
              <div className="relative">
                <select
                  id="filial-select"
                  value={filial}
                  onChange={(e) => setFilial(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none appearance-none text-slate-900 dark:text-slate-100"
                  required
                >
                  <option value="">Selecione a Filial...</option>
                  {filiais.map((f) => (
                    <option key={f.id} value={f.nome} disabled={f.ativo !== 1 && filial !== f.nome}>
                      {f.nome}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Centro Operador */}
            <div>
              <label htmlFor="centro-operador" className="block text-xs font-bold text-slate-450 uppercase mb-1">Centro Operador</label>
              <input
                id="centro-operador"
                type="text"
                value={centroOperador}
                onChange={(e) => setCentroOperador(e.target.value)}
                placeholder="Ex: 12345"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>

            {/* Motivo do Alerta */}
            <div>
              <label htmlFor="motivo-textarea" className="block text-xs font-bold text-slate-450 uppercase mb-1">Motivo do Alerta</label>
              <textarea
                id="motivo-textarea"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Descreva o motivo detalhado do alerta, ex: inconsistência de valores, falta de recibo, atraso na liberação..."
                rows={4}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none resize-none"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-11 rounded-xl text-sm transition-colors cursor-pointer border-0 shadow-sm"
              disabled={loading}
            >
              Criar Alerta
            </button>
          </form>
        </div>

        {/* Alerts accompanying/tracking grid list */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-6 border-b border-slate-100 dark:border-slate-800/80 gap-4">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Acompanhamento de Alertas
            </h2>
            <div className="relative w-full sm:max-w-xs">
              <input
                type="text"
                placeholder="Pesquisar por CT-e, NF, filial..."
                value={searchTermAlertas}
                onChange={(e) => setSearchTermAlertas(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 hover:border-slate-400 transition-colors focus:ring-1 focus:ring-indigo-600 outline-none"
              />
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none select-none">
                  <th className="px-6 py-4">Status &amp; Tempo</th>
                  <th className="px-6 py-4">CT-e / NF / Cia</th>
                  <th className="px-6 py-4">Motivo / Filial</th>
                  <th className="px-6 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                      <div className="flex flex-col items-center gap-2">
                        <span className="animate-spin text-lg">⏳</span>
                        Carregando banco de dados de alertas...
                      </div>
                    </td>
                  </tr>
                ) : alertas.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                      Nenhum alerta registrado no momento.
                    </td>
                  </tr>
                ) : filteredAlertas.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                      Nenhum alerta encontrado com a pesquisa "{searchTermAlertas}".
                    </td>
                  </tr>
                ) : (
                  filteredAlertas.map((alerta) => {
                    const elapsed = getElapsedHours(alerta.created_at);
                    const overdue = isOverdue(alerta);

                    return (
                      <tr key={alerta.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/30 transition-colors">
                        {/* Status + Time Elapsed */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          {alerta.status === "RESOLVIDO" ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/25 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Resolvido
                              </span>
                              <p className="text-[10px] text-slate-405 mt-0.5">
                                em {formatDateTime(alerta.resolvido_em || alerta.updated_at)}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {overdue ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 animate-pulse">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  Excedeu 48h
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-55 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30">
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                  Pendente
                                </span>
                              )}
                              <p className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {elapsed === 0 ? "Criado agora" : `${elapsed}h decorridas`}
                              </p>
                            </div>
                          )}
                        </td>

                        {/* CT-e Details */}
                        <td className="px-6 py-4">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            CT-e: {alerta.viagem_cte || alerta.cte_numero || "-"}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            NF: {alerta.viagem_nf || "-"}
                          </div>
                          {alerta.cliente_nome && (
                            <div className="text-[11px] text-slate-400 truncate max-w-[180px] mt-0.5">
                              {alerta.cliente_nome}
                            </div>
                          )}
                        </td>

                        {/* Reason & Branch */}
                        <td className="px-6 py-4">
                          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 max-w-[280px] break-words">
                            {alerta.motivo}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1.5 font-bold">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>{alerta.filial}</span>
                            {alerta.centro_operador && (
                              <>
                                <span className="text-slate-300 dark:text-slate-700 mx-0.5">•</span>
                                <span className="text-indigo-600 dark:text-indigo-400">C.O. {alerta.centro_operador}</span>
                              </>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-1">
                            Registrado em: {formatDateTime(alerta.created_at)}
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="inline-flex gap-2">
                            {alerta.status === "PENDENTE" && (
                              <button
                                onClick={() => handleResolveAlert(alerta.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm border-0 cursor-pointer hover:shadow-md transition-all"
                                title="Marcar como Resolvido"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Resolver
                              </button>
                            )}
                            
                            <button
                              onClick={() => setAlertToDelete(alerta.id)}
                              className="p-1.5 text-slate-450 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg border-0 cursor-pointer transition-colors"
                              title="Excluir Alerta"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {alertToDelete !== null && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Confirmar Exclusão</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Tem certeza de que deseja excluir permanentemente este registro de alerta? Esta ação não poderá ser desfeita.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setAlertToDelete(null)}
                className="px-4 h-10 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleDeleteAlert(alertToDelete)}
                className="px-4 h-10 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm cursor-pointer border-0"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
