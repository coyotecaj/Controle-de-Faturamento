import React, { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Search, X, Check, CheckCircle2, XCircle } from "lucide-react";
import { formatCNPJ } from "../lib/utils";

interface Contato {
  id?: number;
  nome: string;
  email: string;
}

interface RegraPersonalizada {
  inicio: string;
  fim: string;
  vencimento: string;
  referencia_mes?: string;
}

interface Cliente {
  id: number;
  razao_social: string;
  cnpj: string;
  filial: string;
  ativo: number;
  tipo_vencimento?: string;
  dias_vencimento?: number;
  quinzena_dia_15?: number;
  quinzena_dia_31?: number;
  personalizado_inicio?: number;
  personalizado_fim?: number;
  personalizado_vencimento?: number;
  regras_personalizadas?: string;
  pagamento_quinzenal?: number;
  vencimento_igual_previsao?: number;
  contatos: Contato[];
}

export function Clientes() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);

  // Form State
  const [razaoSocial, setRazaoSocial] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [filial, setFilial] = useState("");
  const [tipoVencimento, setTipoVencimento] = useState("DIAS");
  const [diasVencimento, setDiasVencimento] = useState("");
  const [quinzenaDia15, setQuinzenaDia15] = useState("");
  const [quinzenaDia31, setQuinzenaDia31] = useState("");
  const [personalizadoInicio, setPersonalizadoInicio] = useState("");
  const [personalizadoFim, setPersonalizadoFim] = useState("");
  const [personalizadoVencimento, setPersonalizadoVencimento] = useState("");
  const [regrasPersonalizadas, setRegrasPersonalizadas] = useState<RegraPersonalizada[]>([]);
  const [pagamentoQuinzenal, setPagamentoQuinzenal] = useState(false);
  const [vencimentoIgualPrevisao, setVencimentoIgualPrevisao] = useState(false);
  const [ativo, setAtivo] = useState(1);
  const [contatos, setContatos] = useState<Contato[]>([]);

  const [clienteToDelete, setClienteToDelete] = useState<Cliente | null>(null);

  useEffect(() => {
    fetchClientes();
  }, []);

  const fetchClientes = async () => {
    try {
      const res = await fetch("/api/clientes");
      const data = await res.json();
      setClientes(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenModal = (cliente?: Cliente) => {
    if (cliente) {
      setEditingCliente(cliente);
      setRazaoSocial(cliente.razao_social);
      setCnpj(cliente.cnpj || "");
      setFilial(cliente.filial || "");
      setTipoVencimento(cliente.tipo_vencimento || "DIAS");
      setDiasVencimento(cliente.dias_vencimento ? cliente.dias_vencimento.toString() : "");
      setQuinzenaDia15(cliente.quinzena_dia_15 ? cliente.quinzena_dia_15.toString() : "");
      setQuinzenaDia31(cliente.quinzena_dia_31 ? cliente.quinzena_dia_31.toString() : "");
      setPersonalizadoInicio(cliente.personalizado_inicio ? cliente.personalizado_inicio.toString() : "");
      setPersonalizadoFim(cliente.personalizado_fim ? cliente.personalizado_fim.toString() : "");
      setPersonalizadoVencimento(cliente.personalizado_vencimento ? cliente.personalizado_vencimento.toString() : "");
      setPagamentoQuinzenal(cliente.pagamento_quinzenal === 1);
      setVencimentoIgualPrevisao(cliente.vencimento_igual_previsao === 1);
      setAtivo(cliente.ativo);
      setContatos(cliente.contatos || []);

      let loadedRules: RegraPersonalizada[] = [];
      if (cliente.regras_personalizadas) {
        try {
          const parsed = typeof cliente.regras_personalizadas === "string"
            ? JSON.parse(cliente.regras_personalizadas)
            : cliente.regras_personalizadas;
          if (Array.isArray(parsed)) {
            loadedRules = parsed.map((r: any) => ({
              inicio: (r.inicio || r.personalizado_inicio || "").toString(),
              fim: (r.fim || r.personalizado_fim || "").toString(),
              vencimento: (r.vencimento || r.personalizado_vencimento || "").toString(),
              referencia_mes: r.referencia_mes || "mes_seguinte",
            }));
          }
        } catch (e) {
          console.error(e);
        }
      }
      if (loadedRules.length === 0 && cliente.personalizado_inicio && cliente.personalizado_vencimento) {
        loadedRules = [{
          inicio: cliente.personalizado_inicio.toString(),
          fim: (cliente.personalizado_fim || "").toString(),
          vencimento: cliente.personalizado_vencimento.toString(),
          referencia_mes: "mes_seguinte"
        }];
      }
      setRegrasPersonalizadas(loadedRules);
    } else {
      setEditingCliente(null);
      setRazaoSocial("");
      setCnpj("");
      setFilial("");
      setTipoVencimento("DIAS");
      setDiasVencimento("");
      setQuinzenaDia15("");
      setQuinzenaDia31("");
      setPersonalizadoInicio("");
      setPersonalizadoFim("");
      setPersonalizadoVencimento("");
      setPagamentoQuinzenal(false);
      setVencimentoIgualPrevisao(false);
      setAtivo(1);
      setContatos([]);
      setRegrasPersonalizadas([]);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingCliente(null);
  };

   const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      razao_social: razaoSocial,
      cnpj,
      filial,
      tipo_vencimento: tipoVencimento,
      dias_vencimento: diasVencimento ? parseInt(diasVencimento) : null,
      quinzena_dia_15: quinzenaDia15 ? parseInt(quinzenaDia15) : null,
      quinzena_dia_31: quinzenaDia31 ? parseInt(quinzenaDia31) : null,
      personalizado_inicio: regrasPersonalizadas.length > 0 && regrasPersonalizadas[0].inicio ? parseInt(regrasPersonalizadas[0].inicio) : null,
      personalizado_fim: regrasPersonalizadas.length > 0 && regrasPersonalizadas[0].fim ? parseInt(regrasPersonalizadas[0].fim) : null,
      personalizado_vencimento: regrasPersonalizadas.length > 0 && regrasPersonalizadas[0].vencimento ? parseInt(regrasPersonalizadas[0].vencimento) : null,
      regras_personalizadas: regrasPersonalizadas
        .filter(r => r.inicio && r.vencimento)
        .map(r => ({
          inicio: parseInt(r.inicio),
          fim: parseInt(r.fim),
          vencimento: parseInt(r.vencimento),
          referencia_mes: r.referencia_mes || 'mes_seguinte'
        })),
      pagamento_quinzenal: pagamentoQuinzenal,
      vencimento_igual_previsao: vencimentoIgualPrevisao,
      ativo,
      contatos
    };

    try {
      if (editingCliente) {
        await fetch(`/api/clientes/${editingCliente.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch(`/api/clientes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      fetchClientes();
      handleCloseModal();
    } catch (err) {
      console.error(err);
      alert("Erro ao salvar cliente.");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!clienteToDelete) return;
    try {
      await fetch(`/api/clientes/${clienteToDelete.id}`, { method: "DELETE" });
      fetchClientes();
      setClienteToDelete(null);
    } catch (err) {
      console.error(err);
      alert("Erro ao excluir cliente.");
    }
  };

  const renderRegraVencimento = (cliente: Cliente) => {
    const tipo = cliente.tipo_vencimento || "DIAS";
    if (tipo === "DIAS") {
      return (
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          Faturamento + {cliente.dias_vencimento || 0} dias
        </span>
      );
    }
    if (tipo === "QUINZENA") {
      return (
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          Quinzena (Dia 15: {cliente.quinzena_dia_15 || "-"}, Dia 31: {cliente.quinzena_dia_31 || "-"})
        </span>
      );
    }
    if (tipo === "DESCARGA") {
      return <span className="font-semibold text-slate-700 dark:text-slate-300">Descarga</span>;
    }
    if (tipo === "PERSONALIZADO") {
      let rules: any[] = [];
      if (cliente.regras_personalizadas) {
        try {
          rules = typeof cliente.regras_personalizadas === "string"
            ? JSON.parse(cliente.regras_personalizadas)
            : cliente.regras_personalizadas;
        } catch (e) {
          // ignore
        }
      }
      if (!Array.isArray(rules) || rules.length === 0) {
        if (cliente.personalizado_inicio && cliente.personalizado_vencimento) {
          rules = [{
            inicio: cliente.personalizado_inicio,
            fim: cliente.personalizado_fim,
            vencimento: cliente.personalizado_vencimento
          }];
        }
      }

      if (rules.length === 0) {
        return <span className="text-slate-400">Sem regras</span>;
      }

      return (
        <div className="flex flex-col gap-1">
          {rules.map((r: any, i: number) => {
            let refText = "do mês seguinte";
            if (r.referencia_mes === "mesmo_mes") {
              refText = "do mesmo mês";
            } else if (r.referencia_mes === "mes_fim_intervalo") {
              refText = "do mesmo mês do dia fim";
            }
            return (
              <span key={i} className="text-slate-600 dark:text-slate-300">
                De {r.inicio}º à {r.fim} - Pagamento dia {r.vencimento} {refText}
              </span>
            );
          })}
        </div>
      );
    }
    return "-";
  };

  const filteredClientes = clientes.filter(c => 
    c.razao_social.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (c.cnpj && c.cnpj.includes(searchTerm)) ||
    (c.filial && c.filial.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Clientes
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
            Gerencie as transportadoras e clientes do sistema.
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="inline-flex items-center justify-center bg-indigo-600 px-4 py-2 text-sm font-bold text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Novo Cliente
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex items-center mb-6 max-w-sm relative">
          <Search className="h-5 w-5 absolute left-3 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por razão social ou CNPJ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Razão Social</th>
                <th className="px-6 py-4">CNPJ</th>
                <th className="px-6 py-4">Filial</th>
                <th className="px-6 py-4">Regra de Vencimento</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredClientes.length > 0 ? (
                filteredClientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    <td className="px-6 py-4">
                      {cliente.ativo ? (
                        <span className="inline-flex items-center px-2 py-1 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold rounded-lg">
                          <CheckCircle2 className="h-4 w-4 mr-1" /> Ativo
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold rounded-lg">
                          <XCircle className="h-4 w-4 mr-1" /> Inativo
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">
                      {cliente.razao_social}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-medium font-mono text-xs">
                      {cliente.cnpj ? formatCNPJ(cliente.cnpj) : "-"}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-medium">
                      {cliente.filial || "-"}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-medium text-xs">
                      {renderRegraVencimento(cliente)}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenModal(cliente)}
                        className="inline-flex items-center p-2 text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 rounded-lg transition-colors cursor-pointer"
                        title="Editar"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setClienteToDelete(cliente)}
                        className="inline-flex items-center p-2 text-red-600 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-lg transition-colors cursor-pointer"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500 dark:text-slate-400 font-medium">
                    Nenhum cliente encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View Cards */}
        <div className="block md:hidden space-y-4">
          {filteredClientes.length === 0 ? (
            <div className="text-center text-slate-500 dark:text-slate-400 py-8 text-sm font-medium">
              Nenhum cliente encontrado.
            </div>
          ) : (
            filteredClientes.map((cliente) => (
              <div
                key={cliente.id}
                className="p-5 bg-slate-50/55 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/60 flex flex-col gap-3 shadow-sm hover:border-indigo-200 dark:hover:border-indigo-900 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="min-w-0 pr-2">
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-tight break-words">
                      {cliente.razao_social}
                    </h4>
                  </div>
                  {cliente.ativo ? (
                    <span className="inline-flex items-center px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-450 text-[10px] font-black rounded-lg uppercase tracking-wider shrink-0">
                      Ativo
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-black rounded-lg uppercase tracking-wider shrink-0">
                      Inativo
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">CNPJ</span>
                    <span className="font-mono text-slate-800 dark:text-slate-250 font-extrabold block mt-0.5">
                      {cliente.cnpj ? formatCNPJ(cliente.cnpj) : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Filial</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block mt-0.5">
                      {cliente.filial || "-"}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 flex flex-col gap-2">
                  <div className="text-xs">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">
                      Regra de Vencimento
                    </span>
                    {renderRegraVencimento(cliente)}
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100/50 dark:border-slate-800/45">
                    <button
                      onClick={() => handleOpenModal(cliente)}
                      className="inline-flex items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 px-3.5 py-2 text-xs font-black text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => setClienteToDelete(cliente)}
                      className="inline-flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/80 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 transition-colors cursor-pointer animate-none"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {clienteToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 w-full max-w-md shadow-xl">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-4 flex items-center">
              <Trash2 className="w-5 h-5 mr-2 text-red-500" />
              Excluir Cliente
            </h2>
            <p className="text-slate-600 dark:text-slate-300 mb-8">
              Tem certeza que deseja excluir o cliente <span className="font-bold">{clienteToDelete.razao_social}</span>? Esta ação não poderá ser desfeita.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setClienteToDelete(null)}
                className="px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="px-5 py-2.5 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-700 hover:shadow-lg hover:shadow-red-500/20 transition-all border border-red-500"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 w-full max-w-2xl shadow-xl my-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {editingCliente ? "Editar Cliente" : "Novo Cliente"}
              </h2>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 dark:text-slate-300 transition-colors p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Razão Social <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={razaoSocial}
                    onChange={(e) => setRazaoSocial(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    CNPJ
                  </label>
                  <input
                    type="text"
                    value={cnpj}
                    onChange={(e) => setCnpj(e.target.value)}
                    placeholder="Somente números"
                    className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Filial
                  </label>
                  <input
                    type="text"
                    value={filial}
                    onChange={(e) => setFilial(e.target.value)}
                    placeholder="Ex: Matriz, SP, RJ..."
                    className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Tipo de Vencimento
                  </label>
                  <select
                    value={tipoVencimento}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTipoVencimento(val);
                      if (val === "QUINZENA") {
                        setPagamentoQuinzenal(true);
                      }
                    }}
                    className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                  >
                    <option value="DIAS">Dias Corridos</option>
                    <option value="QUINZENA">Quinzena</option>
                    <option value="DESCARGA">Descarga</option>
                    <option value="PERSONALIZADO">Personalizado</option>
                  </select>
                </div>

                {tipoVencimento === 'PERSONALIZADO' && (
                  <div className="md:col-span-2 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="flex items-center justify-between mb-4 border-b border-slate-200/60 dark:border-slate-700/60 pb-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Intervalos de Regras Personalizadas</h4>
                        <p className="text-xs text-slate-500">Defina os intervalos de emissão de CT-e, seus respectivos dias de pagamento e mês de vencimento de referência.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRegrasPersonalizadas([...regrasPersonalizadas, { inicio: "", fim: "", vencimento: "", referencia_mes: "mes_seguinte" }])}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Adicionar Intervalo
                      </button>
                    </div>

                    {regrasPersonalizadas.length === 0 ? (
                      <div className="text-center py-6">
                        <p className="text-sm text-slate-400 dark:text-slate-500">Nenhum intervalo configurado. Clique no botão acima para adicionar regras.</p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {regrasPersonalizadas.map((regra, index) => (
                          <div key={index} className="flex flex-wrap md:flex-nowrap items-end gap-3 p-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-xl relative group">
                            <div className="w-full md:w-[15%]">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                De (Dia)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="31"
                                required
                                value={regra.inicio}
                                onChange={(e) => {
                                  const updated = [...regrasPersonalizadas];
                                  updated[index].inicio = e.target.value;
                                  setRegrasPersonalizadas(updated);
                                }}
                                placeholder="Dia"
                                className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900 dark:text-slate-100 text-sm"
                              />
                            </div>

                            <div className="w-full md:w-[15%]">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                Até (Dia)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="31"
                                required
                                value={regra.fim}
                                onChange={(e) => {
                                  const updated = [...regrasPersonalizadas];
                                  updated[index].fim = e.target.value;
                                  setRegrasPersonalizadas(updated);
                                }}
                                placeholder="Dia"
                                className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900 dark:text-slate-100 text-sm"
                              />
                            </div>

                            <div className="w-full md:w-[20%]">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                Dia Vencimento
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="31"
                                required
                                value={regra.vencimento}
                                onChange={(e) => {
                                  const updated = [...regrasPersonalizadas];
                                  updated[index].vencimento = e.target.value;
                                  setRegrasPersonalizadas(updated);
                                }}
                                placeholder="Dia"
                                className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900 dark:text-slate-100 text-sm"
                              />
                            </div>

                            <div className="w-full md:w-[45%]">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                Referência Mês
                              </label>
                              <select
                                value={regra.referencia_mes || "mes_seguinte"}
                                onChange={(e) => {
                                  const updated = [...regrasPersonalizadas];
                                  updated[index].referencia_mes = e.target.value;
                                  setRegrasPersonalizadas(updated);
                                }}
                                className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900 dark:text-slate-100 text-sm bg-white dark:bg-slate-900"
                              >
                                <option value="mes_seguinte">Mês seguinte à emissão</option>
                                <option value="mesmo_mes">Mesmo mês da emissão</option>
                                <option value="mes_fim_intervalo">Mesmo mês do dia fim (conforme fim intervalo)</option>
                              </select>
                            </div>

                            <div className="w-auto pb-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = regrasPersonalizadas.filter((_, i) => i !== index);
                                  setRegrasPersonalizadas(updated);
                                }}
                                className="p-2 text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer"
                                title="Remover intervalo"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tipoVencimento === 'DIAS' && (
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Dias p/ Vencimento (Faturamento)
                    </label>
                    <input
                      type="number"
                      value={diasVencimento}
                      onChange={(e) => setDiasVencimento(e.target.value)}
                      placeholder="Ex: 8"
                      className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                    />
                  </div>
                )}

                {tipoVencimento === 'QUINZENA' && (
                  <>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                        Pagamento Emissão (01 a 15)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={quinzenaDia15}
                        onChange={(e) => setQuinzenaDia15(e.target.value)}
                        placeholder="Dia (Ex: 05)"
                        className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                        Pagamento Emissão (16 a 31)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={quinzenaDia31}
                        onChange={(e) => setQuinzenaDia31(e.target.value)}
                        placeholder="Dia (Ex: 20)"
                        className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                      />
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-3 md:col-span-2 border-t border-slate-100 dark:border-slate-800/80 pt-4 mt-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="pagamentoQuinzenalCheck"
                      checked={pagamentoQuinzenal}
                      onChange={(e) => setPagamentoQuinzenal(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <label htmlFor="pagamentoQuinzenalCheck" className="text-sm font-semibold leading-none cursor-pointer text-slate-700 dark:text-slate-300">
                      Cliente possui faturamento quinzenal (exceção na previsão de recebimento)
                    </label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="vencimentoIgualPrevisaoCheck"
                      checked={vencimentoIgualPrevisao}
                      onChange={(e) => setVencimentoIgualPrevisao(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <label htmlFor="vencimentoIgualPrevisaoCheck" className="text-sm font-bold leading-none cursor-pointer text-slate-700 dark:text-indigo-600 dark:text-indigo-400">
                      Marcar vencimento igual à previsão de pagamento (recebimento)
                    </label>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ativo === 1}
                      onChange={(e) => setAtivo(e.target.checked ? 1 : 0)}
                      className="w-5 h-5 text-indigo-600 rounded border-slate-300 dark:border-slate-600 focus:ring-indigo-500 transition-colors"
                    />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Cliente Ativo
                    </span>
                  </label>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Contatos</h3>
                  <button
                    type="button"
                    onClick={() => setContatos([...contatos, { nome: "", email: "" }])}
                    className="text-indigo-600 text-sm font-bold hover:text-indigo-700"
                  >
                    + Adicionar Contato
                  </button>
                </div>
                
                {contatos.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium italic">
                    Nenhum contato adicionado.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {contatos.map((contato, index) => (
                      <div key={index} className="flex gap-4 items-start">
                        <div className="flex-1">
                          <input
                            type="text"
                            placeholder="Nome"
                            value={contato.nome}
                            onChange={(e) => {
                              const newContatos = [...contatos];
                              newContatos[index].nome = e.target.value;
                              setContatos(newContatos);
                            }}
                            className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                          />
                        </div>
                        <div className="flex-1">
                          <input
                            type="email"
                            placeholder="Email"
                            value={contato.email}
                            onChange={(e) => {
                              const newContatos = [...contatos];
                              newContatos[index].email = e.target.value;
                              setContatos(newContatos);
                            }}
                            className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-900 dark:text-slate-100 text-sm"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const newContatos = [...contatos];
                            newContatos.splice(index, 1);
                            setContatos(newContatos);
                          }}
                          className="p-2 text-slate-400 hover:text-red-500 bg-slate-50 dark:bg-slate-800/50 hover:bg-red-50 dark:hover:bg-red-500/10 dark:bg-red-500/10 rounded-lg transition-colors mt-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-slate-700 pt-6 mt-6">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-6 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors text-sm inline-flex items-center"
                >
                  <Check className="w-4 h-4 mr-2" />
                  Salvar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
