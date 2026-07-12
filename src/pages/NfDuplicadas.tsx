import React, { useState, useEffect } from "react";
import { Copy, Trash2, AlertTriangle, ArrowLeft, RefreshCw, Eye, Search, Filter, Calendar, X } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";

interface Viagem {
  id: number;
  data_nf: string;
  nota_fiscal: string;
  cte: string;
  total: number;
  motorista_nome: string;
  cliente_nome: string;
  status: string;
  created_at: string;
}

export function NfDuplicadas() {
  const [activeTab, setActiveTab] = useState<'nf' | 'cte' | 'comp'>('nf');
  const [viagens, setViagens] = useState<Viagem[]>([]);
  const [duplicateComplements, setDuplicateComplements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterMotorista, setFilterMotorista] = useState("");
  const [filterCliente, setFilterCliente] = useState("");

  const fetchDuplicadas = async () => {
    setLoading(true);
    try {
      if (activeTab === 'comp') {
        const res = await fetch("/api/viagens/diag-duplicate-complements");
        const data = await res.json();
        setDuplicateComplements(data.duplicates || []);
      } else {
        const endpoint = activeTab === 'nf' ? "/api/viagens/duplicadas-nf" : "/api/viagens/duplicadas-cte";
        const res = await fetch(endpoint);
        const data = await res.json();
        setViagens(data);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const [confirmCompData, setConfirmCompData] = useState<{ parentId: number; parentCteNum: string; keepChildId: number; keepCteNum: string } | null>(null);
  const [showAutoResolveConfirm, setShowAutoResolveConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const handleResolveCompClick = (parentId: number, parentCteNum: string, keepChildId: number, keepCteNum: string) => {
    setConfirmCompData({ parentId, parentCteNum, keepChildId, keepCteNum });
  };

  const executeResolveComplement = async () => {
    if (!confirmCompData) return;
    const { parentId, keepChildId, keepCteNum } = confirmCompData;
    setConfirmCompData(null);
    try {
      const res = await fetch("/api/viagens/resolve-duplicate-complements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parent_cte_id: parentId, keep_child_id: keepChildId })
      });
      if (res.ok) {
        setFeedback({
          message: `✅ O CT-e complementar nº ${keepCteNum} foi mantido com sucesso e as outras duplicatas foram excluídas permanentemente!`,
          type: 'success'
        });
        fetchDuplicadas();
        window.dispatchEvent(new CustomEvent("duplicates-updated"));
      } else {
        const err = await res.json();
        setFeedback({
          message: `❌ ${err.error || "Erro ao resolver complementar duplicado."}`,
          type: 'error'
        });
      }
    } catch (e) {
      console.error(e);
      setFeedback({
        message: "❌ Erro ao conectar ao servidor para resolver complementar.",
        type: 'error'
      });
    }
  };

  const executeAutoResolveAllComplements = async () => {
    setShowAutoResolveConfirm(false);
    try {
      const res = await fetch("/api/viagens/auto-resolve-all-duplicates", {
        method: "POST"
      });
      if (res.ok) {
        const result = await res.json();
        setFeedback({
          message: `♻️ Auto-resolução concluída! Foram encontrados e corrigidos problemas em seus lançamentos. Total de complementares duplicados excluídos: ${result.totalDeleted || 0}.`,
          type: 'success'
        });
        fetchDuplicadas();
        window.dispatchEvent(new CustomEvent("duplicates-updated"));
      } else {
        const err = await res.json();
        setFeedback({
          message: `❌ ${err.error || "Erro ao executar auto-resolução."}`,
          type: 'error'
        });
      }
    } catch (e) {
      console.error(e);
      setFeedback({
        message: "❌ Erro ao conectar ao servidor para auto-resolução.",
        type: 'error'
      });
    }
  };

  const autoResolveAllComplements = () => {
    setShowAutoResolveConfirm(true);
  };

  useEffect(() => {
    fetchDuplicadas();
  }, [activeTab]);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [viagemToDelete, setViagemToDelete] = useState<Viagem | null>(null);
  const [deleteMotivo, setDeleteMotivo] = useState("");

  const handleDeleteClick = (viagem: Viagem) => {
    setViagemToDelete(viagem);
    setDeleteMotivo(`Exclusão de ${activeTab === 'nf' ? 'nota fiscal' : 'CT-e'} duplicada`);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!viagemToDelete) return;

    try {
       const res = await fetch(`/api/viagens/${viagemToDelete.id}/excluir`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ motivo: deleteMotivo || `Exclusão de ${activeTab === 'nf' ? 'nota fiscal' : 'CT-e'} duplicada` })
       });
       
       if (res.ok) {
         setIsDeleteModalOpen(false);
         setViagemToDelete(null);
         fetchDuplicadas();
         window.dispatchEvent(new CustomEvent("duplicates-updated"));
       } else {
         const error = await res.json();
         alert(error.error || "Erro ao excluir a viagem.");
       }
    } catch (e: any) {
       console.error(e);
       alert("Erro de conexão ao tentar excluir.");
    }
  };

  const dummyToDelete = async (id: number) => {
    // legacy method fallback
    if (true) return;
    try {
       const res = await fetch(`/api/viagens/${id}/excluir`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ motivo: `Exclusão de ${activeTab === 'nf' ? 'nota fiscal' : 'CT-e'} duplicada` })
       });
       
       if (res.ok) {
         fetchDuplicadas();
       } else {
         const error = await res.json();
         alert(error.error || "Erro ao excluir a viagem.");
       }
    } catch (e: any) {
      console.error(e);
      alert("Erro de conexão ao tentar excluir.");
    }
  };

  // Apply filters
  const filteredViagens = viagens.filter(v => {
    const matchesSearch = !searchTerm || 
      v.nota_fiscal?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.cte?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.motorista_nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.cliente_nome?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesMotorista = !filterMotorista || v.motorista_nome === filterMotorista;
    const matchesCliente = !filterCliente || v.cliente_nome === filterCliente;
    
    const matchesDate = (!startDate || v.data_nf >= startDate) && 
                      (!endDate || v.data_nf <= endDate);

    return matchesSearch && matchesMotorista && matchesCliente && matchesDate;
  });

  // Get unique drivers and clients for filter dropdowns based on other active filters
  const motoristas = Array.from(new Set(
    viagens
      .filter(v => 
        (!filterCliente || v.cliente_nome === filterCliente) && 
        (!startDate || v.data_nf >= startDate) && 
        (!endDate || v.data_nf <= endDate)
      )
      .map(v => v.motorista_nome)
  )).filter(Boolean).sort();

  const clientes = Array.from(new Set(
    viagens
      .filter(v => 
        (!filterMotorista || v.motorista_nome === filterMotorista) && 
        (!startDate || v.data_nf >= startDate) && 
        (!endDate || v.data_nf <= endDate)
      )
      .map(v => v.cliente_nome)
  )).filter(Boolean).sort();

  // Group by NF or CTE
  const grouped = filteredViagens.reduce((acc: { [key: string]: Viagem[] }, v) => {
    const key = activeTab === 'nf' ? v.nota_fiscal : v.cte;
    if (!acc[key]) acc[key] = [];
    acc[key].push(v);
    return acc;
  }, {});

  // Remove groups that now only have 1 item after filtering (if we want to keep it "duplicates only")
  // Actually, if I filter, I might want to see even single ones if they are part of a duplicate group.
  // But usually, if you filter "Driver X", you want to see if Driver X has duplicates.
  Object.keys(grouped).forEach(key => {
    if (grouped[key].length < 2 && (searchTerm || filterMotorista || filterCliente || startDate || endDate)) {
       // Optional: Decide if we show or hide single results that matched filter
    }
  });

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <Link to="/viagens" className="text-sm font-medium text-indigo-600 hover:text-indigo-700 flex items-center mb-2">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Voltar para Viagens
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center">
            <Copy className="h-8 w-8 mr-3 text-indigo-600" />
            Viagens Duplicadas
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2">
            {activeTab === 'nf' && "Gerencie viagens com números repetidos de Nota Fiscal."}
            {activeTab === 'cte' && "Gerencie viagens com números repetidos de CT-e."}
            {activeTab === 'comp' && "Gerencie CT-es de origem com múltiplos CT-es complementares associados."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl self-start">
          <button
            onClick={() => setActiveTab('nf')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'nf' 
                ? "bg-white dark:bg-slate-700 text-indigo-600 shadow-sm" 
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            Por NF
          </button>
          <button
            onClick={() => setActiveTab('cte')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'cte' 
                ? "bg-white dark:bg-slate-700 text-indigo-600 shadow-sm" 
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            Por CT-e
          </button>
          <button
            onClick={() => setActiveTab('comp')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'comp' 
                ? "bg-white dark:bg-slate-700 text-indigo-600 shadow-sm" 
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            Complementares Duplicados
          </button>
          <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />
          <button 
            onClick={fetchDuplicadas}
            className="p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            title="Atualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 mb-8 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por NF, CT-e, Motorista..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          
          <select
            value={filterCliente}
            onChange={(e) => setFilterCliente(e.target.value)}
            className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Todos os Clientes</option>
            {clientes.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={filterMotorista}
            onChange={(e) => setFilterMotorista(e.target.value)}
            className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Todos os Motoristas</option>
            {motoristas.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
              title="Data Inicial"
            />
          </div>

          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
              title="Data Final"
            />
          </div>
        </div>
        
        {(searchTerm || filterMotorista || filterCliente || startDate || endDate) && (
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Mostrando {Object.keys(grouped).length} grupos de duplicatas filtrados
            </span>
            <button
              onClick={() => {
                setSearchTerm("");
                setFilterMotorista("");
                setFilterCliente("");
                setStartDate("");
                setEndDate("");
              }}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center"
            >
              <X className="w-3 h-3 mr-1" />
              Limpar Filtros
            </button>
          </div>
        )}
      </div>

      {activeTab === 'comp' ? (
        loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
          </div>
        ) : duplicateComplements.length === 0 ? (
          <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 rounded-3xl p-12 text-center">
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-emerald-600" />
            </div>
            <h2 className="text-xl font-bold text-emerald-950 dark:text-emerald-300">Resolução de Complementares Perfeita!</h2>
            <p className="text-emerald-700 dark:text-emerald-400 mt-2 text-sm">
              Nenhuma duplicidade encontrada: todos os seus CT-es originais possuem no máximo 1 CT-e complementar ativo.
            </p>
          </div>
        ) : (
          <div className="space-y-8 animate-fade-in">
            {/* Top Auto Repair Box */}
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/45 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex-1">
                <h3 className="font-bold text-slate-905 text-amber-900 dark:text-amber-400 text-lg flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  Consolidação em Lote Disponível
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 max-w-2xl leading-relaxed">
                  Sistema identificou <strong>{duplicateComplements.length} casos</strong> de múltiplos complementares vinculados ao mesmo CT-e de origem. 
                  Por regra fiscal e auditoria, apenas <strong>1 complementar</strong> é permitido. 
                  Você pode usar a auto-resolução abaixo para consolidar tudo instantaneamente mantendo o registro complementar mais recente.
                </p>
              </div>
              <button
                id="btn-auto-resolve-all-complements"
                onClick={autoResolveAllComplements}
                className="w-full md:w-auto bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-6 py-3.5 rounded-2xl shadow-lg shadow-amber-600/10 transition-all hover:-translate-y-0.5 cursor-pointer shrink-0 text-center uppercase tracking-wider"
              >
                Auto-Resolver Tudo (Manter os mais novos)
              </button>
            </div>

            {duplicateComplements.map((group) => {
              const { parent, children } = group;
              return (
                <div key={parent.id} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                  <div className="bg-orange-50/75 dark:bg-orange-905/10 dark:bg-orange-950/20 px-6 py-4.5 border-b border-orange-100 dark:border-orange-900/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                      <span className="bg-orange-100 dark:bg-orange-900/40 text-orange-705 dark:text-orange-400 px-3     py-1 rounded-full text-xs font-bold mr-3 uppercase">
                        CT-e de Origem: {parent.cte}
                      </span>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Nota Fiscal: <strong className="font-bold text-slate-900 dark:text-slate-100">{parent.nota_fiscal || "não informada"}</strong> &bull; Motorista: <strong className="font-bold text-slate-900 dark:text-slate-100">{parent.motorista_nome}</strong>
                      </span>
                    </div>
                    <span className="bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-455 border border-rose-100 dark:border-rose-900/40 px-3 py-1 rounded-xl text-xs font-black">
                      {children.length} lançamentos vinculados
                    </span>
                  </div>

                  <div className="p-4 bg-slate-50/50 dark:bg-slate-800/15 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-semibold leading-normal">
                    Este lançamento de origem (Valor: R$ {parent.total?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}) possui {children.length} pagamentos complementares. Por regra, selecione qual deve permanecer ativo. O outro será excluído permanentemente do banco de dados.
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase bg-slate-50/30 dark:bg-slate-800/25">
                        <tr>
                          <th className="px-6 py-4">CT-e Complementar</th>
                          <th className="px-6 py-4">Data Emissão</th>
                          <th className="px-6 py-4 text-emerald-600 dark:text-emerald-400 font-bold">Valor</th>
                          <th className="px-6 py-4 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {children.map((child: any, idx: number) => (
                          <tr key={child.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-6 py-4 font-bold text-slate-950 dark:text-white flex items-center gap-2">
                              Nº {child.cte}
                              {idx === 0 && (
                                <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900 text-[9px] px-2 py-0.5 rounded-full font-bold">
                                  Mais Recente
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-slate-600 dark:text-slate-300 text-xs font-medium">
                              {child.data_emissao_cte ? child.data_emissao_cte.split('-').reverse().join('/') : "-"}
                            </td>
                            <td className="px-6 py-4 font-extrabold text-emerald-600 dark:text-emerald-400">
                              R$ {child.total?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => handleResolveCompClick(parent.id, parent.cte, child.id, child.cte)}
                                className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/50 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-sm"
                              >
                                Manter este e Excluir duplicados
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
      loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 rounded-3xl p-12 text-center">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-emerald-900 dark:text-emerald-300">Nenhuma duplicata encontrada</h2>
          <p className="text-emerald-700 dark:text-emerald-400 mt-2">
            Todas as suas {activeTab === 'nf' ? 'Notas Fiscais' : 'CT-es'} são únicas no sistema para este filtro.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([keyValue, items]) => {
            const vItems = items as Viagem[];
            const sortedItems = [...vItems].sort((a, b) => {
              const dateA = a.data_nf || "";
              const dateB = b.data_nf || "";
              if (dateA !== dateB) {
                return dateB.localeCompare(dateA);
              }
              return b.id - a.id;
            });
            const mostRecentId = sortedItems.length > 0 ? sortedItems[0].id : null;
            return (
            <div key={keyValue} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
              <div className="bg-orange-50 dark:bg-orange-900/20 px-6 py-4 border-b border-orange-100 dark:border-orange-800 flex justify-between items-center">
                <div className="flex items-center">
                  <span className="bg-orange-100 dark:bg-orange-800 text-orange-700 dark:text-orange-300 px-3 py-1 rounded-full text-xs font-bold mr-3 uppercase">
                    {activeTab === 'nf' ? "NF" : "CT-e"}: {keyValue}
                  </span>
                  <span className="text-sm font-medium text-orange-800 dark:text-orange-400">
                    {vItems.length} ocorrências encontradas
                  </span>
                </div>
                <AlertTriangle className="w-5 h-5 text-orange-500" />
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase bg-slate-50/50 dark:bg-slate-800/50">
                    <tr>
                      <th className="px-6 py-4">{activeTab === 'nf' ? 'CT-e' : 'Nota Fiscal'}</th>
                      <th className="px-6 py-4">Data de Emissão</th>
                      <th className="px-6 py-4">Cliente</th>
                      <th className="px-6 py-4">Motorista</th>
                      <th className="px-6 py-4">Valor</th>
                      <th className="px-6 py-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {vItems.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-55 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            <span>{activeTab === 'nf' ? v.cte : (v.nota_fiscal || "N/A")}</span>
                            {v.id === mostRecentId && (
                              <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900 text-[9px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap shrink-0">
                                Mais Recente
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                          {v.data_nf ? v.data_nf.split('-').reverse().join('/') : "-"}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">{v.cliente_nome}</td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">{v.motorista_nome}</td>
                        <td className="px-6 py-4 font-bold text-emerald-600">
                          R$ {(v.total ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                             <Link 
                                target="_self"
                                to={`/viagens`} 
                                className="p-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                                title="Ver em Viagens"
                             >
                               <Eye className="w-4 h-4" />
                             </Link>
                             <button 
                                onClick={() => handleDeleteClick(v)}
                                className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors"
                                title="Excluir Duplicata"
                             >
                               <Trash2 className="w-4 h-4" />
                             </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
      ))}

      {isDeleteModalOpen && viagemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-red-50 dark:bg-slate-800">
              <h3 className="text-lg font-bold text-red-950 dark:text-red-200 flex items-center">
                <Trash2 className="h-5 w-5 mr-2 text-red-650 dark:text-red-400" />
                Excluir Duplicata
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
                  htmlFor="motivo-duplicada"
                  className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-2"
                >
                  Motivo da exclusão <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="motivo-duplicada"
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

      {confirmCompData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-indigo-55 dark:bg-slate-800">
              <h3 className="text-lg font-bold text-indigo-950 dark:text-white flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2 text-indigo-650 dark:text-indigo-400" />
                Manter Complementar Desejado
              </h3>
              <button
                onClick={() => setConfirmCompData(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-slate-705 dark:text-slate-305 mb-4 font-medium leading-relaxed">
                Você escolheu manter o CT-e complementar <span className="font-bold text-indigo-600">Nº {confirmCompData.keepCteNum}</span>.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                ⚠️ <span className="font-bold">Atenção:</span> Todos os outros complementos duplicados vinculados ao CT-e de origem <span className="font-bold">Nº {confirmCompData.parentCteNum}</span> serão permanentemente excluídos do sistema de forma irreversível.
              </p>
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-700/50 flex justify-end gap-3 bg-slate-50 dark:bg-slate-800/50">
              <button
                onClick={() => setConfirmCompData(null)}
                className="rounded-xl px-4 py-2 font-bold text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={executeResolveComplement}
                className="rounded-xl px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
              >
                Confirmar e Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {showAutoResolveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between bg-amber-55 dark:bg-slate-800">
              <h3 className="text-lg font-bold text-amber-950 dark:text-white flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2 text-amber-600 dark:text-amber-400" />
                Auto-resolver Todas Duplicidades
              </h3>
              <button
                onClick={() => setShowAutoResolveConfirm(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-slate-705 dark:text-slate-305 mb-4 font-medium leading-relaxed">
                Esta funcionalidade irá analisar todas as duplicidades de complementares e manterá em cada grupo apenas o registro mais recente, excluindo automaticamente as versões antigas duplicadas.
              </p>
              <p className="text-xs text-rose-650 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 p-3.5 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                🚨 <span className="font-bold">Ação definitiva:</span> Os registros complementares mais antigos duplicados serão deletados permanentemente do banco de dados. Deseja prosseguir de forma automática?
              </p>
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-700/50 flex justify-end gap-3 bg-slate-50 dark:bg-slate-800/50">
              <button
                onClick={() => setShowAutoResolveConfirm(false)}
                className="rounded-xl px-4 py-2 font-bold text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={executeAutoResolveAllComplements}
                className="rounded-xl px-4 py-2 text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors"
              >
                Sim, Auto-Resolver Tudo
              </button>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-sm overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4 bg-slate-100 dark:bg-slate-800">
                {feedback.type === 'success' ? (
                  <span className="text-2xl">✅</span>
                ) : (
                  <span className="text-2xl">❌</span>
                )}
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                {feedback.type === 'success' ? 'Sucesso!' : 'Aconteceu um Erro'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-semibold">
                {feedback.message}
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-700/50 text-center">
              <button
                onClick={() => setFeedback(null)}
                className="w-full rounded-xl px-4 py-2 font-bold text-xs text-white bg-slate-850 hover:bg-slate-900 dark:bg-slate-750 dark:hover:bg-slate-700 transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
