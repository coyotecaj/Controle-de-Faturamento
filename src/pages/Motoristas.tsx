import React, { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Search } from "lucide-react";
import { DriverCtesModal } from "../components/DriverCtesModal";

export function Motoristas() {
  const [motoristas, setMotoristas] = useState<{ id: number; nome: string; cm: string; placas_carretas: string; filial?: string; ativo: boolean }[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ nome: "", cm: "", placas_carretas: "", filial: "WORK-ES" });
  const [selectedDriverForModal, setSelectedDriverForModal] = useState<string>("");
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
  const [filiais, setFiliais] = useState<{ id: number; nome: string; ativo: number }[]>([]);

  useEffect(() => {
    fetchMotoristas();
    fetchFiliais();
  }, []);

  const fetchFiliais = () => {
    fetch("/api/filiais")
      .then((res) => res.json())
      .then((data) => {
        setFiliais(data);
        const active = data.filter((f: any) => f.ativo === 1);
        if (active.length > 0 && formData.filial === "WORK-ES") {
          // Keep WORK-ES if it exists, otherwise set to first active
          const hasWorkEs = active.some((f: any) => f.nome === "WORK-ES");
          if (!hasWorkEs) {
            setFormData((prev) => ({ ...prev, filial: active[0].nome }));
          }
        }
      })
      .catch(console.error);
  };

  const filteredMotoristas = motoristas.filter((m) => {
    const term = search.toLowerCase();
    return (
      m.nome.toLowerCase().includes(term) ||
      (m.cm && m.cm.toLowerCase().includes(term)) ||
      (m.placas_carretas && m.placas_carretas.toLowerCase().includes(term)) ||
      (m.filial && m.filial.toLowerCase().includes(term))
    );
  });

  const fetchMotoristas = () => {
    setLoading(true);
    fetch("/api/motoristas")
      .then((res) => res.json())
      .then((data) => {
        setMotoristas(data);
        setLoading(false);
      })
      .catch(console.error);
  };

  const handleSave = () => {
    if (!formData.nome) return;
    
    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `/api/motoristas/${editingId}` : "/api/motoristas";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Erro ao salvar motorista");
        setFormData({ nome: "", cm: "", placas_carretas: "", filial: "WORK-ES" });
        setEditingId(null);
        fetchMotoristas();
      })
      .catch((err) => alert(err.message));
  };

  const handleEdit = (m: any) => {
    setEditingId(m.id);
    setFormData({ nome: m.nome, cm: m.cm || "", placas_carretas: m.placas_carretas || "", filial: m.filial || "" });
  };

  const handleDelete = (id: number) => {
    fetch(`/api/motoristas/${id}`, { method: "DELETE" })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Erro ao excluir motorista");
        }
        setConfirmDeleteId(null);
        fetchMotoristas();
      })
      .catch((err) => alert(err.message));
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Motoristas</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Gerencie os motoristas da frota</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 mb-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">{editingId ? "Editar Motorista" : "Novo Motorista"}</h2>
        <div className="flex flex-col lg:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nome</label>
            <input
              type="text"
              value={formData.nome}
              onChange={(e) => setFormData({ ...formData, nome: e.target.value.toUpperCase() })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
              placeholder="Ex: SEBASTIAO REINALDO SOARES"
            />
          </div>
          <div className="w-full lg:w-48">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Filial</label>
            <select
              value={formData.filial}
              onChange={(e) => setFormData({ ...formData, filial: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900"
            >
              <option value="">Não Informada</option>
              {filiais.map((f) => (
                <option key={f.id} value={f.nome} disabled={f.ativo !== 1 && formData.filial !== f.nome}>
                  {f.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full lg:w-40">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">CM (Placa Tração)</label>
            <input
              type="text"
              value={formData.cm}
              onChange={(e) => setFormData({ ...formData, cm: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none uppercase"
              placeholder="Ex: SGJ6G09"
              maxLength={7}
            />
          </div>
          <div className="w-full lg:w-40">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Placa Carreta(s)</label>
            <input
              type="text"
              value={formData.placas_carretas}
              onChange={(e) => setFormData({ ...formData, placas_carretas: e.target.value.toUpperCase() })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none uppercase"
              placeholder="Ex: ABC1D23/XYZ9W87"
            />
          </div>
          <button
            onClick={handleSave}
            className="w-full lg:w-auto bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 h-10"
          >
            {editingId ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? "Atualizar" : "Adicionar"}
          </button>
          {editingId && (
            <button
              onClick={() => {
                setEditingId(null);
                setFormData({ nome: "", cm: "", placas_carretas: "", filial: "WORK-ES" });
              }}
              className="w-full lg:w-auto bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-200 transition-colors h-10"
            >
              Cancelar
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
        {/* Search Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/30 dark:bg-slate-800/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Pesquisar por nome ou placa (Placa Tração / Carreta)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-600 rounded-xl text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {filteredMotoristas.length} {filteredMotoristas.length === 1 ? "motorista encontrado" : "motoristas encontrados"}
          </div>
        </div>

        {/* Desktop View Table */}
        <div className="hidden md:block">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Nome</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Filial</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">CM</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Placa Carreta(s)</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500 dark:text-slate-400">
                    Carregando...
                  </td>
                </tr>
              ) : filteredMotoristas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500 dark:text-slate-400">
                    Nenhum motorista encontrado.
                  </td>
                </tr>
              ) : (
                filteredMotoristas.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    <td className="px-6 py-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDriverForModal(m.nome);
                          setIsDriverModalOpen(true);
                        }}
                        className="text-sm font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 underline underline-offset-4 cursor-pointer text-left bg-transparent border-0 p-0"
                        title={`Visualizar CT-es de ${m.nome}`}
                      >
                        {m.nome}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-150 dark:border-indigo-900 whitespace-nowrap">
                        {m.filial || "Não Informada"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold text-slate-600 dark:text-slate-300 font-mono bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded inline-block">{m.cm || "—"}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-slate-600 dark:text-slate-300">{m.placas_carretas || "—"}</div>
                    </td>
                    <td className="px-6 py-4 flex justify-end gap-2 text-right">
                      {confirmDeleteId === m.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-red-600 font-bold mr-2">Confirmar?</span>
                          <button
                            onClick={() => handleDelete(m.id)}
                            className="bg-red-500 text-white px-3 py-1.5 text-xs font-bold rounded hover:bg-red-600 transition-colors cursor-pointer"
                          >
                            Sim
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="bg-slate-200 text-slate-700 dark:text-slate-300 px-3 py-1.5 text-xs font-bold rounded hover:bg-slate-300 transition-colors cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => handleEdit(m)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-indigo-505/10 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(m.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 dark:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View Cards */}
        <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-sm">
              Carregando...
            </div>
          ) : filteredMotoristas.length === 0 ? (
            <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-sm">
              Nenhum motorista encontrado.
            </div>
          ) : (
            filteredMotoristas.map((m) => (
              <div key={m.id} className="p-4 flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-sm font-extrabold leading-tight">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDriverForModal(m.nome);
                          setIsDriverModalOpen(true);
                        }}
                        className="text-sm font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 underline underline-offset-4 cursor-pointer text-left bg-transparent border-0 p-0"
                        title={`Visualizar CT-es de ${m.nome}`}
                      >
                        {m.nome}
                      </button>
                    </h4>
                  </div>
                  <div className="flex gap-1">
                    {confirmDeleteId === m.id ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-red-600 font-extrabold uppercase shrink-0">Confirmar?</span>
                        <button
                          onClick={() => handleDelete(m.id)}
                          className="bg-red-500 text-white px-2 py-1 text-[10px] font-black rounded-lg hover:bg-red-600 cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="bg-slate-150 bg-slate-200 text-slate-700 dark:text-slate-300 px-2 py-1 text-[10px] font-black rounded-lg hover:bg-slate-300 cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleEdit(m)}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-indigo-500/10 rounded-lg cursor-pointer"
                          title="Editar"
                        >
                          <Edit2 className="w-4.5 h-4.5 w-4.5" style={{ width: "16px", height: "16px" }} />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(m.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 dark:bg-red-505/10 rounded-lg cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 className="w-4.5 h-4.5 w-4.5" style={{ width: "16px", height: "16px" }} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Filial</span>
                    <span className="font-extrabold text-indigo-600 dark:text-indigo-400 block mt-0.5">
                      {m.filial || "Não Informada"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">CM Tracao</span>
                    <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-700 dark:text-slate-300 inline-block font-extrabold mt-0.5">
                      {m.cm || "—"}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Placa Carreta(s)</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 block mt-0.5 whitespace-normal break-all">
                      {m.placas_carretas || "—"}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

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
