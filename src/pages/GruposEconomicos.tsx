import React, { useState, useEffect } from "react";
import { 
  Plus, 
  Search, 
  Trash2, 
  Link2, 
  Unlink, 
  Check, 
  X, 
  AlertCircle, 
  Building2, 
  ChevronDown, 
  ChevronUp, 
  CheckCircle2, 
  FolderLock
} from "lucide-react";
import { formatCNPJ } from "../lib/utils";
import { useAuth } from "../components/AuthContext";

interface CNPJLink {
  cnpj: string;
  razaoSocial: string;
  dataVinculacao: string;
}

interface GrupoEconomico {
  id: number;
  nome: string;
  cnpjs: CNPJLink[];
  ativo: boolean;
  observacoes: string;
  criadoEm: string;
  atualizadoEm: string;
  criadoPor: string;
}

interface Cliente {
  id: number;
  razao_social: string;
  cnpj: string;
  ativo: number;
}

export function GruposEconomicos() {
  const { hasPermission, user } = useAuth();
  const [grupos, setGrupos] = useState<GrupoEconomico[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Modal States
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  
  // Active selection states
  const [editingGrupo, setEditingGrupo] = useState<GrupoEconomico | null>(null);
  const [grupoToDelete, setGrupoToDelete] = useState<GrupoEconomico | null>(null);
  const [alertMessage, setAlertMessage] = useState("");
  const [expandedGrupoId, setExpandedGrupoId] = useState<number | null>(null);

  // Form States for creation/edit
  const [groupName, setGroupName] = useState("");
  const [groupNotes, setGroupNotes] = useState("");

  // Search states inside expansion
  const [clientSearchTerm, setClientSearchTerm] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [groupsRes, clientsRes] = await Promise.all([
        fetch("/api/grupos-economicos"),
        fetch("/api/clientes")
      ]);
      if (groupsRes.ok && clientsRes.ok) {
        const groupsData = await groupsRes.json();
        const clientsData = await clientsRes.json();
        setGrupos(groupsData);
        setClientes(clientsData);
      } else {
        setError("Erro ao carregar dados do servidor.");
      }
    } catch (e) {
      console.error(e);
      setError("Erro de rede ao buscar dados.");
    } finally {
      setLoading(false);
    }
  };

  const showSuccessMessage = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 5000);
  };

  const handleOpenNewGroup = () => {
    setGroupName("");
    setGroupNotes("");
    setEditingGrupo(null);
    setIsGroupModalOpen(true);
  };

  const handleOpenEditGroup = (g: GrupoEconomico, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingGrupo(g);
    setGroupName(g.nome);
    setGroupNotes(g.observacoes || "");
    setIsGroupModalOpen(true);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;

    const payload = {
      nome: groupName.trim(),
      observacoes: groupNotes.trim(),
      ativo: editingGrupo ? editingGrupo.ativo : true,
      cnpjs: editingGrupo ? editingGrupo.cnpjs : [],
      criadoPor: user?.username || "admin"
    };

    try {
      const url = editingGrupo ? `/api/grupos-economicos/${editingGrupo.id}` : "/api/grupos-economicos";
      const method = editingGrupo ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        showSuccessMessage(editingGrupo ? "Grupo atualizado com sucesso!" : "Grupo econômico criado com sucesso!");
        setIsGroupModalOpen(false);
        fetchData();
      } else {
        setError("Erro ao salvar o grupo econômico.");
      }
    } catch (err) {
      console.error(err);
      setError("Erro ao salvar o grupo econômico.");
    }
  };

  const handleToggleAtivo = async (grupo: GrupoEconomico, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextAtivo = !grupo.ativo;
    try {
      const res = await fetch(`/api/grupos-economicos/${grupo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: grupo.nome,
          observacoes: grupo.observacoes,
          cnpjs: grupo.cnpjs,
          ativo: nextAtivo
        })
      });
      if (res.ok) {
        setGrupos(prev => prev.map(g => g.id === grupo.id ? { ...g, ativo: nextAtivo } : g));
        showSuccessMessage(`Grupo econômico ${nextAtivo ? "ativado" : "desativado"} com sucesso.`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenDelete = (grupo: GrupoEconomico, e: React.MouseEvent) => {
    e.stopPropagation();
    setGrupoToDelete(grupo);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteGroup = async () => {
    if (!grupoToDelete) return;
    try {
      const res = await fetch(`/api/grupos-economicos/${grupoToDelete.id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        showSuccessMessage("Grupo econômico excluído com sucesso.");
        setIsDeleteModalOpen(false);
        setGrupoToDelete(null);
        if (expandedGrupoId === grupoToDelete.id) {
          setExpandedGrupoId(null);
        }
        fetchData();
      } else {
        setError("Erro ao excluir o grupo.");
      }
    } catch (err) {
      console.error(err);
      setError("Erro ao excluir o grupo.");
    }
  };

  // Associate a customer to a group
  const handleAddClientToGroup = async (grupo: GrupoEconomico, cliente: Cliente) => {
    if (!cliente.cnpj) {
      alert("Este cliente não possui um CNPJ cadastrado.");
      return;
    }

    // Validation: check if already in another group
    const otherGroup = grupos.find(g => g.cnpjs.some(c => c.cnpj === cliente.cnpj));
    if (otherGroup) {
      setAlertMessage(`Este CNPJ já pertence ao grupo "${otherGroup.nome}". Remova-o de lá antes de vincular aqui.`);
      setIsAlertModalOpen(true);
      return;
    }

    const updatedCnpjs = [
      ...grupo.cnpjs,
      {
        cnpj: cliente.cnpj,
        razaoSocial: cliente.razao_social,
        dataVinculacao: new Date().toLocaleDateString("pt-BR")
      }
    ];

    try {
      const res = await fetch(`/api/grupos-economicos/${grupo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: grupo.nome,
          observacoes: grupo.observacoes,
          ativo: grupo.ativo,
          cnpjs: updatedCnpjs
        })
      });

      if (res.ok) {
        showSuccessMessage("Cliente vinculado ao grupo com sucesso!");
        fetchData();
      } else {
        setError("Erro ao vincular cliente ao grupo.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Remove a customer CNPJ from a group
  const handleRemoveCnpjFromGroup = async (grupo: GrupoEconomico, cnpjToRemove: string) => {
    const updatedCnpjs = grupo.cnpjs.filter(c => c.cnpj !== cnpjToRemove);
    try {
      const res = await fetch(`/api/grupos-economicos/${grupo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: grupo.nome,
          observacoes: grupo.observacoes,
          ativo: grupo.ativo,
          cnpjs: updatedCnpjs
        })
      });

      if (res.ok) {
        showSuccessMessage("Cliente desvinculado com sucesso.");
        fetchData();
      } else {
        setError("Erro ao desvincular cliente.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleRow = (id: number) => {
    setExpandedGrupoId(prev => prev === id ? null : id);
    setClientSearchTerm("");
  };

  // Filter clients that can be linked
  const filteredClients = clientes.filter(c => {
    if (!c.cnpj) return false;
    const term = clientSearchTerm.toLowerCase();
    const matchesSearch = c.razao_social.toLowerCase().includes(term) || c.cnpj.replace(/\D/g, "").includes(term);
    return matchesSearch;
  });

  if (!hasPermission("gerenciar_configuracoes")) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
        <FolderLock className="w-16 h-16 text-slate-300 dark:text-slate-700 mb-4 animate-pulse" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">Acesso Restrito</h2>
        <p className="text-slate-500 dark:text-slate-400 max-w-md">
          Apenas perfis do tipo Administrador ou Financeiro possuem permissão de acesso ao gerenciador de Grupos Econômicos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Notifications */}
      {success && (
        <div className="fixed top-4 right-4 bg-emerald-500 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 z-50 animate-bounce">
          <CheckCircle2 className="w-5 h-5" />
          <span className="text-sm font-bold">{success}</span>
        </div>
      )}

      {error && (
        <div className="fixed top-4 right-4 bg-rose-500 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 z-50">
          <AlertCircle className="w-5 h-5" />
          <span className="text-sm font-bold">{error}</span>
          <button onClick={() => setError("")} className="text-white bg-transparent border-0 outline-none cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Grupos Econômicos</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Consolide CNPJs de diferentes filiais/razões sociais sob uma única etiqueta para relatórios e dashboards.
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={handleOpenNewGroup}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-all border-0 cursor-pointer shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo Grupo
        </button>
      </div>

      {/* Info Card */}
      <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 p-4 rounded-xl text-blue-800 dark:text-blue-300 text-xs sm:text-sm flex gap-3">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Informação de Integridade:</span> Este módulo atua exclusivamente como uma camada de visualização somente leitura (view layer). Ele <span className="font-bold">nunca</span> altera o cadastro de clientes existente, os valores das viagens ou as notas fiscais originais. O agrupamento é gerido sob demanda nos relatórios e painéis operacionais.
        </div>
      </div>

      {/* Groups List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <span className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-t-transparent mb-2"></span>
            <p className="text-sm font-medium">Carregando grupos econômicos...</p>
          </div>
        ) : grupos.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <Building2 className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">Nenhum Grupo Econômico Cadastrado</p>
            <p className="text-sm text-slate-500 max-w-sm mx-auto mt-1">
              Crie seu primeiro grupo econômico para começar a agrupar empresas filiais sob uma mesma marca mãe.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="grid grid-cols-12 gap-4 bg-slate-50 dark:bg-slate-800/40 px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider select-none">
              <div className="col-span-5 sm:col-span-6">Nome do Grupo</div>
              <div className="col-span-3 sm:col-span-2 text-center">CNPJs Ativos</div>
              <div className="col-span-2 text-center">Status</div>
              <div className="col-span-2 text-right">Ações</div>
            </div>

            {grupos.map((grupo) => {
              const isExpanded = expandedGrupoId === grupo.id;
              return (
                <div key={grupo.id} className="transition-all hover:bg-slate-50/40 dark:hover:bg-slate-800/20">
                  <div 
                    onClick={() => handleToggleRow(grupo.id)}
                    className="grid grid-cols-12 gap-4 px-6 py-5 items-center cursor-pointer"
                  >
                    <div className="col-span-5 sm:col-span-6 flex items-center gap-3">
                      {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                          {grupo.nome}
                        </div>
                        {grupo.observacoes && (
                          <div className="text-xs text-slate-400 mt-1 line-clamp-1 max-w-md">
                            {grupo.observacoes}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="col-span-3 sm:col-span-2 text-center">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 text-xs font-bold rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40">
                        {grupo.cnpjs?.length || 0} CNPJs
                      </span>
                    </div>

                    <div className="col-span-2 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => handleToggleAtivo(grupo, e)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full border cursor-pointer outline-none transition-colors ${
                          grupo.ativo 
                            ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-400" 
                            : "bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${grupo.ativo ? "bg-emerald-500" : "bg-slate-400"}`} />
                        {grupo.ativo ? "Ativo" : "Inativo"}
                      </button>
                    </div>

                    <div className="col-span-2 text-right flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => handleOpenEditGroup(grupo, e)}
                        className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 border-0 bg-transparent cursor-pointer"
                        title="Editar Nome/Observações"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleOpenDelete(grupo, e)}
                        className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-slate-400 hover:text-rose-600 border-0 bg-transparent cursor-pointer"
                        title="Excluir Grupo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Expansion Panel */}
                  {isExpanded && (
                    <div className="bg-slate-50/70 dark:bg-slate-900/40 border-t border-b border-slate-100 dark:border-slate-800 p-6 space-y-6">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        
                        {/* Search and Associate */}
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Link2 className="w-4 h-4 text-indigo-500" />
                            Buscar e Associar Clientes ao Grupo
                          </h3>

                          <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              placeholder="Buscar por Razão Social ou CNPJ..."
                              value={clientSearchTerm}
                              onChange={(e) => setClientSearchTerm(e.target.value)}
                              className="w-full pl-10 pr-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950/40 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </div>

                          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                            {filteredClients.length === 0 ? (
                              <p className="text-center py-6 text-xs text-slate-400">Nenhum cliente cadastrado corresponde à busca.</p>
                            ) : (
                              filteredClients.map(cliente => {
                                const isAlreadyLinked = grupo.cnpjs.some(c => c.cnpj === cliente.cnpj);
                                const otherGroupWithCnpj = grupos.find(g => g.id !== grupo.id && g.cnpjs.some(c => c.cnpj === cliente.cnpj));

                                return (
                                  <div key={cliente.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50/50 dark:bg-slate-950/20 border border-slate-100 dark:border-slate-800 text-xs gap-4">
                                    <div className="min-w-0 flex-1">
                                      <div className="font-bold text-slate-800 dark:text-slate-200 truncate">{cliente.razao_social}</div>
                                      <div className="text-slate-400 font-mono mt-0.5">{formatCNPJ(cliente.cnpj)}</div>
                                      {otherGroupWithCnpj && (
                                        <div className="text-amber-600 dark:text-amber-400 font-medium text-[10px] mt-0.5">
                                          ⚠️ Pertence ao grupo "{otherGroupWithCnpj.nome}"
                                        </div>
                                      )}
                                    </div>

                                    {isAlreadyLinked ? (
                                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/20 px-2 py-1 rounded">
                                        <Check className="w-3.5 h-3.5" />
                                        Já Vinculado
                                      </span>
                                    ) : (
                                      <button
                                        onClick={() => handleAddClientToGroup(grupo, cliente)}
                                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-600 text-indigo-600 hover:text-white dark:bg-indigo-950/40 dark:text-indigo-400 dark:hover:bg-indigo-600 text-xs font-bold rounded-lg transition-colors border-0 cursor-pointer"
                                      >
                                        Vincular
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* Currently Linked */}
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-emerald-500" />
                            Lista de CNPJs Vinculados ({grupo.cnpjs?.length || 0})
                          </h3>

                          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                            {grupo.cnpjs?.length === 0 ? (
                              <div className="text-center py-12 text-slate-400">
                                <Link2 className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                                <p className="text-xs">Nenhum CNPJ vinculado a este grupo econômico ainda.</p>
                                <p className="text-[10px] text-slate-500 max-w-xs mx-auto mt-1">Busque filiais no painel esquerdo para associá-las.</p>
                              </div>
                            ) : (
                              grupo.cnpjs.map((c, idx) => {
                                // Double check if client exists in client database
                                const clientExistsInDb = clientes.some(cli => cli.cnpj === c.cnpj);

                                return (
                                  <div key={idx} className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50/50 dark:bg-slate-950/20 border border-slate-150 dark:border-slate-800/60 text-xs">
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex items-center gap-1.5">
                                        <div className="font-bold text-slate-800 dark:text-slate-200 truncate">{c.razaoSocial}</div>
                                        {!clientExistsInDb && (
                                          <span className="bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400 px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0">
                                            ⚠️ CNPJ Não Cadastrado
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-slate-400 font-mono">{formatCNPJ(c.cnpj)}</div>
                                      <div className="text-[10px] text-indigo-500 dark:text-indigo-400 font-medium bg-indigo-50/50 dark:bg-indigo-950/20 px-2 py-0.5 rounded-md inline-block">
                                        Vinculado desde {c.dataVinculacao || "Início"}
                                      </div>
                                    </div>

                                    <button
                                      onClick={() => handleRemoveCnpjFromGroup(grupo, c.cnpj)}
                                      className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-600 rounded-lg transition-colors border-0 bg-transparent cursor-pointer ml-3 shrink-0"
                                      title="Desvincular CNPJ"
                                    >
                                      <Unlink className="w-4 h-4" />
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>

                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* NEW/EDIT GROUP MODAL */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/30">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {editingGrupo ? "Editar Grupo Econômico" : "Novo Grupo Econômico"}
              </h2>
              <button 
                onClick={() => setIsGroupModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 border-0 bg-transparent cursor-pointer outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Nome do Grupo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Petrobras Distribuidora"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Observações / Detalhes
                </label>
                <textarea
                  placeholder="Ex: Agrupamento consolidado das filiais de abastecimento..."
                  value={groupNotes}
                  onChange={(e) => setGroupNotes(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsGroupModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400 text-sm font-bold bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors border-0 cursor-pointer shadow-sm"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-500">
              <div className="p-2 bg-rose-50 dark:bg-rose-950/30 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Excluir Grupo Econômico?</h3>
            </div>
            
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Tem certeza que deseja remover o grupo econômico <span className="font-bold">"{grupoToDelete?.nome}"</span>?
            </p>

            <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-400 space-y-1">
              <p className="font-bold text-slate-500 dark:text-slate-300">⚠️ Nota de Segurança:</p>
              <p>Nenhum dado fiscal de cliente ou registros de CT-e original sofrerá qualquer alteração física ou exclusão do banco de dados. Apenas o agrupamento visual em relatórios e dashboard será desfeito.</p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setGrupoToDelete(null);
                }}
                className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400 text-sm font-bold bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteGroup}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl transition-colors border-0 cursor-pointer shadow-sm"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BLOCKING VALIDATION MODAL */}
      {isAlertModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/40 text-amber-500 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">CNPJ Já Vinculado</h3>
            
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {alertMessage}
            </p>

            <button
              onClick={() => setIsAlertModalOpen(false)}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold rounded-xl transition-colors border-0 cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
