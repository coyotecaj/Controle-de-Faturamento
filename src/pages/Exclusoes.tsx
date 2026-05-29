import { useState, useEffect } from "react";
import { Trash2, Search, ArrowLeft, RotateCcw, CheckCircle, FileText } from "lucide-react";
import { Link } from "react-router-dom";

interface ViagemExcluida {
  id: number;
  viagem_original_id: number;
  nota_fiscal: string;
  cte: number;
  motorista_nome: string;
  cliente_nome: string;
  valor_total: number;
  motivo: string;
  data_exclusao: string;
}

export function Exclusoes() {
  const [exclusoes, setExclusoes] = useState<ViagemExcluida[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [restoringCte, setRestoringCte] = useState<string | number>("");
  const [isRestoring, setIsRestoring] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [viewingMotivo, setViewingMotivo] = useState<ViagemExcluida | null>(null);

  useEffect(() => {
    fetch("/api/viagens-excluidas")
      .then((res) => res.json())
      .then((d) => setExclusoes(d))
      .catch(console.error);
  }, []);

  const handleRestaurar = async (id: number) => {
    setIsRestoring(true);
    try {
      const response = await fetch(`/api/viagens-excluidas/${id}/restaurar`, {
        method: "POST",
      });
      const data = await response.json();
      if (response.ok) {
        setSuccessMessage("CT-e restaurado com sucesso!");
        // Remove do estado local
        setExclusoes((prev) => prev.filter((item) => item.id !== id));
        setTimeout(() => {
          setSuccessMessage("");
          setRestoringId(null);
        }, 1500);
      } else {
        alert(data.error || "Erro ao restaurar o CT-e");
      }
    } catch (e) {
      console.error(e);
      alert("Erro ao restaurar o CT-e");
    } finally {
      setIsRestoring(false);
    }
  };

  const filteredExclusoes = exclusoes.filter((item) => {
    const term = searchTerm.toLowerCase();
    return (
      item.cliente_nome?.toLowerCase().includes(term) ||
      item.motorista_nome?.toLowerCase().includes(term) ||
      item.motivo?.toLowerCase().includes(term) ||
      String(item.cte || "").includes(term) ||
      item.nota_fiscal?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="sm:flex sm:items-center sm:justify-between py-2">
        <div className="flex items-center space-x-3">
          <Link target="_self"
            to="/viagens"
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-sm"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
              <Trash2 className="h-6 w-6 text-red-500" />
              CT-es Cancelados (Excluídos)
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
              Histórico de CT-es que foram cancelados da operação e os motivos declarados para exclusão.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por cliente, motorista, CT-e, NF ou motivo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
          />
        </div>
        <div className="text-sm font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
          Resultados encontrados: {filteredExclusoes.length} {filteredExclusoes.length === 1 ? "registro" : "registros"}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-8 shadow-sm rounded-3xl border border-slate-200 dark:border-slate-700">
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto ring-1 ring-slate-100 dark:ring-slate-700/50 rounded-2xl bg-white dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50 dark:bg-slate-800/50">
              <tr>
                <th
                  scope="col"
                  className="py-4 pl-6 pr-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Data Exclusão
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  CT-e / NF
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
                  Cliente
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Valor Total
                </th>
                <th
                  scope="col"
                  className="py-4 pl-3 pr-6 text-right text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest"
                >
                  Ação
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white dark:bg-slate-900">
              {filteredExclusoes.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-sm font-medium text-slate-500 dark:text-slate-400"
                  >
                    Nenhum registro de cancelamento encontrado.
                  </td>
                </tr>
              ) : (
                filteredExclusoes.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800  transition-colors"
                  >
                    <td className="whitespace-nowrap py-5 pl-6 pr-3 text-sm">
                      <div className="font-bold text-slate-900 dark:text-slate-100 mb-0.5">
                        {new Date(item.data_exclusao).toLocaleDateString(
                          "pt-BR",
                        )}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-xs">
                        {new Date(item.data_exclusao).toLocaleTimeString(
                          "pt-BR",
                          { hour: "2-digit", minute: "2-digit" },
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm">
                      <div className="font-bold text-slate-900 dark:text-slate-100 mb-0.5">
                        CT-e: {item.cte || "-"}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-medium text-xs">
                        NF: {item.nota_fiscal}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.motorista_nome}
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm">
                      <div className="text-slate-900 dark:text-slate-100 font-bold mb-0.5 max-w-xs truncate">
                        {item.cliente_nome}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(item.valor_total || 0)}
                    </td>
                    <td className="whitespace-nowrap py-5 pl-3 pr-6 text-right text-sm flex items-center justify-end space-x-2">
                      <button
                        onClick={() => setViewingMotivo(item)}
                        title="Ver motivo de cancelamento"
                        className="inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 p-2 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          setRestoringId(item.id);
                          setRestoringCte(item.cte || `NF ${item.nota_fiscal}`);
                        }}
                        className="inline-flex items-center justify-center rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 px-3.5 py-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 shadow-sm border-0 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        Restaurar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards View */}
        <div className="block md:hidden space-y-4">
          {filteredExclusoes.length === 0 ? (
            <div className="text-center text-slate-500 dark:text-slate-400 py-12 text-sm font-medium bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
              Nenhum cancelamento encontrado.
            </div>
          ) : (
            filteredExclusoes.map((item) => (
              <div
                key={item.id}
                className="p-5 bg-slate-50/55 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/60 flex flex-col gap-3 shadow-sm hover:border-indigo-100 dark:hover:border-indigo-900/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9px] font-black tracking-wider text-red-500 uppercase">Cancelamento</span>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-tight block mt-0.5 truncate max-w-[200px]" title={item.cliente_nome}>
                      {item.cliente_nome}
                    </h4>
                  </div>
                  <span className="text-[10px] text-slate-400 font-extrabold shrink-0 text-right">
                    {new Date(item.data_exclusao).toLocaleDateString("pt-BR")}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs py-1">
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Documentos</span>
                    <div className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                      CT-e: {item.cte || "-"}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                      NF: {item.nota_fiscal || "-"}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block font-mono">Motorista</span>
                    <span className="font-semibold text-slate-750 dark:text-slate-300 block mt-0.5 truncate max-w-[130px]" title={item.motorista_nome}>
                      {item.motorista_nome || "-"}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Valor Cancelado</span>
                    <span className="text-base font-black text-slate-900 dark:text-slate-100">
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(item.valor_total || 0)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setViewingMotivo(item)}
                      className="inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 p-2 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                      title="Ver Motivo"
                    >
                      <FileText className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        setRestoringId(item.id);
                        setRestoringCte(item.cte || `NF ${item.nota_fiscal}`);
                      }}
                      className="inline-flex items-center justify-center rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 px-3.5 py-2 text-xs font-black text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                    >
                      Restaurar
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {restoringId !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800/50 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Restaurar CT-e
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Retornar documento para a operação ativa
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {successMessage ? (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-500/10 dark:border-emerald-500/20 rounded-2xl text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-3 animate-in zoom-in-95">
                  <CheckCircle className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 animate-bounce" />
                  <span>{successMessage}</span>
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                    Você tem certeza que deseja restaurar o CT-e/NF <strong className="text-slate-950 dark:text-white font-extrabold">{restoringCte}</strong>?
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal bg-amber-50 dark:bg-amber-500/10 p-3 rounded-2xl border border-amber-500/10">
                    Ao confirmar, os dados deste documento sairão do histórico de cancelados e voltarão a aparecer normalmente nas viagens e no faturamento da operação ativa.
                  </p>
                </>
              )}
            </div>

            {!successMessage && (
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-700/50 flex space-x-3 justify-end">
                <button
                  disabled={isRestoring}
                  onClick={() => setRestoringId(null)}
                  className="rounded-xl px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  disabled={isRestoring}
                  onClick={() => handleRestaurar(restoringId)}
                  className="rounded-xl px-5 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors border-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center cursor-pointer"
                >
                  {isRestoring ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Restaurando...
                    </>
                  ) : (
                    "Confirmar Restaurar"
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {viewingMotivo !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800/50 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800/50 flex items-center justify-between bg-slate-50 dark:bg-slate-800/25">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Detalhes do Cancelamento
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Motivo e informações do documento cancelado
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingMotivo(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors text-2xl font-semibold select-none cursor-pointer p-1"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="font-bold text-slate-400 uppercase tracking-wide">CT-e / NF</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-200">
                    CT-e: {viewingMotivo.cte || "-"} | NF: {viewingMotivo.nota_fiscal}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase tracking-wide">Data do Cancelamento</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-200">
                    {new Date(viewingMotivo.data_exclusao).toLocaleDateString("pt-BR")} às{" "}
                    {new Date(viewingMotivo.data_exclusao).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase tracking-wide">Cliente</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-200 truncate" title={viewingMotivo.cliente_nome}>
                    {viewingMotivo.cliente_nome}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase tracking-wide">Motorista</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-200 truncate" title={viewingMotivo.motorista_nome}>
                    {viewingMotivo.motorista_nome}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Motivo Declarado</span>
                <div className="mt-1.5 p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-800/30 text-rose-850 dark:text-rose-300 font-bold whitespace-pre-wrap text-sm leading-relaxed">
                  {viewingMotivo.motivo || "Nenhum motivo declarado."}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-800/50 flex justify-end">
              <button
                onClick={() => setViewingMotivo(null)}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
