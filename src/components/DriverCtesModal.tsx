import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

interface DriverCtesModalProps {
  isOpen: boolean;
  onClose: () => void;
  driverName: string;
}

export function DriverCtesModal({ isOpen, onClose, driverName }: DriverCtesModalProps) {
  const [viagens, setViagens] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && driverName) {
      setLoading(true);
      fetch(`/api/viagens/motorista/${encodeURIComponent(driverName)}`)
        .then((res) => {
          if (!res.ok) throw new Error("Erro ao carregar CT-es do motorista");
          return res.json();
        })
        .then((data) => {
          setViagens(data);
          setLoading(false);
        })
        .catch((err) => {
          console.error(err);
          setLoading(false);
        });
    }
  }, [isOpen, driverName]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalValue = viagens.reduce((acc, current) => acc + (current.total || 0), 0);
  const formattedTotalValue = totalValue.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative bg-white dark:bg-slate-950 rounded-3xl shadow-2xl border border-slate-200/60 dark:border-slate-800 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        id="driver-ctes-container"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between shrink-0 bg-slate-50 dark:bg-slate-900">
          <div>
            <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest animate-pulse">
              Lançamentos da Frota
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-150 mt-0.5">
              CT-es de <span className="text-slate-950 dark:text-slate-50 font-black">{driverName}</span>
            </h2>
          </div>
          <button
            type="button"
            id="close-driver-ctes-button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-xl transition-all cursor-pointer border-0 outline-none"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Info Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-6 bg-slate-100/40 dark:bg-slate-900/40 border-b border-slate-150 dark:border-slate-800/80 shrink-0">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-150 dark:border-slate-800 shadow-sm">
            <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total de Viagens</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-slate-950 dark:text-slate-100">{viagens.length}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">registradas</span>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-150 dark:border-slate-800 shadow-sm col-span-1">
            <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Valor Acumulado</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-teal-600 dark:text-teal-450">{formattedTotalValue}</span>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-150 dark:border-slate-800 shadow-sm col-span-2 md:col-span-1">
            <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Última Filial Atendida</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                {viagens[0]?.filial || "Não informada"}
              </span>
            </div>
          </div>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-8 h-8 rounded-full border-4 border-slate-200 border-t-indigo-600 animate-spin" />
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Buscando CT-es na base de dados...</span>
            </div>
          ) : viagens.length === 0 ? (
            <div className="text-center py-16 text-slate-500 dark:text-slate-400">
              <p className="text-base font-medium">Nenhum CT-e registrado para este motorista.</p>
              <p className="text-xs text-slate-400 mt-1">Importe XMLs ou cadastre lançamentos ligando-os a ele.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-hidden border border-slate-150 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-950">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-150 dark:border-slate-800">
                      <th className="px-5 py-3.5 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">CT-e</th>
                      <th className="px-5 py-3.5 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Nota Fiscal</th>
                      <th className="px-5 py-3.5 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data Emissão</th>
                      <th className="px-5 py-3.5 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Cliente (Tomador)</th>
                      <th className="px-5 py-3.5 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Valor Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-350">
                    {viagens.map((v) => {
                      const emissionDate = v.data_emissao_cte 
                        ? new Date(v.data_emissao_cte).toLocaleDateString("pt-BR") 
                        : v.data_nf 
                          ? new Date(v.data_nf).toLocaleDateString("pt-BR") 
                          : "—";
                      return (
                        <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                          <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                            {v.cte || "—"}
                            {v.parent_cte_id && (
                              <span className="ml-2 bg-sky-100 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 text-[9px] font-bold px-1.5 py-0.5 rounded-lg border border-sky-200/50 dark:border-sky-900/30">
                                Complemento
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400 font-mono">
                            {v.nota_fiscal || "—"}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                            {emissionDate}
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-800 dark:text-slate-200">
                            {v.cliente_nome || "—"}
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold text-slate-900 dark:text-slate-100">
                            {(v.total || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List View */}
              <div className="md:hidden space-y-3">
                {viagens.map((v) => {
                  const emissionDate = v.data_emissao_cte 
                    ? new Date(v.data_emissao_cte).toLocaleDateString("pt-BR") 
                    : v.data_nf 
                      ? new Date(v.data_nf).toLocaleDateString("pt-BR") 
                      : "—";
                  return (
                    <div 
                      key={v.id}
                      className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 p-4 rounded-2xl shadow-sm space-y-2.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-950 dark:text-slate-100 text-sm">
                          CT-e {v.cte || "—"}
                        </span>
                        <span className="font-extrabold text-teal-600 dark:text-teal-400 text-sm">
                          {(v.total || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                      {v.parent_cte_id && (
                        <div>
                          <span className="bg-sky-100 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 text-[9px] font-bold px-2 py-0.5 rounded-lg border border-sky-200 dark:border-sky-900/30">
                            Complementar
                          </span>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800/60">
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase block">Nota Fiscal</span>
                          <span className="font-mono text-slate-700 dark:text-slate-300 mt-0.5 block">{v.nota_fiscal || "—"}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase block">Emissão</span>
                          <span className="text-slate-700 dark:text-slate-300 mt-0.5 block">{emissionDate}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase block">Cliente</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300 mt-0.5 block truncate">{v.cliente_nome || "—"}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
