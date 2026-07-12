import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, History, X, Link, Plus, Trash2 } from "lucide-react";
import { NumericFormat } from "react-number-format";
import { CteConflictModal } from "../components/CteConflictModal";
import {
  formatCurrency,
  formatHistoryKey,
  formatHistoryValue,
} from "../lib/utils";

const steps = [
  { id: 1, name: "Dados Base", description: "NF, CT-e e Filial" },
  { id: 2, name: "Veículo", description: "Motorista e Placas" },
  { id: 3, name: "Rota & Produto", description: "Coleta, Destino e Carga" },
  { id: 4, name: "Valores", description: "Frete e ICMS" },
];

export function NovaViagem() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;
  const [currentStep, setCurrentStep] = useState(1);
  const [motoristas, setMotoristas] = useState<
    { id: number; nome: string; cm?: string; placas_carretas?: string; filial?: string }[]
  >([]);
  const [clientes, setClientes] = useState<
    { id: number; razao_social: string; dias_vencimento?: number | string | null; [key: string]: any }[]
  >([]);
  const [produtos, setProdutos] = useState<string[]>([]);
  const [allViagens, setAllViagens] = useState<any[]>([]);
  const [childCteIds, setChildCteIds] = useState<number[]>([]);
  const [initialChildCteIds, setInitialChildCteIds] = useState<number[]>([]);

  const [formData, setFormData] = useState({
    data_nf: new Date().toISOString().split("T")[0],
    nota_fiscal: "",
    cte: "",
    chave_cte: "",
    data_emissao_cte: "",
    filial: "WORK-ES",
    motorista_id: "",
    motorista_nome: "",
    cm: "",
    placas_carretas: "",
    cliente_id: "",
    coleta: "",
    destino: "",
    produto: "",
    quantidade: "",
    tarifa_m3: "",
    frete: "",
    icms: "",
    total: "",
    percentual_icms: "12",
    vencimento: "",
    data_recebimento: "",
    observacoes: "",
    parent_cte_id: "",
  });
  const [motivoAlteracao, setMotivoAlteracao] = useState("");
  const [conflict, setConflict] = useState<any>(null);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [originalData, setOriginalData] = useState<any>(null);

  const [showHistorico, setShowHistorico] = useState(false);
  const [historico, setHistorico] = useState<any[]>([]);
  const [filiais, setFiliais] = useState<{ id: number; nome: string; ativo: number }[]>([]);

  useEffect(() => {
    fetch("/api/filiais")
      .then((res) => res.json())
      .then((data) => {
        setFiliais(data);
        const active = data.filter((f: any) => f.ativo === 1);
        if (active.length > 0 && !isEditing) {
          const hasWorkEs = active.some((f: any) => f.nome === "WORK-ES");
          if (!hasWorkEs) {
            setFormData(prev => ({ ...prev, filial: active[0].nome }));
          }
        }
      })
      .catch(console.error);

    fetch("/api/motoristas")
      .then((res) => res.json())
      .then(setMotoristas)
      .catch(console.error);
    fetch("/api/clientes")
      .then((res) => res.json())
      .then(setClientes)
      .catch(console.error);

    fetch("/api/produtos")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.length > 0) {
          // Merge defaults with DB items, unique
          setProdutos(prev => Array.from(new Set([...prev, ...data])));
        }
      })
      .catch(console.error);

    fetch("/api/viagens")
      .then((res) => res.json())
      .then((data) => {
        setAllViagens(data);
        if (isEditing) {
          const children = data.filter((v: any) => v.parent_cte_id === Number(id)).map((v: any) => v.id);
          setChildCteIds(children);
          setInitialChildCteIds(children);
        }
      })
      .catch(console.error);

    if (isEditing) {
      fetch(`/api/viagens/${id}`)
        .then((res) => res.json())
        .then((data) => {
          const loadedData = {
            data_nf: data.data_nf || "",
            nota_fiscal: data.nota_fiscal || "",
            cte: data.cte || "",
            chave_cte: data.chave_cte || "",
            data_emissao_cte: data.data_emissao_cte || "",
            filial: data.filial || "WORK-ES",
            motorista_id: data.motorista_id || "",
            motorista_nome: data.motorista_nome || "",
            cm: data.cm || "",
            placas_carretas: data.placas_carretas || "",
            cliente_id: data.cliente_id || "",
            coleta: data.coleta || "",
            destino: data.destino || "",
            produto: data.produto || "",
            quantidade: data.quantidade || "",
            tarifa_m3: data.tarifa_m3 || "",
            frete: data.frete || "",
            icms: data.icms || "",
            total: data.total || "",
            percentual_icms:
              data.percentual_icms !== undefined &&
              data.percentual_icms !== null
                ? (Number(data.percentual_icms) > 1 
                    ? Number(data.percentual_icms).toString() 
                    : (Number(data.percentual_icms) * 100).toString()
                  )
                : "12",
            vencimento: data.vencimento || "",
            data_recebimento: data.data_recebimento || "",
            observacoes: data.observacoes || "",
            parent_cte_id: data.parent_cte_id !== undefined && data.parent_cte_id !== null ? String(data.parent_cte_id) : "",
          };
          setOriginalData(loadedData);
          setFormData(loadedData);
        })
        .catch(console.error);
    }
  }, [id, isEditing]);

  const [showMotivoModal, setShowMotivoModal] = useState(false);

  const loadHistorico = () => {
    fetch(`/api/viagens/${id}/historico`)
      .then((res) => res.json())
      .then((data) => {
        setHistorico(data);
        setShowHistorico(true);
      })
      .catch(console.error);
  };

  const hasChanges =
    isEditing &&
    originalData &&
    (JSON.stringify(originalData) !== JSON.stringify(formData) ||
     JSON.stringify([...initialChildCteIds].sort()) !== JSON.stringify([...childCteIds].sort()));

  const calcularPrevisaoRecebimento = (dataStr: string): string => {
    if (!dataStr) return "";
    const parts = dataStr.substring(0, 10).split("-").map(Number);
    if (parts.length !== 3) return "";
    
    const [year, month, day] = parts;
    if (isNaN(year) || isNaN(month) || isNaN(day)) return "";
    
    let targetYear = year;
    let targetMonth = month;
    let targetDay = 21;
    
    if (day >= 1 && day <= 10) {
      targetDay = 21;
      targetMonth = month;
      targetYear = year;
    } else if (day >= 11 && day <= 20) {
      targetDay = 1;
      targetMonth = month + 1;
      if (targetMonth > 12) {
        targetMonth = 1;
        targetYear += 1;
      }
    } else {
      targetDay = 11;
      targetMonth = month + 1;
      if (targetMonth > 12) {
        targetMonth = 1;
        targetYear += 1;
      }
    }
    
    return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
  };

   const calcularVencimento = (dataStr: string, client: any): string => {
    if (!dataStr || !client) return "";
    const parts = dataStr.substring(0, 10).split("-").map(Number);
    if (parts.length !== 3) return "";

    const [year, month, day] = parts;
    if (isNaN(year) || isNaN(month) || isNaN(day)) return "";

    const tipo = client.tipo_vencimento || "DIAS";

    if (tipo === "DIAS") {
      const dias = client.dias_vencimento !== undefined && client.dias_vencimento !== null && client.dias_vencimento !== ""
        ? Number(client.dias_vencimento)
        : 0;
      const date = new Date(year, month - 1, day);
      date.setDate(date.getDate() + dias);
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }

    if (tipo === "QUINZENA" && client.quinzena_dia_15 && client.quinzena_dia_31) {
      let pMonth = month;
      let pYear = year;
      if (pMonth > 11) {
        pMonth = 0;
        pYear += 1;
      }
      if (day >= 1 && day <= 15) {
        const v = new Date(pYear, pMonth, Number(client.quinzena_dia_15));
        return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
      } else {
        const v = new Date(pYear, pMonth, Number(client.quinzena_dia_31));
        return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
      }
    }

    if (tipo === "PERSONALIZADO") {
      let rules: any[] = [];
      if (client.regras_personalizadas) {
        try {
          rules = typeof client.regras_personalizadas === "string"
            ? JSON.parse(client.regras_personalizadas)
            : client.regras_personalizadas;
        } catch (e) {
          console.error("Error parsing client rules in frontend:", e);
        }
      }

      if (!Array.isArray(rules) || rules.length === 0) {
        if (client.personalizado_inicio && client.personalizado_vencimento) {
          rules = [{
            inicio: parseInt(client.personalizado_inicio),
            fim: parseInt(client.personalizado_fim),
            vencimento: parseInt(client.personalizado_vencimento),
            referencia_mes: 'mes_seguinte'
          }];
        }
      }

      if (Array.isArray(rules)) {
        for (const rule of rules) {
          const start = parseInt(rule.inicio);
          const end = parseInt(rule.fim);
          const payDay = parseInt(rule.vencimento);

          if (!isNaN(start) && !isNaN(end) && !isNaN(payDay)) {
            let isMatch = false;
            if (start <= end) {
              if (day >= start && day <= end) isMatch = true;
            } else {
              if (day >= start || day <= end) isMatch = true;
            }

            if (isMatch) {
              let pMonth = month;
              let pYear = year;
              const ref = rule.referencia_mes || 'mes_seguinte';

              if (ref === 'mesmo_mes') {
                pMonth = month;
              } else if (ref === 'mes_seguinte') {
                pMonth = month + 1;
              } else if (ref === 'mes_fim_intervalo') {
                if (start > end) {
                  if (day >= start) {
                    pMonth = month + 1;
                  } else {
                    pMonth = month;
                  }
                } else {
                  pMonth = month;
                }
              }

              if (pMonth > 12) {
                pMonth = 1;
                pYear += 1;
              }

              const v = new Date(pYear, pMonth - 1, payDay);
              return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
            }
          }
        }
      }
    }

    // Default fallback
    const dias = client.dias_vencimento !== undefined && client.dias_vencimento !== null && client.dias_vencimento !== ""
      ? Number(client.dias_vencimento)
      : 30;
    const date = new Date(year, month - 1, day);
    date.setDate(date.getDate() + dias);
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };

      const emissaoDate = updated.data_emissao_cte || updated.data_nf || "";

      // 1. Calculate Previsão de Recebimento using Dekada Rule
      if (name === "data_emissao_cte" || name === "data_nf" || name === "cliente_id") {
        if (emissaoDate) {
          const client = clientes.find((c) => String(c.id) === String(updated.cliente_id));
          let calculatedVencimento = "";
          if (client) {
            calculatedVencimento = calcularVencimento(emissaoDate, client);
            if (calculatedVencimento) {
              updated.vencimento = calculatedVencimento;
            }
          }

          if (client && (client.vencimento_igual_previsao === 1 || client.vencimento_igual_previsao === true)) {
            updated.data_recebimento = calculatedVencimento || updated.vencimento || "";
          } else {
            const calcRec = calcularPrevisaoRecebimento(emissaoDate);
            if (calcRec) {
              updated.data_recebimento = calcRec;
            }
          }
        }
      }
      return updated;
    });
  };

  const handleCalcular = () => {
    const isComplement = (formData.parent_cte_id != null && formData.parent_cte_id !== "");
    const quant = parseFloat(formData.quantidade) || 0;
    const freteInput = parseFloat(formData.frete) || 0;

    if (isComplement) {
      setFormData((prev) => ({
        ...prev,
        tarifa_m3: "0.00",
        icms: "0.00",
        percentual_icms: "0",
        total: freteInput.toFixed(2),
      }));
    } else {
      const frete = freteInput;
      // Tarifa M3 = Frete / Quantidade
      const tarifa_m3 = quant > 0 ? frete / quant : 0;

      // Aliquota informada no formulário (ex: 12 significa 12%)
      const porcentagem = parseFloat(formData.percentual_icms) || 0;
      // Converte para decimal
      const aliquota = porcentagem / 100;

      // Total com ICMS
      // Formula: TOTAL = FRETE / (1 - aliq_icms)
      // Se a aliquota for 100%, evitamos divisão por ZERO
      const denominator = 1 - aliquota <= 0 ? 1 : 1 - aliquota;
      const total = frete / denominator;

      // ICMS = Total * aliq_icms (ou Total - Frete)
      const icms = total * aliquota;

      setFormData((prev) => ({
        ...prev,
        tarifa_m3: tarifa_m3.toFixed(4).replace(/\.?0+$/, "") || "0.00",
        icms: icms.toFixed(2),
        total: total.toFixed(2),
      }));
    }
  };

  const executeSubmit = async (conflictDetails?: { option: 1 | 2 | 3 | 4, parent_cte_id?: number }) => {
    try {
      const url = isEditing ? `/api/viagens/${id}` : "/api/viagens";
      const method = isEditing ? "PUT" : "POST";

      const isComplement = (conflictDetails?.option === 2) || (formData.parent_cte_id != null && formData.parent_cte_id !== "");
      
      const quant = parseFloat(formData.quantidade) || 0;
      const rawValue = parseFloat(formData.frete) || 0;

      let frete = 0;
      let icms = 0;
      let total = 0;
      let aliquota = 0;
      let tarifa_m3 = 0;

      if (isComplement) {
        // Leave ONLY the Total value. No ICMS Estimado, No Frete values.
        total = rawValue;
        frete = 0;
        icms = 0;
        aliquota = 0;
        tarifa_m3 = 0;
      } else {
        frete = rawValue;
        const porcentagem = parseFloat(formData.percentual_icms) || 0;
        aliquota = porcentagem / 100;

        const denominator = 1 - aliquota <= 0 ? 1 : 1 - aliquota;
        total = frete / denominator;
        icms = total * aliquota;
        tarifa_m3 = quant > 0 ? frete / quant : 0;
      }

      const payload: any = {
        ...formData,
        cte: parseInt(formData.cte) || null,
        motorista_id: parseInt(formData.motorista_id) || null,
        cliente_id: parseInt(formData.cliente_id) || null,
        quantidade: quant,
        tarifa_m3: tarifa_m3,
        frete: frete,
        icms: icms,
        total: total,
        percentual_icms: aliquota,
        motivo_alteracao: motivoAlteracao,
        child_cte_ids: childCteIds,
      };

      if (isComplement) {
        payload.is_complemento = true;
        payload.parent_cte_id = conflictDetails?.parent_cte_id || formData.parent_cte_id;
        
        if (conflictDetails && conflictDetails.option === 2 && conflict && conflict.existing_complement) {
          payload.substitute_id = conflict.existing_complement.id;
        }
      } else if (conflictDetails) {
        if (conflictDetails.option === 2) {
          payload.is_complemento = true;
          payload.parent_cte_id = conflictDetails.parent_cte_id;
          if (conflict && conflict.existing_complement) {
            payload.substitute_id = conflict.existing_complement.id;
          }
        } else if (conflictDetails.option === 3) {
          payload.substitute_id = conflictDetails.parent_cte_id;
        }
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        navigate("/viagens");
      } else {
        const data = await res.json();
        alert("Erro ao salvar: " + (data.error || "Desconhecido"));
      }
    } catch (err) {
      console.error(err);
      alert("Erro de conexão ao salvar viagem");
    }
  };

  const handleSubmit = async () => {
    if (hasChanges && (!motivoAlteracao || motivoAlteracao.trim() === "")) {
      setShowMotivoModal(true);
      return;
    }

    if (!isEditing && (formData.nota_fiscal || formData.cte || formData.chave_cte)) {
      try {
        const cteInt = parseInt(formData.cte) || 0;
        const checkRes = await fetch("/api/viagens/verificar-nfs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: [{
              cte: cteInt,
              nota_fiscal: formData.nota_fiscal,
              chave_cte: formData.chave_cte,
              referenced_chave_cte: ""
            }]
          }),
        });
        if (checkRes.ok) {
          const { conflitos } = await checkRes.json();
          if (conflitos && conflitos.length > 0) {
            setConflict(conflitos[0]);
            setShowConflictModal(true);
            return;
          }
        }
      } catch (err) {
        console.error("Erro ao verificar duplicidade de Nota Fiscal", err);
      }
    }

    executeSubmit();
  };

  const handleResolveConflict = (option: 1 | 2 | 3 | 4) => {
    setShowConflictModal(false);
    if (!conflict) return;

    const firstPreviousCteId = conflict.previousCtes?.[0]?.id || null;

    if (option === 1) {
      alert(`⚠️ Arquivo descartado: O CT-e de número ${conflict.novo_cte} (NF ${conflict.nota_fiscal}) foi descartado e não será cadastrado.`);
    } else if (option === 2) {
      if (conflict.existing_complement) {
        alert(`♻️ Substituição de Complementar: O CT-e complementar anterior nº ${conflict.existing_complement.cte} será substituído pelo novo de número ${conflict.novo_cte || formData.cte}.`);
      } else {
        alert(`✅ CT-e Complementar: O lançamento foi marcado como complemento do original.`);
      }
      executeSubmit({ option: 2, parent_cte_id: firstPreviousCteId });
    } else if (option === 3) {
      alert(`🔄 CT-e Substituto: Substituição do registro anterior agendada.`);
      executeSubmit({ option: 3, parent_cte_id: firstPreviousCteId });
    } else if (option === 4) {
      alert("❌ Operação cancelada pelo usuário.");
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100">
              Emissão e Documentos
            </h3>
            <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
              <div className="sm:col-span-3">
                <label
                  htmlFor="data_nf"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Data da NF
                </label>
                <div className="mt-1">
                  <input
                    type="date"
                    name="data_nf"
                    id="data_nf"
                    value={formData.data_nf}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="filial"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Filial
                </label>
                <div className="mt-1">
                  <select
                    id="filial"
                    name="filial"
                    value={formData.filial}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2 bg-white dark:bg-slate-900"
                  >
                    {filiais.map((f) => (
                      <option key={f.id} value={f.nome} disabled={f.ativo !== 1 && formData.filial !== f.nome}>
                        {f.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="nota_fiscal"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Nota Fiscal
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    name="nota_fiscal"
                    id="nota_fiscal"
                    value={formData.nota_fiscal}
                    onChange={handleChange}
                    placeholder="Ex: 248797/98"
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="cte"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Número do CT-e
                </label>
                <div className="mt-1">
                  <input
                    type="number"
                    name="cte"
                    id="cte"
                    value={formData.cte}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="data_emissao_cte"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Data de Emissão CT-e
                </label>
                <div className="mt-1">
                  <input
                    type="date"
                    name="data_emissao_cte"
                    id="data_emissao_cte"
                    value={formData.data_emissao_cte}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                  />
                </div>
              </div>
              <div className="sm:col-span-6">
                <label
                  htmlFor="chave_cte"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Chave de Acesso do CT-e (chCTe - 44 dígitos)
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    name="chave_cte"
                    id="chave_cte"
                    maxLength={44}
                    value={formData.chave_cte}
                    onChange={handleChange}
                    placeholder="Ex: 31260502724209000123570010000257151060219569"
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2 font-mono text-xs tracking-wider"
                  />
                </div>
              </div>

              {isEditing && (
                <div className="sm:col-span-6 mt-6 border-t border-slate-200 dark:border-slate-800 pt-6">
                  <div className="flex items-start space-x-3 mb-4 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/50">
                    <Link className="h-5 w-5 text-indigo-550 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-950 dark:text-slate-100 uppercase tracking-wide">
                        Vínculos Manuais de CT-es Complementares
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Configure manualmente as associações deste lançamento com outros CT-es para lançamentos complementares.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* CT-ES COMPLEMENTARES */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[220px] w-full">
                      <div>
                        <label className="block text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                          CT-es COMPLEMENTARES deste lançamento:
                        </label>

                        {childCteIds.length === 0 ? (
                          <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2 col-span-2">
                            Nenhum CT-e complementar associado a este lançamento.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 mb-4 max-h-[180px] overflow-y-auto scrollbar-thin">
                            {childCteIds.map((childId) => {
                              const childObj = allViagens.find(v => v.id === childId);
                              if (!childObj) return null;
                              return (
                                <div
                                  key={childId}
                                  className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/50 rounded-xl p-3 transition-colors"
                                >
                                  <div className="text-xs">
                                    <div className="font-bold text-slate-950 dark:text-slate-100">
                                      CT-e nº {childObj.cte || "S/N"}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      {childObj.motorista_nome || "S/M"} • R$ {(childObj.total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setChildCteIds(prev => prev.filter(cid => cid !== childId))}
                                    className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg cursor-pointer border-0 outline-none transition-colors"
                                    title="Remover Vínculo"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800/85 pt-4 mt-2">
                        <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                          Vincular Novo CT-e Complementar:
                        </div>
                        <div className="flex gap-2">
                          <select
                            id="add_child_select"
                            className="flex-1 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs border px-2.5 py-1.5 bg-white dark:bg-slate-900"
                          >
                            <option value="">Selecione um CT-e...</option>
                            {allViagens
                              .filter((v) => {
                                if (v.id === Number(id)) return false;
                                if (childCteIds.includes(v.id)) return false;
                                if (formData.parent_cte_id === String(v.id)) return false;
                                return true;
                              })
                              .map((v) => (
                                <option key={v.id} value={v.id}>
                                  CT-e #{v.cte || "S/N"} ({v.motorista_nome || "Sem Driver"}) - R$ {(v.total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const selectEl = document.getElementById("add_child_select") as HTMLSelectElement;
                              if (selectEl && selectEl.value) {
                                const chosenId = Number(selectEl.value);
                                setChildCteIds(prev => [...prev, chosenId]);
                                selectEl.value = "";
                              }
                            }}
                            className="inline-flex items-center space-x-1 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-150 text-indigo-700 dark:text-indigo-400 px-4 py-1.5 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-500/20 cursor-pointer transition-colors"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Vincular</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* CT-E ORIGINAL / PAI (ORIGEM) */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[220px] w-full">
                      <div>
                        <label className="block text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                          CT-e de ORIGEM (Lançamento Principal):
                        </label>

                        {!formData.parent_cte_id ? (
                          <div className="bg-slate-50 dark:bg-slate-800/25 border border-slate-100 dark:border-slate-800/65 rounded-xl p-4 my-2">
                            <p className="text-xs text-slate-400 dark:text-slate-500 italic">
                              Este lançamento não está marcado como complemento (está livre).
                            </p>
                          </div>
                        ) : (
                          (() => {
                            const parentIdNum = Number(formData.parent_cte_id);
                            const parentObj = allViagens.find(v => v.id === parentIdNum);
                            return (
                              <div className="flex items-center justify-between bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl p-3 mb-4">
                                <div className="text-xs">
                                  <div className="font-bold text-emerald-800 dark:text-emerald-400">
                                    Vínculo Ativo com CT-e de Origem nº {parentObj?.cte || "S/N"}
                                  </div>
                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    {parentObj?.motorista_nome || "Sem Driver"} • R$ {(parentObj?.total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setFormData(prev => ({ ...prev, parent_cte_id: "" }))}
                                  className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg cursor-pointer border-0 outline-none transition-colors"
                                  title="Remover Vínculo de Origem"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            );
                          })()
                        )}
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800/85 pt-4 mt-2">
                        <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                          {formData.parent_cte_id ? "Alterar CT-e de Origem:" : "Vincular a um CT-e de Origem:"}
                        </div>
                        <div className="flex gap-2">
                          <select
                            id="add_parent_select"
                            className="flex-1 rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs border px-2.5 py-1.5 bg-white dark:bg-slate-900"
                            value={formData.parent_cte_id}
                            onChange={(e) => {
                              const chosenId = e.target.value;
                              setFormData(prev => ({ ...prev, parent_cte_id: chosenId }));
                            }}
                          >
                            <option value="">Selecione o CT-e de Origem...</option>
                            {allViagens
                              .filter((v) => {
                                if (v.id === Number(id)) return false;
                                if (childCteIds.includes(v.id)) return false;
                                return true;
                              })
                              .map((v) => (
                                <option key={v.id} value={v.id}>
                                  CT-e #{v.cte || "S/N"} ({v.motorista_nome || "Sem Driver"}) - R$ {(v.total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100">
              Dados do Veículo e Motorista
            </h3>
            <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
              <div className="sm:col-span-6">
                <label
                  htmlFor="motorista_nome"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Motorista
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    id="motorista_nome"
                    name="motorista_nome"
                    list="motoristas-list"
                    value={formData.motorista_nome}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      const m = motoristas.find(x => x.nome === val);
                      setFormData(prev => ({ 
                        ...prev, 
                        motorista_nome: val, 
                        motorista_id: m ? String(m.id) : "",
                        cm: m && m.cm && !prev.cm ? m.cm : prev.cm,
                        placas_carretas: m && m.placas_carretas && !prev.placas_carretas ? m.placas_carretas : prev.placas_carretas,
                        filial: m && m.filial ? m.filial : prev.filial
                      }));
                    }}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2 bg-white dark:bg-slate-900"
                    placeholder="Selecione ou digite um novo motorista"
                  />
                  <datalist id="motoristas-list">
                    {motoristas.map((m) => (
                      <option key={m.id} value={m.nome} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="cm"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Placa Cavalo (CM)
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    name="cm"
                    id="cm"
                    value={formData.cm}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                    placeholder="Ex: ABC1D23"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="placas_carretas"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Placa Carreta(s)
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    name="placas_carretas"
                    id="placas_carretas"
                    value={formData.placas_carretas}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                    placeholder="Ex: SFP0H62/RBH6A86"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100">
              Rota e Produto
            </h3>
            <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
              <div className="sm:col-span-6">
                <label
                  htmlFor="cliente_id"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Cliente (Tomador)
                </label>
                <div className="mt-1">
                  <select
                    id="cliente_id"
                    name="cliente_id"
                    value={formData.cliente_id}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2 bg-white dark:bg-slate-900"
                  >
                    <option value="">Selecione um cliente...</option>
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.razao_social}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="coleta"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Base Coleta (UF)
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    name="coleta"
                    id="coleta"
                    value={formData.coleta}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                    placeholder="Ex: BAMAT, BA"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="destino"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Base Destino (UF)
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    name="destino"
                    id="destino"
                    value={formData.destino}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                    placeholder="Ex: BAVIT, ES"
                  />
                </div>
              </div>
              <div className="sm:col-span-6">
                <label
                  htmlFor="produto"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Produto
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    id="produto"
                    name="produto"
                    list="produtos-list"
                    value={formData.produto}
                    onChange={(e) => setFormData(prev => ({ ...prev, produto: e.target.value.toUpperCase() }))}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2 bg-white dark:bg-slate-900"
                    placeholder="Selecione ou digite um novo produto"
                  />
                  <datalist id="produtos-list">
                    {produtos.map(p => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>
          </div>
        );
      case 4:
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-lg font-medium leading-6 text-slate-900 dark:text-slate-100">
              Valores e Cálculo
            </h3>
            <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
              <div className="sm:col-span-2">
                <label
                  htmlFor="quantidade"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Quantidade (m³)
                </label>
                <div className="mt-1 relative rounded-xl shadow-sm">
                  <NumericFormat
                    name="quantidade"
                    id="quantidade"
                    value={formData.quantidade}
                    onValueChange={(values) => {
                      setFormData((prev) => ({
                        ...prev,
                        quantidade: values.value,
                      }));
                    }}
                    thousandSeparator="."
                    decimalSeparator=","
                    decimalScale={3}
                    fixedDecimalScale={true}
                    allowNegative={false}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors pr-12 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                    placeholder="0,000"
                  />
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <span className="text-slate-500 dark:text-slate-400 sm:text-sm">m³</span>
                  </div>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="frete"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  {formData.parent_cte_id ? "Valor Total do Complemento (R$)" : "Frete Bruto (R$)"}
                </label>
                <div className="mt-1 relative rounded-xl shadow-sm">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <span className="text-slate-500 dark:text-slate-400 sm:text-sm">R$</span>
                  </div>
                  <NumericFormat
                    name="frete"
                    id="frete"
                    value={formData.frete}
                    onValueChange={(values) => {
                      setFormData((prev) => ({ ...prev, frete: values.value }));
                    }}
                    thousandSeparator="."
                    decimalSeparator=","
                    decimalScale={2}
                    fixedDecimalScale={true}
                    allowNegative={false}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors pl-10 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border py-2 pr-3"
                    placeholder="0,00"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="percentual_icms"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Porc. ICMS (%)
                </label>
                <div className="mt-1 relative rounded-xl shadow-sm">
                  <NumericFormat
                    name="percentual_icms"
                    id="percentual_icms"
                    value={formData.percentual_icms}
                    onValueChange={(values) => {
                      setFormData((prev) => ({
                        ...prev,
                        percentual_icms: values.value,
                      }));
                    }}
                    decimalSeparator=","
                    decimalScale={2}
                    fixedDecimalScale={true}
                    allowNegative={false}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors pr-10 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border py-2 px-3"
                    placeholder="12,00"
                  />
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <span className="text-slate-500 dark:text-slate-400 sm:text-sm">%</span>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={handleCalcular}
                  className="mb-4 inline-flex items-center rounded border border-transparent bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2"
                >
                  Calcular Valores
                </button>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Tarifa (R$/m³)
                </label>
                <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 border rounded-xl px-3 py-2 bg-slate-50 dark:bg-slate-800/50">
                  {formatCurrency(formData.tarifa_m3)}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  ICMS Estimado
                </label>
                <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 border rounded-xl px-3 py-2 bg-slate-50 dark:bg-slate-800/50">
                  {formatCurrency(formData.icms)}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                  Total com ICMS
                </label>
                <div className="mt-1 text-xl font-bold border-2 border-emerald-500 rounded-xl px-3 py-1.5 text-emerald-700 bg-emerald-50">
                  {formatCurrency(formData.total)}
                </div>
              </div>
              <div className="sm:col-span-6 border-t border-slate-200 dark:border-slate-700 pt-6"></div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="vencimento"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Vencimento (Preenchido Manualmente)
                </label>
                <div className="mt-1">
                  <input
                    type="date"
                    name="vencimento"
                    id="vencimento"
                    value={formData.vencimento}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="data_recebimento"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Previsão de Recebimento (Cálculo Automático/Editável)
                </label>
                <div className="mt-1">
                  <input
                    type="date"
                    name="data_recebimento"
                    id="data_recebimento"
                    value={formData.data_recebimento}
                    onChange={handleChange}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                  />
                </div>
              </div>
              <div className="sm:col-span-6">
                <label
                  htmlFor="observacoes"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Observações Gerais
                </label>
                <div className="mt-1">
                  <textarea
                    id="observacoes"
                    name="observacoes"
                    rows={2}
                    className="block w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 transition-colors shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border px-3 py-2"
                    placeholder="Outras observações úteis..."
                    value={formData.observacoes}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate(-1)}
            className="p-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm transition-colors"
          >
            <ArrowLeft className="h-5 w-5 border-none" />
          </button>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isEditing ? "Editar Viagem" : "Lançamento de Viagem"}
          </h2>
        </div>
        {isEditing && (
          <button
            onClick={loadHistorico}
            className="inline-flex items-center rounded-xl bg-indigo-50 dark:bg-indigo-500/10 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 dark:bg-indigo-500/20 transition-colors"
          >
            <History className="mr-2 h-4 w-4" />
            Timeline de Alterações
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 p-8 sm:p-10 shadow-sm rounded-3xl border border-slate-200 dark:border-slate-700">
        <nav aria-label="Progress" className="mb-12">
          <ol
            role="list"
            className="space-y-4 md:flex md:space-x-4 md:space-y-0"
          >
            {steps.map((step) => (
              <li key={step.name} className="md:flex-1">
                <button
                  disabled={currentStep < step.id}
                  onClick={() => setCurrentStep(step.id)}
                  className="w-full text-left focus:outline-none group"
                >
                  <div
                    className={`group flex flex-col rounded-xl px-4 py-3 transition-colors ${
                      currentStep === step.id
                        ? "bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100"
                        : currentStep > step.id
                          ? "bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100"
                          : "bg-white dark:bg-slate-900 opacity-60"
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${
                        currentStep === step.id
                          ? "text-indigo-600"
                          : currentStep > step.id
                            ? "text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:text-slate-300"
                            : "text-slate-400"
                      }`}
                    >
                      Passo {step.id}
                    </span>
                    <span
                      className={`text-sm font-bold ${currentStep === step.id ? "text-indigo-900" : "text-slate-700 dark:text-slate-300"}`}
                    >
                      {step.name}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-h-[300px]">{renderStep()}</div>

        <div className="mt-10 pt-8 flex justify-between border-t border-slate-100 dark:border-slate-700/50">
          <button
            type="button"
            onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
            disabled={currentStep === 1}
            className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Anterior
          </button>

          {currentStep < steps.length ? (
            <button
              type="button"
              onClick={() => setCurrentStep((prev) => prev + 1)}
              className="inline-flex items-center rounded-xl border border-transparent bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 focus:outline-none transition-colors"
            >
              Próximo
              <ChevronRight className="ml-2 -mr-1 h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center rounded-xl border border-transparent bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 focus:outline-none transition-colors"
            >
              <Check className="mr-2 -ml-1 h-5 w-5" />
              Salvar Viagem
            </button>
          )}
        </div>
      </div>

      {showHistorico && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center">
                <History className="h-5 w-5 mr-2 text-indigo-600" />
                Timelines de Alterações
              </h3>
              <button
                onClick={() => setShowHistorico(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {historico.length === 0 ? (
                <p className="text-center text-slate-500 dark:text-slate-400 py-8">
                  Nenhuma alteração registrada para esta viagem.
                </p>
              ) : (
                <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                  {historico.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                    >
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-2 border-white bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm relative z-10">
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
                                    key !== "motivo_alteracao",
                                );

                                if (mudancas.length === 0)
                                  return (
                                    <span className="text-slate-400">
                                      Nenhuma alteração nos dados detectada.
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
                                            className="line-through text-red-500 bg-red-50 dark:bg-red-500/10 px-1 rounded truncate max-w-[200px]"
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
                                            className="text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 px-1 rounded truncate max-w-[200px]"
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

      {showMotivoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Motivo da Alteração
              </h3>
              <button
                onClick={() => setShowMotivoModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                Como houve mudança nos dados originais, por favor justifique o
                motivo para mantermos o acompanhamento desta alteração.
              </p>
              <textarea
                id="motivoModalInput"
                name="motivoModalInput"
                rows={4}
                className="block w-full rounded-xl border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50 focus:bg-white dark:bg-slate-900 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-4 py-3"
                placeholder="Ex: Correção da data, erro de digitação na NF, atraso reportado pelo cliente..."
                value={motivoAlteracao}
                onChange={(e) => setMotivoAlteracao(e.target.value)}
                required
              />
              <div className="mt-6 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowMotivoModal(false)}
                  className="px-4 py-2 font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:text-slate-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!motivoAlteracao || motivoAlteracao.trim() === "") {
                      alert("O motivo é obrigatório!");
                      return;
                    }
                    setShowMotivoModal(false);
                    executeSubmit();
                  }}
                  className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors shadow-sm"
                >
                  Confirmar e Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <CteConflictModal
        isOpen={showConflictModal}
        conflict={conflict}
        currentCount={1}
        totalCount={1}
        onSelectOption={handleResolveConflict}
      />
    </div>
  );
}
