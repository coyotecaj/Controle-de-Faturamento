import React from "react";
import { AlertTriangle } from "lucide-react";

export interface PreviousCte {
  id: number;
  cte: number;
  nota_fiscal?: string;
  created_at_br: string;
  total: number;
  cliente_nome: string;
  chave_cte?: string;
  is_exact_key_match?: boolean;
  is_same_cte?: boolean;
  is_same_nf?: boolean;
  is_same_key?: boolean;
}

export interface NfConflict {
  nota_fiscal: string;
  novo_cte: number;
  chave_cte?: string;
  referenced_chave_cte?: string;
  has_exact_key_match?: boolean;
  has_same_cte?: boolean;
  has_same_nf?: boolean;
  has_same_key?: boolean;
  is_supplementary?: boolean;
  existing_complement?: { id: number; cte: number; created_at_br: string; total: number } | null;
  previousCtes: PreviousCte[];
}

interface CteConflictModalProps {
  isOpen: boolean;
  conflict: NfConflict | null;
  currentCount: number;
  totalCount: number;
  onSelectOption: (option: 1 | 2 | 3 | 4) => void;
}

export function CteConflictModal({
  isOpen,
  conflict,
  currentCount,
  totalCount,
  onSelectOption,
}: CteConflictModalProps) {
  if (!isOpen || !conflict) return null;

  if (conflict.existing_complement) {
    const parentCteNum = conflict.previousCtes?.[0]?.cte || "não identificado";
    const existingCteNum = conflict.existing_complement.cte;
    const existingDate = conflict.existing_complement.created_at_br;
    const existingTotal = conflict.existing_complement.total ? `R$ ${conflict.existing_complement.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "N/A";

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-fade-in">
        <div 
          id="cte-dup-complementar-modal"
          className="bg-white dark:bg-slate-900 rounded-[28px] border border-amber-200 dark:border-amber-900/50 shadow-2xl p-6 md:p-8 w-full max-w-lg overflow-hidden transform transition-all animate-in zoom-in-95 duration-200"
        >
          <div className="flex items-start gap-4 mb-5">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-2xl text-amber-600 dark:text-amber-400 shrink-0">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider bg-amber-50 dark:bg-amber-900/40 px-2.5 py-1 rounded-full">
                  Substituição de Complementar {currentCount} de {totalCount}
                </span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-2">
                CT-e Complementar Duplicado!
              </h3>
            </div>
          </div>
          <div className="bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-2xl p-4 mb-6 text-sm text-slate-700 dark:text-slate-300 space-y-3">
            <p className="font-semibold text-amber-800 dark:text-amber-400">
              ⚠️ O CT-e de origem já possui um complemento associado!
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Análises de consistência e regras do sistema limitam a existência de no máximo **1 CT-e complementar por CT-e de origem**.
            </p>
            <div className="bg-slate-100 dark:bg-slate-800/90 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold space-y-1.5 text-slate-800 dark:text-slate-200">
              <div>
                • Nota Fiscal: <strong className="text-indigo-600 dark:text-indigo-400 font-bold">{conflict.nota_fiscal || "não informada"}</strong>
              </div>
              <div>
                • CT-e Original de Origem: <strong className="text-slate-900 dark:text-slate-100 font-bold">Nº {parentCteNum}</strong>
              </div>
              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700">
                • <span className="text-amber-600 dark:text-amber-400">Complementar Atual Existente:</span> <strong className="font-bold text-amber-700 dark:text-amber-400">Nº {existingCteNum}</strong>
                <span className="block text-[10px] text-slate-500 font-normal pl-3">Registrado em {existingDate} ({existingTotal})</span>
              </div>
              <div className="pt-1 border-t border-slate-200 dark:border-slate-700">
                • <span className="text-emerald-600 dark:text-emerald-400">Novo Complementar Enviado:</span> <strong className="font-bold text-emerald-700 dark:text-emerald-400">Nº {conflict.novo_cte}</strong>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Deseja confirmar a **substituição**? O complemento anterior (Nº {existingCteNum}) será excluído/substituído pelo novo complemento (Nº {conflict.novo_cte}).
            </p>
          </div>

          <div className="space-y-3">
            <button
              id="confirm-complement-sub-btn"
              onClick={() => onSelectOption(2)}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-2xl transition-colors cursor-pointer text-sm shadow-md shadow-amber-600/10 animate-pulse"
            >
              Sim, Substituir o Complementar Existente
            </button>
            <button
              id="discard-complement-sub-btn"
              onClick={() => onSelectOption(1)}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 font-semibold rounded-2xl transition-colors cursor-pointer text-sm"
            >
              Não, Descartar Novo Complementar
            </button>
            <button
              id="cancel-complement-sub-btn"
              onClick={() => onSelectOption(4)}
              className="w-full py-2 px-4 text-xs hover:underline text-slate-400 dark:text-slate-500 font-medium text-center"
            >
              Cancelar Operação Completa
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (conflict.has_exact_key_match || conflict.is_supplementary) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-fade-in">
        <div 
          id="cte-complementar-modal-container"
          className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-100 dark:border-slate-800 shadow-2xl p-6 md:p-8 w-full max-w-lg overflow-hidden transform transition-all animate-in zoom-in-95 duration-200"
        >
          <div className="flex items-start gap-4 mb-5">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 rounded-2xl text-emerald-600 dark:text-emerald-400 shrink-0">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider bg-emerald-50 dark:bg-emerald-900/40 px-2.5 py-1 rounded-full">
                  Vínculo de Complemento {currentCount} de {totalCount}
                </span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-2">
                CT-e Complementar Reconhecido
              </h3>
            </div>
          </div>
          <div className="bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/45 dark:border-emerald-900/40 rounded-2xl p-4 mb-6 text-sm text-slate-700 dark:text-slate-300 space-y-3">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              🎯 Vínculo reconhecido pela Chave do CT-e original!
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              O novo CT-e enviado (Nº <strong className="text-slate-900 dark:text-slate-100 font-extrabold">{conflict.novo_cte}</strong>) foi identificado como complemento do registro anterior associado:
            </p>
            <div className="bg-slate-100 dark:bg-slate-800/90 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold space-y-1 text-slate-800 dark:text-slate-200">
              <div>
                • Nota Fiscal Associada: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{conflict.nota_fiscal || "não identificada"}</strong>
              </div>
              {conflict.previousCtes?.[0] && (
                <div>
                  • CT-e Original: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{conflict.previousCtes[0].cte}</strong> (registrado em {conflict.previousCtes[0].created_at_br})
                </div>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Deseja confirmar e cadastrá-lo como um <strong>CT-e Complementar</strong> vinculado ao registro original?
            </p>
          </div>

          <div className="space-y-3">
            <button
              id="confirm-complement-btn"
              onClick={() => onSelectOption(2)}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl transition-colors cursor-pointer text-sm shadow-md shadow-emerald-600/10"
            >
              Sim, Cadastrar como Complementar
            </button>
            <button
              id="cancel-complement-btn"
              onClick={() => onSelectOption(4)}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 font-semibold rounded-2xl transition-colors cursor-pointer text-sm"
            >
              Não, Cancelar Operação
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-fade-in">
      <div 
        id="cte-conflict-modal-container"
        className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-100 dark:border-slate-800 shadow-2xl p-6 md:p-8 w-full max-w-lg overflow-hidden transform transition-all animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-start gap-4 mb-5">
          <div className="p-3 bg-amber-50 dark:bg-amber-900/30 rounded-2xl text-amber-550 dark:text-amber-400 shrink-0">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider bg-amber-50 dark:bg-amber-900/40 px-2.5 py-1 rounded-full">
                Conflito de Nota Fiscal {currentCount} de {totalCount}
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-2">
              Cruzamento com Históricos
            </h3>
          </div>
        </div>

        <div className="bg-amber-50/40 dark:bg-amber-950/25 border border-amber-200/50 dark:border-amber-900/40 rounded-2xl p-4 mb-5 text-sm text-slate-700 dark:text-slate-300 space-y-3">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            ⚠️ Ocorrências Detectadas para a Nota Fiscal nº <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold">{conflict.nota_fiscal || "Não identificada"}</strong> ou chCTe:
          </p>
          
          <div className="space-y-2.5 pl-2 border-l-2 border-amber-300 dark:border-amber-800">
            {conflict.previousCtes && conflict.previousCtes.map((prev, index) => (
              <div key={prev.id || index} className="text-xs font-medium text-slate-600 dark:text-slate-300 space-y-0.5">
                <div>
                  → CT-e nº <strong className="font-bold text-slate-900 dark:text-slate-100">{prev.cte}</strong> (NF: {prev.nota_fiscal || "não informada"}) — registrado em <span className="text-slate-500 dark:text-slate-400">{prev.created_at_br || "Data desconhecida"}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {prev.is_exact_key_match && (
                    <span className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-1.5 py-0.5 rounded">
                      🎯 Vínculo por Chave (Identificado como Complementar)
                    </span>
                  )}
                  {prev.is_same_cte && (
                    <span className="bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300 text-[10px] font-bold px-1.5 py-0.5 rounded">
                      ⚠️ Mesmo Número de CT-e (Duplicado ou Substituto)
                    </span>
                  )}
                  {prev.is_same_nf && !prev.is_exact_key_match && (
                    <span className="bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-1.5 py-0.5 rounded">
                      ℹ️ Mesma Nota Fiscal (Sinal de Duplicado ou Substituto)
                    </span>
                  )}
                  {prev.is_same_key && (
                    <span className="bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300 text-[10px] font-bold px-1.5 py-0.5 rounded">
                      🔑 Mesma Chave de Acesso (Duplicado ou Substituto)
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400 pt-1.5 border-t border-amber-200/40 dark:border-amber-900/40 space-y-1">
            {conflict.has_exact_key_match ? (
              <p className="text-slate-800 dark:text-slate-200 font-medium">
                💡 O novo CT-e (nº <strong className="text-slate-950 dark:text-slate-50">{conflict.novo_cte}</strong>) possui a mesma chave_cte ou aponta para ela. Portanto, <strong>torna-se complementar</strong>!
              </p>
            ) : (
              <p className="text-slate-800 dark:text-slate-200 font-medium">
                ⚠️ O novo CT-e (nº <strong className="text-slate-950 dark:text-slate-50">{conflict.novo_cte}</strong>) coincide por número de CT-e ou pelo número da Nota Fiscal. Portanto, <strong>torna-se duplicada ou substituta</strong>!
              </p>
            )}
          </div>

          {conflict.has_exact_key_match && (
            <div className="mt-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/40 dark:border-emerald-900/40 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
              🎯 <strong>Vínculo de Complemento Reconhecido:</strong> Este XML vincula-se por chave do CT-e original! Recomendamos a <strong>Opção 2</strong>.
            </div>
          )}
        </div>

        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3 uppercase tracking-wider">
          Como deseja prosseguir?
        </p>

        <div className="space-y-2.5 mb-2 max-h-[42vh] overflow-y-auto pr-1">
          {/* Opção 1 */}
          <button
            id="conflict-option-1"
            onClick={() => onSelectOption(1)}
            className="w-full flex items-center gap-3 p-3.5 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl cursor-pointer text-left transition-all hover:border-rose-300 dark:hover:border-rose-900/40 focus:outline-none focus:ring-2 focus:ring-rose-500 group"
          >
            <div className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl font-bold flex items-center justify-center shrink-0 w-8 h-8 group-hover:scale-105 transition-transform text-sm">
              1️⃣
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-rose-600 dark:group-hover:text-rose-450 transition-colors">
                É um CT-e DUPLICADO
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Descartar este arquivo (não registrar novamente).
              </span>
            </div>
          </button>

          {/* Opção 2 */}
          <button
            id="conflict-option-2"
            onClick={() => onSelectOption(2)}
            className={`w-full flex items-center gap-3 p-3.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border rounded-2xl cursor-pointer text-left transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 group ${
              conflict.has_exact_key_match 
                ? "border-emerald-500 dark:border-emerald-600 ring-1 ring-emerald-500/30 bg-emerald-50/5 shadow-[0_0_12px_rgba(16,185,129,0.1)]"
                : "border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-900/40"
            }`}
          >
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl font-bold flex items-center justify-center shrink-0 w-8 h-8 group-hover:scale-105 transition-transform text-sm">
              2️⃣
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  É um CT-e COMPLEMENTAR
                </span>
                {conflict.has_exact_key_match && (
                  <span className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 text-[10px] font-extrabold px-1.5 py-0.5 rounded animate-pulse">
                    SUGERIDO
                  </span>
                )}
              </div>
              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5 whitespace-normal">
                Saldo restante de frete parcelado. Registrar como complemento vinculado à mesma NF.
              </span>
              {conflict.has_exact_key_match && (
                <span className="block text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                  ⭐ Reconhecido automaticamente pelo XML de complemento vinculando-se por chave!
                </span>
              )}
            </div>
          </button>

          {/* Opção 3 */}
          <button
            id="conflict-option-3"
            onClick={() => onSelectOption(3)}
            className="w-full flex items-center gap-3 p-3.5 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl cursor-pointer text-left transition-all hover:border-blue-300 dark:hover:border-blue-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500 group"
          >
            <div className="p-2 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl font-bold flex items-center justify-center shrink-0 w-8 h-8 group-hover:scale-105 transition-transform text-sm">
              3️⃣
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-450 transition-colors">
                É um CT-e SUBSTITUTO
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Substitui o CT-e anterior. Substituir o registro existente mantendo histórico.
              </span>
            </div>
          </button>

          {/* Opção 4 */}
          <button
            id="conflict-option-4"
            onClick={() => onSelectOption(4)}
            className="w-full flex items-center gap-3 p-3.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-2xl cursor-pointer text-left transition-all focus:outline-none focus:ring-2 focus:ring-slate-500 group"
          >
            <div className="p-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold flex items-center justify-center shrink-0 w-8 h-8 group-hover:scale-105 transition-transform text-sm">
              4️⃣
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                Cancelar
              </span>
              <span className="block text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                Não fazer nada por enquanto.
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
