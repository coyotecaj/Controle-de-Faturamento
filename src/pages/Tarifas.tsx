import React, { useState, useEffect } from "react";
import { NumericFormat } from "react-number-format";
import { 
  Search, 
  Filter, 
  Plus, 
  ArrowRight, 
  Settings2, 
  Calculator, 
  Edit2, 
  Trash2, 
  X, 
  Check, 
  AlertCircle, 
  RefreshCw,
  Info
} from "lucide-react";
import { formatCurrency } from "../lib/utils";

interface Tarifa {
  id: number;
  versao: string;
  origem_codigo: string;
  origem_municipio: string;
  destino_codigo: string;
  destino_sigla: string;
  tarifa: number;
  estado_de: string;
  estado_para: string;
  tipo_operacao: string;
  vigente: boolean | number;
}

export function Tarifas() {
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterVersao, setFilterVersao] = useState("all");
  const [filterVigente, setFilterVigente] = useState("all");
  const [filterStateFrom, setFilterStateFrom] = useState("all");
  const [filterStateTo, setFilterStateTo] = useState("all");
  const [showFilters, setShowFilters] = useState(false);

  // Modal State for Tariff Create & Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"create" | "edit">("create");
  const [selectedTarifa, setSelectedTarifa] = useState<Tarifa | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Form State for Tarifa
  const [formVersao, setFormVersao] = useState("01.2026");
  const [formOrigemCodigo, setFormOrigemCodigo] = useState("");
  const [formOrigemMunicipio, setFormOrigemMunicipio] = useState("");
  const [formDestinoCodigo, setFormDestinoCodigo] = useState("");
  const [formDestinoSigla, setFormDestinoSigla] = useState("");
  const [formTarifa, setFormTarifa] = useState("");
  const [formEstadoDe, setFormEstadoDe] = useState("");
  const [formEstadoPara, setFormEstadoPara] = useState("");
  const [formTipoOperacao, setFormTipoOperacao] = useState("Carga Geral");
  const [formVigente, setFormVigente] = useState(true);

  // Delete State
  const [tarifaToDelete, setTarifaToDelete] = useState<Tarifa | null>(null);

  // ICMS Simulator State
  const [isIcmsModalOpen, setIsIcmsModalOpen] = useState(false);
  const [simSelectedRouteId, setSimSelectedRouteId] = useState<string>("");
  const [simTarifa, setSimTarifa] = useState("");
  const [simQuantidade, setSimQuantidade] = useState("10");
  const [simAliquota, setSimAliquota] = useState("12");
  const [simCalculoType, setSimCalculoType] = useState<"dentro" | "fora">("dentro");

  const [saving, setSaving] = useState(false);

  const fetchTarifas = () => {
    setLoading(true);
    fetch("/api/tarifas")
      .then((res) => res.json())
      .then((d) => {
        setTarifas(d);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTarifas();
  }, []);

  const openCreateModal = () => {
    setModalType("create");
    setSelectedTarifa(null);
    setFormVersao("01.2026");
    setFormOrigemCodigo("3550308"); // default SP code
    setFormOrigemMunicipio("");
    setFormDestinoCodigo("");
    setFormDestinoSigla("");
    setFormTarifa("");
    setFormEstadoDe("SP");
    setFormEstadoPara("");
    setFormTipoOperacao("Carga Geral");
    setFormVigente(true);
    setErrorMessage("");
    setIsModalOpen(true);
  };

  const openEditModal = (tarifa: Tarifa) => {
    setModalType("edit");
    setSelectedTarifa(tarifa);
    setFormVersao(tarifa.versao || "01.2026");
    setFormOrigemCodigo(tarifa.origem_codigo || "");
    setFormOrigemMunicipio(tarifa.origem_municipio || "");
    setFormDestinoCodigo(tarifa.destino_codigo || "");
    setFormDestinoSigla(tarifa.destino_sigla || "");
    setFormTarifa(String(tarifa.tarifa || ""));
    setFormEstadoDe(tarifa.estado_de || "");
    setFormEstadoPara(tarifa.estado_para || "");
    setFormTipoOperacao(tarifa.tipo_operacao || "Carga Geral");
    setFormVigente(tarifa.vigente === 1 || tarifa.vigente === true);
    setErrorMessage("");
    setIsModalOpen(true);
  };

  const uuidLike = () => Math.floor(Math.random() * 900000 + 100000);

  const handleSaveTarifa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formOrigemMunicipio || !formDestinoSigla || !formTarifa) {
      setErrorMessage("Preencha todos os campos obrigatórios (*).");
      return;
    }

    const payload = {
      versao: formVersao,
      origem_codigo: formOrigemCodigo || String(uuidLike()),
      origem_municipio: formOrigemMunicipio.trim(),
      destino_codigo: formDestinoCodigo || String(uuidLike() + 1),
      destino_sigla: formDestinoSigla.trim(),
      tarifa: parseFloat(formTarifa),
      estado_de: formEstadoDe.trim().toUpperCase(),
      estado_para: formEstadoPara.trim().toUpperCase(),
      tipo_operacao: formTipoOperacao,
      vigente: formVigente ? 1 : 0,
    };

    if (isNaN(payload.tarifa) || payload.tarifa <= 0) {
      setErrorMessage("O valor da tarifa deve ser um número positivo.");
      return;
    }

    setSaving(true);
    try {
      let response;
      if (modalType === "create") {
        response = await fetch("/api/tarifas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`/api/tarifas/${selectedTarifa?.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const result = await response.json();
      if (response.ok) {
        setIsModalOpen(false);
        fetchTarifas();
      } else {
        setErrorMessage(result.error || "Erro ao salvar tarifa.");
      }
    } catch (err: any) {
      setErrorMessage("Erro de rede ao conectar com o servidor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTarifa = async () => {
    if (!tarifaToDelete) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/tarifas/${tarifaToDelete.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setTarifaToDelete(null);
        fetchTarifas();
      } else {
        alert("Erro ao excluir tarifa.");
      }
    } catch (error) {
      alert("Erro de conexão ao excluir tarifa.");
    } finally {
      setSaving(false);
    }
  };

  // Filter tariffs based on search terms and select values
  const filteredTarifas = tarifas.filter((t) => {
    const matchesSearch =
      t.origem_municipio?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.destino_sigla?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.tipo_operacao?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.estado_de?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.estado_para?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesVersao = filterVersao === "all" || t.versao === filterVersao;

    const isVigente = t.vigente === 1 || t.vigente === true;
    const matchesVigente =
      filterVigente === "all" ||
      (filterVigente === "sim" && isVigente) ||
      (filterVigente === "nao" && !isVigente);

    const matchesStateFrom = filterStateFrom === "all" || t.estado_de === filterStateFrom;
    const matchesStateTo = filterStateTo === "all" || t.estado_para === filterStateTo;

    return matchesSearch && matchesVersao && matchesVigente && matchesStateFrom && matchesStateTo;
  });

  // Unique lists for the filter options
  const versoesDisponiveis = Array.from(new Set(tarifas.map((t) => t.versao || ""))).filter(Boolean);
  const estadosOrigem = Array.from(new Set(tarifas.map((t) => t.estado_de || ""))).filter(Boolean).sort();
  const estadosDestino = Array.from(new Set(tarifas.map((t) => t.estado_para || ""))).filter(Boolean).sort();

  // ICMS Calculations
  const calcBaseFrete = (parseFloat(simTarifa) || 0) * (parseFloat(simQuantidade) || 0);
  const aliquotaDec = (parseFloat(simAliquota) || 0) / 100;

  let simulatedIcms = 0;
  let simulatedBaseIcms = 0;
  let simulatedLiquido = 0;
  let simulatedGrossedFreight = 0; // Gross profit recommendation

  if (simCalculoType === "dentro") {
    // Under Brazilian standard (por dentro)
    // base = original_freight / (1 - rate)
    simulatedBaseIcms = aliquotaDec < 1 ? calcBaseFrete / (1 - aliquotaDec) : calcBaseFrete;
    simulatedIcms = simulatedBaseIcms * aliquotaDec;
    simulatedLiquido = calcBaseFrete; // Liquid received is exactly original freight
    simulatedGrossedFreight = simulatedBaseIcms;
  } else {
    // Por fora (traditional)
    simulatedBaseIcms = calcBaseFrete;
    simulatedIcms = calcBaseFrete * aliquotaDec;
    simulatedLiquido = calcBaseFrete - simulatedIcms;
    // How much would they need to charge to keep the calculated base clean?
    simulatedGrossedFreight = aliquotaDec < 1 ? calcBaseFrete / (1 - aliquotaDec) : calcBaseFrete;
  }

  // Handle route select in ICMS simulator
  const handleSimRouteSelect = (routeIdStr: string) => {
    setSimSelectedRouteId(routeIdStr);
    if (!routeIdStr) {
      setSimTarifa("");
      return;
    }
    const selectedRoute = tarifas.find((t) => String(t.id) === routeIdStr);
    if (selectedRoute) {
      setSimTarifa(String(selectedRoute.tarifa));
      if (selectedRoute.estado_para) {
        // Guess rate based on typical Brazilian interstate rules
        // SP to others: 12% is very typical, Norte/Nordeste 7%
        if (selectedRoute.estado_de === "SP") {
          const norteNordesteCentro = ["BA", "PE", "CE", "MA", "GO", "MT", "MS", "DF", "AM", "PA", "TO", "AL", "PB", "RN", "SE", "PI", "RO", "AC", "AP", "RR"];
          if (norteNordesteCentro.includes(selectedRoute.estado_para)) {
            setSimAliquota("7");
          } else {
            setSimAliquota("12");
          }
        } else if (selectedRoute.estado_de === selectedRoute.estado_para) {
          // Internal operations are usually higher (17% - 19.5%)
          setSimAliquota("18");
        } else {
          setSimAliquota("12");
        }
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-355">
      <div className="sm:flex sm:items-center sm:justify-between py-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
            Tabela de Tarifas (BR)
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
            Gerenciamento de fretes por rotas, versões de tabela e simulação automatizada de ICMS.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex flex-wrap gap-2.5">
          <button
            onClick={() => setIsIcmsModalOpen(true)}
            type="button"
            className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Calculator className="-ml-1 mr-2 h-5 w-5 text-indigo-550 shrink-0" />
            Simulador ICMS
          </button>
          <button
            onClick={openCreateModal}
            type="button"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer border-0"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5 shrink-0" />
            Nova Tarifa
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Stats Cards */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-1.5">
              <Settings2 className="h-5 w-5 text-indigo-550 shrink-0" /> Informações
            </h3>
            <div className="space-y-4">
              <div className="p-4 bg-indigo-50 dark:bg-indigo-500/10 rounded-2xl border border-indigo-100 dark:border-indigo-500/20">
                <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-1">Rotas Cadastradas</p>
                <p className="text-2xl font-black text-indigo-900 dark:text-indigo-200">{tarifas.length}</p>
              </div>
              <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl border border-emerald-100 dark:border-emerald-500/20">
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1">Rotas Vigentes</p>
                <p className="text-xl font-black text-emerald-900 dark:text-emerald-250">
                  {tarifas.filter((t) => t.vigente === 1 || t.vigente === true).length}
                </p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-150 dark:border-slate-700/50">
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Versões Ativas</p>
                <p className="text-lg font-bold text-slate-800 dark:text-slate-300">
                  {versoesDisponiveis.length > 0 ? versoesDisponiveis.join(", ") : "BR 01.2026"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Main Tariff Box */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 p-8 shadow-sm rounded-3xl border border-slate-200 dark:border-slate-700">
          <div className="flex flex-col gap-4 mb-6">
            <div className="flex flex-col sm:flex-row justify-between gap-4">
              <div className="relative flex-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                  <Search className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="text"
                  name="search"
                  id="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="block w-full rounded-2xl border-slate-200 dark:border-slate-700 pl-11 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm h-12 border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 font-medium transition-colors outline-none"
                  placeholder="Buscar por UF (ex: SP), Cidade Origem, Destino, Operação..."
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`inline-flex items-center rounded-xl border px-4 py-2 text-sm font-bold transition-colors cursor-pointer h-12 ${
                    showFilters 
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-500/20 dark:border-indigo-500/35 dark:text-indigo-400" 
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm"
                  }`}
                >
                  <Filter className="mr-2 h-4 w-4 shrink-0" />
                  Visualizar Filtros
                </button>
              </div>
            </div>

            {/* Advanced Filters Drawer */}
            {showFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-150 dark:border-slate-800/60 animate-in slide-in-from-top-3 duration-200">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Versão</label>
                  <select
                    value={filterVersao}
                    onChange={(e) => setFilterVersao(e.target.value)}
                    className="w-full text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">Todas as Versões</option>
                    {versoesDisponiveis.map((v) => (
                      <option key={v} value={v}>
                        Tabela {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">UF Origem</label>
                  <select
                    value={filterStateFrom}
                    onChange={(e) => setFilterStateFrom(e.target.value)}
                    className="w-full text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">Todos os Estados</option>
                    {estadosOrigem.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">UF Destino</label>
                  <select
                    value={filterStateTo}
                    onChange={(e) => setFilterStateTo(e.target.value)}
                    className="w-full text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">Todos os Estados</option>
                    {estadosDestino.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Situação</label>
                  <select
                    value={filterVigente}
                    onChange={(e) => setFilterVigente(e.target.value)}
                    className="w-full text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">Ver todas</option>
                    <option value="sim">Apenas Vigentes</option>
                    <option value="nao">Apenas Inativas</option>
                  </select>
                </div>
              </div>
            )}
             <div>
            {loading ? (
              <div className="py-24 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 flex flex-col justify-center items-center gap-3">
                <RefreshCw className="h-8 w-8 text-indigo-500 animate-spin" />
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Buscando tarifas do sistema...</p>
              </div>
            ) : (
              <>
                {/* Desktop View Table */}
                <div className="hidden md:block overflow-x-auto ring-1 ring-slate-100 dark:ring-slate-750 rounded-2xl bg-white dark:bg-slate-900">
                  <table className="min-w-full divide-y divide-slate-100 dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-800/50">
                      <tr>
                        <th scope="col" className="py-4 pl-6 pr-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          Rota (Origem &rarr; Destino)
                        </th>
                        <th scope="col" className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          UFs
                        </th>
                        <th scope="col" className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          Versão
                        </th>
                        <th scope="col" className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          Valor R$/m³
                        </th>
                        <th scope="col" className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          Status
                        </th>
                        <th scope="col" className="relative py-4 pl-3 pr-6 text-right">
                          <span className="sr-only">Ações</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                      {filteredTarifas.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-16 text-center text-sm font-medium text-slate-500 dark:text-slate-450">
                            Nenhuma tarifa encontrada com os filtros selecionados.
                          </td>
                        </tr>
                      ) : (
                        filteredTarifas.map((tarifa) => {
                          const isVigente = tarifa.vigente === 1 || tarifa.vigente === true;
                          return (
                            <tr key={tarifa.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="whitespace-nowrap py-5 pl-6 pr-3 text-sm">
                                <div className="flex items-center">
                                  <span className="font-bold text-slate-900 dark:text-slate-150">{tarifa.origem_municipio}</span>
                                  <ArrowRight className="mx-2 h-4 w-4 text-slate-400 flex-shrink-0" />
                                  <span className="font-bold text-slate-900 dark:text-slate-150">{tarifa.destino_sigla}</span>
                                </div>
                                {tarifa.tipo_operacao && (
                                  <div className="mt-1 text-xs font-medium text-slate-400 dark:text-slate-450">{tarifa.tipo_operacao}</div>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-3 py-5 text-sm font-bold text-slate-600 dark:text-slate-400">
                                {tarifa.estado_de} &rarr; {tarifa.estado_para}
                              </td>
                              <td className="whitespace-nowrap px-3 py-5 text-sm">
                                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold tracking-wide uppercase">
                                  {tarifa.versao}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3 py-5 text-sm">
                                <div className="font-black text-slate-900 dark:text-white flex items-center">
                                  {formatCurrency(tarifa.tarifa)}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3 py-5 text-sm">
                                <span className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${
                                  isVigente 
                                    ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-450 border border-emerald-500/10"
                                    : "bg-slate-100 dark:bg-slate-800/50 text-slate-500 dark:text-slate-455 border border-slate-200/10"
                                }`}>
                                  {isVigente ? "Vigente" : "Inativa"}
                                </span>
                              </td>
                              <td className="whitespace-nowrap py-5 pl-3 pr-6 text-right text-sm font-bold">
                                <div className="flex items-center justify-end gap-2.5">
                                  <button
                                    onClick={() => openEditModal(tarifa)}
                                    className="inline-flex items-center p-2 rounded-xl text-slate-450 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors cursor-pointer"
                                    title="Editar Tarifa"
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => setTarifaToDelete(tarifa)}
                                    className="inline-flex items-center p-2 rounded-xl text-slate-450 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                                    title="Excluir Tarifa"
                                  >
                                    <Trash2 className="h-4 w-4" />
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

                {/* Mobile View Cards */}
                <div className="block md:hidden space-y-4">
                  {filteredTarifas.length === 0 ? (
                    <div className="text-center text-slate-500 dark:text-slate-400 py-12 text-sm font-medium bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                      Nenhuma tarifa encontrada.
                    </div>
                  ) : (
                    filteredTarifas.map((tarifa) => {
                      const isVigente = tarifa.vigente === 1 || tarifa.vigente === true;
                      return (
                        <div
                          key={tarifa.id}
                          className="p-5 bg-slate-50/55 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col gap-3 shadow-sm hover:border-indigo-200 dark:hover:border-indigo-900 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Rota (Origem / Destino)</span>
                              <div className="flex items-center flex-wrap gap-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                                <span className="truncate">{tarifa.origem_municipio}</span>
                                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0 mx-1" />
                                <span className="truncate">{tarifa.destino_sigla}</span>
                              </div>
                              {tarifa.tipo_operacao && (
                                <span className="text-[11px] font-bold text-slate-400 block mt-1">
                                  {tarifa.tipo_operacao}
                                </span>
                              )}
                            </div>
                            <span className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[10px] font-black tracking-wide uppercase shrink-0 ${
                              isVigente 
                                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                            }`}>
                              {isVigente ? "Vigente" : "Inativa"}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-xs py-1">
                            <div>
                              <span className="text-slate-400 font-bold uppercase text-[9px] block">Versão</span>
                              <span className="font-extrabold text-slate-700 dark:text-slate-200 block mt-0.5 uppercase">
                                {tarifa.versao}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 font-bold uppercase text-[9px] block">Estados (UF)</span>
                              <span className="font-extrabold text-slate-700 dark:text-slate-200 block mt-0.5 uppercase">
                                {tarifa.estado_de} &rarr; {tarifa.estado_para}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 font-bold uppercase text-[9px] block">Tarifa</span>
                              <span className="font-black text-indigo-600 dark:text-indigo-400 block mt-0.5">
                                {formatCurrency(tarifa.tarifa)}
                              </span>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEditModal(tarifa)}
                                                             className="inline-flex items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 px-4 py-2 text-xs font-black text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => setTarifaToDelete(tarifa)}
                               className="inline-flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/45 dark:hover:bg-red-950/90 px-4 py-2 text-xs font-bold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
          </div>
        </div>
      </div>

      {/* CREATE & EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-850 flex items-center justify-between bg-slate-50 dark:bg-slate-850/30">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-150">
                    {modalType === "create" ? "Criar Nova Tarifa" : "Editar Tarifa"}
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {modalType === "create" ? "Configure uma nova tabela de frete" : "Modifique os valores da rota existente"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-150 dark:hover:bg-slate-800 p-2 rounded-full cursor-pointer transition-colors border-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTarifa} className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[75vh]">
              {errorMessage && (
                <div className="p-3 bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-xl text-xs font-bold text-red-655 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                    Origem Município <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Paulínia"
                    value={formOrigemMunicipio}
                    onChange={(e) => setFormOrigemMunicipio(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                    Destino Município (Sigla) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Rio de Janeiro"
                    value={formDestinoSigla}
                    onChange={(e) => setFormDestinoSigla(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                    Estado de Origem (UF) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: SP"
                    maxLength={2}
                    value={formEstadoDe}
                    onChange={(e) => setFormEstadoDe(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                    Estado de Destino (UF) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: RJ"
                    maxLength={2}
                    value={formEstadoPara}
                    onChange={(e) => setFormEstadoPara(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Código Origem</label>
                  <input
                    type="text"
                    placeholder="Ex: 3550308"
                    value={formOrigemCodigo}
                    onChange={(e) => setFormOrigemCodigo(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Código Destino</label>
                  <input
                    type="text"
                    placeholder="Ex: 3304557"
                    value={formDestinoCodigo}
                    onChange={(e) => setFormDestinoCodigo(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Versão Tabela</label>
                  <input
                    type="text"
                    placeholder="Ex: 01.2026"
                    value={formVersao}
                    onChange={(e) => setFormVersao(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                    Tarifa Base (R$/m³) <span className="text-red-500">*</span>
                  </label>
                  <NumericFormat
                    required
                    placeholder="Ex: 52,45"
                    value={formTarifa}
                    onValueChange={(values) => setFormTarifa(values.value)}
                    thousandSeparator="."
                    decimalSeparator=","
                    decimalScale={4}
                    fixedDecimalScale={false}
                    allowNegative={false}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Tipo de Operação</label>
                <select
                  value={formTipoOperacao}
                  onChange={(e) => setFormTipoOperacao(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-705 p-3 text-sm font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 transition-shadow outline-none border"
                >
                  <option value="Carga Geral">Carga Geral</option>
                  <option value="Carga Química">Carga Química</option>
                  <option value="Granel">Granel</option>
                  <option value="Fracionada">Fracionada</option>
                  <option value="Especial">Especial</option>
                </select>
              </div>

              <div className="flex items-center space-x-3 pt-3">
                <input
                  type="checkbox"
                  id="formVigente"
                  checked={formVigente}
                  onChange={(e) => setFormVigente(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="formVigente" className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  Definir rota como Vigente e ativa para faturamento imediato
                </label>
              </div>

              <div className="px-1 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-800/50 flex space-x-3 justify-end rounded-b-2xl">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors border-0 disabled:opacity-50 cursor-pointer flex items-center"
                >
                  {saving && (
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  )}
                  {modalType === "create" ? "Criar Rota" : "Confirmar Alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {tarifaToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800/50 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center text-red-600 shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-150">
                    Remover Tarifa
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Rota original {tarifaToDelete.origem_municipio} &rarr; {tarifaToDelete.destino_sigla}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTarifaToDelete(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 p-2 rounded-full cursor-pointer transition-colors border-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                Você tem certeza que deseja deletar a tarifa para a rota do sistema?
              </p>
              <div className="p-4 bg-red-50 dark:bg-red-500/10 border border-red-500/10 rounded-2xl">
                <p className="text-xs font-bold text-red-655 uppercase tracking-wide mb-1">Impactos</p>
                <p className="text-xs text-red-600 dark:text-red-400 leading-normal font-medium">
                  A remoção impedirá que futuras viagens usem esta tarifa base como referência imediata no cálculo do frete. Dados existentes de faturas não serão alterados.
                </p>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-700/50 flex space-x-3 justify-end">
              <button
                disabled={saving}
                onClick={() => setTarifaToDelete(null)}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Voltar
              </button>
              <button
                onClick={handleDeleteTarifa}
                disabled={saving}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm transition-colors border-0 disabled:opacity-50 cursor-pointer flex items-center"
              >
                {saving && (
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                )}
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ICMS SIMULATOR MODAL */}
      {isIcmsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-850 flex items-center justify-between bg-slate-50 dark:bg-slate-850/30">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  <Calculator className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-150">
                    Simulador Oficial de ICMS (Cálculo de CTe)
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Calcule o peso do ICMS "Por Dentro" (Standard SEFAZ) vs. "Por Fora" para transporte de carga
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsIcmsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 hover:bg-slate-150 dark:hover:bg-slate-800 p-2 rounded-full cursor-pointer transition-colors border-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 max-h-[82vh] grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Form controls */}
              <div className="space-y-4">
                <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 border-b border-slate-100 pb-2">
                  Dados de Entrada
                </h4>
                
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
                    Preencher Rota Cadastrada (Opcional)
                  </label>
                  <select
                    value={simSelectedRouteId}
                    onChange={(e) => handleSimRouteSelect(e.target.value)}
                    className="w-full text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-705 p-3.5 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 border"
                  >
                    <option value="">-- Inserir manualmente ou Escolher rota --</option>
                    {tarifas.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.origem_municipio} ({t.estado_de}) &rarr; {t.destino_sigla} ({t.estado_para}) - {formatCurrency(t.tarifa)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
                      Tarifa R$/m³ (Sem ICMS)
                    </label>
                    <NumericFormat
                      placeholder="Ex: 50,45"
                      value={simTarifa}
                      onValueChange={(values) => {
                        setSimTarifa(values.value);
                        setSimSelectedRouteId("");
                      }}
                      thousandSeparator="."
                      decimalSeparator=","
                      decimalScale={4}
                      fixedDecimalScale={false}
                      allowNegative={false}
                      className="w-full text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-705 p-3 bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
                      Quantidade m³ / Volume
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Ex: 10"
                      value={simQuantidade}
                      onChange={(e) => setSimQuantidade(e.target.value)}
                      className="w-full text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-705 p-3 bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/55 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-550">Frete Base (Qtd &times; Tarifa)</span>
                  <span className="text-sm font-black text-slate-900 dark:text-slate-100">
                    {formatCurrency(calcBaseFrete)}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
                    Alíquota ICMS (%)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {["4", "7", "12", "18"].map((aliq) => (
                      <button
                        key={aliq}
                        type="button"
                        onClick={() => setSimAliquota(aliq)}
                        className={`py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          simAliquota === aliq
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "bg-white border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 dark:bg-slate-900"
                        }`}
                      >
                        {aliq}% {aliq === "4" ? "(Imp)" : aliq === "7" ? "(N/NE)" : aliq === "12" ? "(Int)" : "(Intra)"}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    placeholder="Customizado (%)"
                    value={simAliquota}
                    onChange={(e) => setSimAliquota(e.target.value)}
                    className="w-full text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-705 p-3 bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-550 focus:border-indigo-550 outline-none transition-shadow mt-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
                    Origem Metodológica do ICMS
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSimCalculoType("dentro")}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                        simCalculoType === "dentro"
                          ? "bg-indigo-50/70 border-indigo-500 text-indigo-900 dark:bg-indigo-500/10 dark:text-indigo-300"
                          : "bg-white border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-400 dark:bg-slate-900"
                      }`}
                    >
                      <span className="text-xs font-bold">ICMS por Dentro</span>
                      <span className="text-[10px] font-medium opacity-80 mt-1">
                        Preço do frete inclui o imposto na base. Padrão CT-e.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimCalculoType("fora")}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                        simCalculoType === "fora"
                          ? "bg-indigo-50/70 border-indigo-500 text-indigo-900 dark:bg-indigo-500/10 dark:text-indigo-300"
                          : "bg-white border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-400 dark:bg-slate-900"
                      }`}
                    >
                      <span className="text-xs font-bold">Por Fora (Simples)</span>
                      <span className="text-[10px] font-medium opacity-80 mt-1">
                        Imposto meramente debitado do frete de saída.
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Output reports */}
              <div className="space-y-4">
                <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-indigo-550 shrink-0" />
                  Demonstrativo e Relatório
                </h4>

                <div className="p-5 bg-indigo-900/5 dark:bg-indigo-400/5 rounded-2xl border border-indigo-200/40 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-350">
                    Resultado da Simulação
                  </p>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Frete Líquido Esperado:</span>
                      <span className="text-slate-700 dark:text-slate-300">{formatCurrency(calcBaseFrete)}</span>
                    </div>

                    <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Base de Cálculo do ICMS:</span>
                      <span className="text-slate-700 dark:text-slate-300">{formatCurrency(simulatedBaseIcms)}</span>
                    </div>

                    <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Alíquota de ICMS Aplicada:</span>
                      <span className="text-slate-700 dark:text-slate-300">{simAliquota}%</span>
                    </div>

                    <div className="flex justify-between text-xs font-bold text-red-655 dark:text-red-400 pb-2 border-b border-indigo-100/50">
                      <span>Valor do ICMS Separado:</span>
                      <span>- {formatCurrency(simulatedIcms)}</span>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <span className="text-xs font-black text-slate-900 dark:text-slate-250">
                        {simCalculoType === "dentro" ? "Frete Bruto a Emitir (m³)" : "Frete Líquido Recebido"}
                      </span>
                      <span className="text-lg font-black text-indigo-700 dark:text-indigo-350">
                        {simCalculoType === "dentro" ? formatCurrency(simulatedGrossedFreight) : formatCurrency(simulatedLiquido)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl border border-emerald-100 dark:border-emerald-500/20 space-y-2">
                  <h6 className="text-[11px] font-black uppercase text-emerald-700 dark:text-emerald-450 tracking-wider">
                    Recomendação de Precificação (Gross Up)
                  </h6>
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 leading-normal font-medium">
                    Para garantir exatamente <strong className="font-extrabold">{formatCurrency(calcBaseFrete)}</strong> líquidos em sua conta corrente após o desconto do ICMS de {simAliquota}%, você deve emitir o CT-e com o valor total de:
                  </p>
                  <p className="text-base font-black text-emerald-950 dark:text-emerald-300 text-center py-1 outline-dashed outline-1 outline-emerald-300 rounded-lg bg-white dark:bg-slate-900">
                    {formatCurrency(simulatedGrossedFreight)}
                  </p>
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-450 leading-relaxed pt-1">
                    Cálculo aplicado: <code className="bg-emerald-100 dark:bg-slate-800 px-1 py-0.5 rounded text-emerald-800 dark:text-slate-400 font-bold">Frete / (1 - Aliq)</code>. A base de cálculo por dentro é obrigatória para emissão eletrônica do documento.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-100 dark:border-slate-850 flex justify-end">
              <button
                onClick={() => setIsIcmsModalOpen(false)}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors border-0 cursor-pointer"
              >
                Concluir Simulação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
