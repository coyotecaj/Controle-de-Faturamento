import React, { useState, useRef, useEffect } from "react";
import { Upload, X, Check, FileCode2, AlertCircle, Copy } from "lucide-react";
import { cn } from "../lib/utils";
import { CteConflictModal, NfConflict } from "./CteConflictModal";

export function XmlImportModal({
  isOpen,
  onClose,
  onImportComplete,
}: {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: () => void;
}) {
  const [filesData, setFilesData] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // States for duplicate checking conflict workflow
  const [conflictQueue, setConflictQueue] = useState<NfConflict[]>([]);
  const [currentConflictIdx, setCurrentConflictIdx] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setConflictQueue([]);
      setCurrentConflictIdx(0);
      fetch("/api/clientes")
        .then(res => res.json())
        .then(data => setClientes(data))
        .catch(console.error);
    } else {
      setFilesData([]);
      setErrorMessage(null);
      setConflictQueue([]);
      setCurrentConflictIdx(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);

    const parsedData = await Promise.all(
      files.map(async (file: any) => {
        const text = await file.text();
        const parser = new DOMParser();
        const xml = parser.parseFromString(text, "text/xml");

        // Extract basic data
        const getElementText = (tag: string, parent: Element | Document = xml) => {
          const node = parent.getElementsByTagName(tag)[0] || parent.getElementsByTagNameNS("*", tag)[0];
          return node?.textContent?.trim() || "";
        };

        const nCT = getElementText("nCT");
        const dhEmi = getElementText("dhEmi").split("T")[0]; // YYYY-MM-DD
        const vTPrest = parseFloat(getElementText("vTPrest")) || 0;

        // Extract CTe's own access key (44 digits)
        const infCteEl = xml.getElementsByTagName("infCte")[0] || xml.getElementsByTagNameNS("*", "infCte")[0] ||
                         xml.getElementsByTagName("infCTe")[0] || xml.getElementsByTagNameNS("*", "infCTe")[0];
        let chave_cte = "";
        if (infCteEl) {
          const idAttr = infCteEl.getAttribute("Id") || infCteEl.getAttribute("id");
          if (idAttr) {
            chave_cte = idAttr.replace("CTe", "").trim();
          }
        }

        // Extract referenced CTe key (present in complement / substitute XMLs)
        let referenced_chave_cte = "";
        const infCteCompEl = xml.getElementsByTagName("infCteComp")[0] || xml.getElementsByTagNameNS("*", "infCteComp")[0];
        if (infCteCompEl) {
          const chCteEl = infCteCompEl.getElementsByTagName("chCTe")[0] || infCteCompEl.getElementsByTagNameNS("*", "chCTe")[0];
          if (chCteEl) referenced_chave_cte = chCteEl.textContent?.trim() || "";
        }
        if (!referenced_chave_cte) {
          const infCteSubEl = xml.getElementsByTagName("infCteSub")[0] || xml.getElementsByTagNameNS("*", "infCteSub")[0];
          if (infCteSubEl) {
            const chCteEl = infCteSubEl.getElementsByTagName("chCTe")[0] || infCteSubEl.getElementsByTagNameNS("*", "chCTe")[0];
            if (chCteEl) referenced_chave_cte = chCteEl.textContent?.trim() || "";
          }
        }
        if (!referenced_chave_cte) {
          const infCteAnuEl = xml.getElementsByTagName("infCteAnu")[0] || xml.getElementsByTagNameNS("*", "infCteAnu")[0];
          if (infCteAnuEl) {
            const chCteEl = infCteAnuEl.getElementsByTagName("chCTe")[0] || infCteAnuEl.getElementsByTagNameNS("*", "chCTe")[0];
            if (chCteEl) referenced_chave_cte = chCteEl.textContent?.trim() || "";
          }
        }

        // Get NF-e if available in <infNFe><chave>
        const chave = getElementText("chave");
        const nota_fiscal = chave ? chave.substring(25, 34) : ""; // roughly the NF number from chave

        // Tomador (who pays for the service)
        let tomadorCnpj = "";
        let tomadorNome = "";
        
        const tomaElement = xml.getElementsByTagName("toma")[0];
        const tomaNum = tomaElement ? tomaElement.textContent : "";

        const getParty = (tag: string) => {
          const el = xml.getElementsByTagName(tag)[0];
          if (!el) return null;
          const cnpj = el.getElementsByTagName("CNPJ")[0]?.textContent || el.getElementsByTagName("CPF")[0]?.textContent || "";
          const nome = el.getElementsByTagName("xNome")[0]?.textContent || "";
          return { cnpj, nome };
        };
        
        if (tomaNum === "0") {
          const party = getParty("rem");
          if (party) { tomadorCnpj = party.cnpj; tomadorNome = party.nome; }
        } else if (tomaNum === "1") {
          const party = getParty("exped");
          if (party) { tomadorCnpj = party.cnpj; tomadorNome = party.nome; }
        } else if (tomaNum === "2") {
          const party = getParty("receb");
          if (party) { tomadorCnpj = party.cnpj; tomadorNome = party.nome; }
        } else if (tomaNum === "3") {
          const party = getParty("dest");
          if (party) { tomadorCnpj = party.cnpj; tomadorNome = party.nome; }
        } else if (tomaNum === "4") {
          let party = getParty("toma4") || getParty("toma04");
          if (party) { tomadorCnpj = party.cnpj; tomadorNome = party.nome; }
        }

        if (!tomadorCnpj) {
          const rem = getParty("rem");
          if (rem) { tomadorCnpj = rem.cnpj; tomadorNome = rem.nome; }
        }

        const remNome = xml.getElementsByTagName("rem")[0]?.getElementsByTagName("xNome")[0]?.textContent || "";
        const destNome = xml.getElementsByTagName("dest")[0]?.getElementsByTagName("xNome")[0]?.textContent || "";

        // Motorista & Placa (from xObs)
        const xObs = getElementText("xObs");
        const motoristaMatch = xObs.match(/Motorista:\s*(.*?)\s*\//i);
        const motorista_nome = motoristaMatch ? motoristaMatch[1] : "";

        const placaTracaoMatch = xObs.match(/Placa\s*veiculo\s*tracao:\s*([A-Za-z0-9-]+)/i);
        let cm = placaTracaoMatch ? placaTracaoMatch[1].replace("-", "").trim() : "";
        if (cm.toUpperCase().includes("RICMS")) {
          cm = cm.substring(0, cm.toUpperCase().indexOf("RICMS"));
        }

        const reboque1Match = xObs.match(/Reboque1:\s*([A-Za-z0-9-]+)/i);
        const reboque2Match = xObs.match(/Reboque2:\s*([A-Za-z0-9-]+)/i);
        const reboque3Match = xObs.match(/Reboque3:\s*([A-Za-z0-9-]+)/i);

        const carretas = [
          reboque1Match && reboque1Match[1].replace("-", "").trim(),
          reboque2Match && reboque2Match[1].replace("-", "").trim(),
          reboque3Match && reboque3Match[1].replace("-", "").trim()
        ].filter(Boolean).join("/");

        const produto = getElementText("proPred") || getElementText("xOutCat");

        const coleta = remNome;
        const destino = destNome;

        // Extracts Quantidade from <infQ> if tpMed is LITRAGEM (or use whatever is available but smaller than 1000 usually indicates m3 if litrage is in the tens of thousands)
        let quantidade = 0;
        const infQs = xml.getElementsByTagName("infQ");
        for (let i = 0; i < infQs.length; i++) {
          const tpMed = infQs[i].getElementsByTagName("tpMed")[0]?.textContent || "";
          const qCarga = parseFloat(infQs[i].getElementsByTagName("qCarga")[0]?.textContent || "0");
          if (tpMed.toUpperCase().includes("LITRAGEM")) {
             quantidade = qCarga;
          }
        }
        if (quantidade === 0) {
           quantidade = parseFloat(getElementText("qCarga")) || 0;
        }
        if (quantidade > 1000) quantidade = quantidade / 1000; // convert L to m3

        const is_supplementary = !!infCteCompEl;

        const parsed_pICMS = getElementText("pICMS");
        const raw_percentual_icms = parsed_pICMS ? parseFloat(parsed_pICMS) : 12;
        const total = vTPrest;
        
        let aliquota = raw_percentual_icms / 100;
        let icms = 0;
        let frete = 0;
        let percentual_icms = 0;
        let tarifa_m3 = 0;

        if (is_supplementary) {
          icms = 0;
          frete = 0;
          percentual_icms = 0;
          tarifa_m3 = 0;
        } else {
          const parsed_vICMS = getElementText("vICMS");
          icms = parsed_vICMS ? parseFloat(parsed_vICMS) : (total * aliquota);
          frete = total - icms;
          tarifa_m3 = quantidade > 0 ? (frete / quantidade) : 0;
          percentual_icms = aliquota;
        }
        
        // Find Cliente and rule
        const clienteDb = clientes.find(c => {
          const cCnpj = c.cnpj ? c.cnpj.replace(/\D/g, "") : "";
          const tCnpj = tomadorCnpj ? tomadorCnpj.replace(/\D/g, "") : "";
          return cCnpj && tCnpj && cCnpj === tCnpj;
        });
        let vencimentoCalculado = "";
        
        const [year, month, day] = dhEmi.split("-").map(Number);
        const dataEmissaoDate = new Date(year, month - 1, day);

        const calcularPrevisaoInline = (y: number, m: number, d: number) => {
          let targetYear = y;
          let targetMonth = m;
          let targetDay = 21;
          
          if (d >= 1 && d <= 10) {
            targetDay = 21;
            targetMonth = m;
            targetYear = y;
          } else if (d >= 11 && d <= 20) {
            targetDay = 1;
            targetMonth = m + 1;
            if (targetMonth > 12) {
              targetMonth = 1;
              targetYear += 1;
            }
          } else {
            targetDay = 11;
            targetMonth = m + 1;
            if (targetMonth > 12) {
              targetMonth = 1;
              targetYear += 1;
            }
          }
          return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
        };

        if (clienteDb) {
          const dias = clienteDb.dias_vencimento !== undefined && clienteDb.dias_vencimento !== null && clienteDb.dias_vencimento !== ""
            ? Number(clienteDb.dias_vencimento)
            : (clienteDb.tipo_vencimento === 'DIAS' && clienteDb.dias_vencimento ? Number(clienteDb.dias_vencimento) : null);

          if (dias !== null && !isNaN(dias)) {
            const v = new Date(year, month - 1, day);
            v.setDate(v.getDate() + dias);
            const yyyy = v.getFullYear();
            const mm = String(v.getMonth() + 1).padStart(2, '0');
            const dd = String(v.getDate()).padStart(2, '0');
            vencimentoCalculado = `${yyyy}-${mm}-${dd}`;
          } else if (clienteDb.tipo_vencimento === 'QUINZENA' && clienteDb.quinzena_dia_15 && clienteDb.quinzena_dia_31) {
            let pMonth = month; // Next month is month + 1, so indices are the same
            let pYear = year;
            if (pMonth > 11) {
              pMonth = 0;
              pYear += 1;
            }
            if (day >= 1 && day <= 15) {
               const v = new Date(pYear, pMonth, clienteDb.quinzena_dia_15);
               vencimentoCalculado = `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
            } else if (day >= 16 && day <= 31) {
               const v = new Date(pYear, pMonth, clienteDb.quinzena_dia_31);
               vencimentoCalculado = `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
            }
          } else if (clienteDb.tipo_vencimento === 'PERSONALIZADO') {
              let rules: any[] = [];
              if (clienteDb.regras_personalizadas) {
                try {
                  rules = typeof clienteDb.regras_personalizadas === "string"
                    ? JSON.parse(clienteDb.regras_personalizadas)
                    : clienteDb.regras_personalizadas;
                } catch (e) {
                  console.error("Error parsing rules in XML Import modal:", e);
                }
              }

              if (!Array.isArray(rules) || rules.length === 0) {
                if (clienteDb.personalizado_inicio && clienteDb.personalizado_vencimento) {
                  rules = [{
                    inicio: parseInt(clienteDb.personalizado_inicio),
                    fim: parseInt(clienteDb.personalizado_fim),
                    vencimento: parseInt(clienteDb.personalizado_vencimento),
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
                    } else { // Wrap around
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

                        if (pMonth > 12) { pMonth = 1; pYear += 1; }
                        
                        const v = new Date(pYear, pMonth - 1, payDay);
                        const yyyy = v.getFullYear();
                        const mm = String(v.getMonth() + 1).padStart(2, '0');
                        const dd = String(v.getDate()).padStart(2, '0');
                        vencimentoCalculado = `${yyyy}-${mm}-${dd}`;
                        break;
                    }
                  }
                }
              }
          } else if (clienteDb.dias_vencimento) {
            const v = new Date(year, month - 1, day);
            v.setDate(v.getDate() + Number(clienteDb.dias_vencimento));
            const yyyy = v.getFullYear();
            const mm = String(v.getMonth() + 1).padStart(2, '0');
            const dd = String(v.getDate()).padStart(2, '0');
            vencimentoCalculado = `${yyyy}-${mm}-${dd}`;
          }
        }

        if (!vencimentoCalculado) {
          // Fallback to 30 days if no client rule exists, so user does not have to scroll 170 items to fill empty dates
          const v = new Date(year, month - 1, day);
          v.setDate(v.getDate() + 30);
          const yyyy = v.getFullYear();
          const mm = String(v.getMonth() + 1).padStart(2, '0');
          const dd = String(v.getDate()).padStart(2, '0');
          vencimentoCalculado = `${yyyy}-${mm}-${dd}`;
        }

        let previsaoCalculada = "";
        if (clienteDb && (clienteDb.vencimento_igual_previsao === 1 || clienteDb.vencimento_igual_previsao === true)) {
          previsaoCalculada = vencimentoCalculado;
        } else {
          previsaoCalculada = calcularPrevisaoInline(year, month, day);
        }

        return {
          filename: file.name,
          data_nf: dhEmi,
          data_emissao_cte: dhEmi,
          cte: parseInt(nCT, 10),
          chave_cte: chave_cte,
          referenced_chave_cte: referenced_chave_cte,
          is_supplementary: !!infCteCompEl,
          nota_fiscal: nota_fiscal,
          total: total.toFixed(2),
          frete: frete.toFixed(2),
          quantidade: quantidade.toFixed(3),
          tarifa_m3: tarifa_m3.toFixed(4),
          icms: icms.toFixed(2),
          percentual_icms,
          motorista_nome,
          cm,
          placas_carretas: carretas,
          coleta,
          destino,
          produto,
          cliente: {
            cnpj: tomadorCnpj,
            razao_social: tomadorNome,
          },
          vencimento: vencimentoCalculado,
          previsao: previsaoCalculada,
          has_regra: !!clienteDb,
          nova_regra_tipo: 'DIAS',
          nova_regra_dias: "",
          nova_regra_quinzena_dia_15: "",
          nova_regra_quinzena_dia_31: "",
          nova_regra_personalizado_inicio: "",
          nova_regra_personalizado_fim: "",
          nova_regra_personalizado_vencimento: ""
        };
      }),
    );

    setFilesData([...filesData, ...parsedData]);
  };

  const handleVencimentoChange = (index: number, value: string) => {
    const newData = [...filesData];
    newData[index].vencimento = value;
    setFilesData(newData);
  };

  const handlePrevisaoChange = (index: number, value: string) => {
    const newData = [...filesData];
    newData[index].previsao = value;
    setFilesData(newData);
  };

  const handleApplyToAll = (value: string) => {
    const newData = filesData.map((d) => ({ ...d, vencimento: value }));
    setFilesData(newData);
  };

  const handleSetRegra = (cnpj: string, key: string, value: string) => {
    const newData = filesData.map(fd => {
       if (fd.cliente.cnpj === cnpj) {
         let updated = { ...fd, [key]: value };
         let newVenc = updated.vencimento;
         
         const [year, month, day] = updated.data_nf.split("-").map(Number);

         if (updated.nova_regra_tipo === 'DIAS') {
            const diasVal = (updated.nova_regra_dias !== undefined && updated.nova_regra_dias !== null && updated.nova_regra_dias !== "") ? Number(updated.nova_regra_dias) : 0;
            const v = new Date(year, month - 1, day);
            v.setDate(v.getDate() + diasVal);
            const yyyy = v.getFullYear();
            const mm = String(v.getMonth() + 1).padStart(2, '0');
            const dd = String(v.getDate()).padStart(2, '0');
            newVenc = yyyy + "-" + mm + "-" + dd;
          } else if (updated.nova_regra_tipo === 'QUINZENA') {
           if (updated.nova_regra_quinzena_dia_15 && updated.nova_regra_quinzena_dia_31) {
              const d15 = parseInt(updated.nova_regra_quinzena_dia_15);
              const d31 = parseInt(updated.nova_regra_quinzena_dia_31);
              if (!isNaN(d15) && !isNaN(d31)) {
                 let pMonth = month;
                 let pYear = year;
                 if (pMonth > 11) {
                   pMonth = 0;
                   pYear += 1;
                 }
                 if (day >= 1 && day <= 15) {
                    const v = new Date(pYear, pMonth, d15);
                    const yyyy = v.getFullYear();
                    const mm = String(v.getMonth() + 1).padStart(2, '0');
                    const dd = String(v.getDate()).padStart(2, '0');
                    newVenc = `${yyyy}-${mm}-${dd}`;
                 } else if (day >= 16 && day <= 31) {
                    const v = new Date(pYear, pMonth, d31);
                    const yyyy = v.getFullYear();
                    const mm = String(v.getMonth() + 1).padStart(2, '0');
                    const dd = String(v.getDate()).padStart(2, '0');
                    newVenc = `${yyyy}-${mm}-${dd}`;
                 }
              }
           } else {
              newVenc = "";
           }
         } else if (updated.nova_regra_tipo === 'PERSONALIZADO') {
            if (updated.nova_regra_personalizado_inicio && updated.nova_regra_personalizado_fim && updated.nova_regra_personalizado_vencimento) {
              const start = parseInt(updated.nova_regra_personalizado_inicio);
              const end = parseInt(updated.nova_regra_personalizado_fim);
              const payDay = parseInt(updated.nova_regra_personalizado_vencimento);
              
              if (!isNaN(start) && !isNaN(end) && !isNaN(payDay)) {
                let isMatch = false;
                if (start <= end) {
                   if (day >= start && day <= end) isMatch = true;
                } else { // Wrap around
                   if (day >= start || day <= end) isMatch = true;
                }
                
                if (isMatch) {
                    let pMonth = month;
                    let pYear = year;
                    
                    // Default to next month as per example
                    pMonth = month + 1;
                    if (pMonth > 12) { pMonth = 1; pYear += 1; }
                    
                    const v = new Date(pYear, pMonth - 1, payDay);
                    const yyyy = v.getFullYear();
                    const mm = String(v.getMonth() + 1).padStart(2, '0');
                    const dd = String(v.getDate()).padStart(2, '0');
                    newVenc = `${yyyy}-${mm}-${dd}`;
                }
              }
            } else {
              newVenc = "";
            }
          }
         return { ...updated, vencimento: newVenc };
       }
       return fd;
    });
    setFilesData(newData);
  };

  const handleImport = async () => {
    // Validate
    setErrorMessage(null);
    const missing = filesData.find((d) => !d.vencimento || !d.previsao);
    if (missing) {
      setErrorMessage(
        "Por favor, preencha as datas de previsão de recebimento e data de pagamento para todos os CT-es.",
      );
      return;
    }

    setIsProcessing(true);
    try {
      const itemsToCheck = filesData.map(f => ({
        cte: f.cte,
        nota_fiscal: f.nota_fiscal,
        chave_cte: f.chave_cte,
        referenced_chave_cte: f.referenced_chave_cte,
        is_supplementary: f.is_supplementary
      })).filter(item => item.nota_fiscal || item.referenced_chave_cte);

      const checkRes = await fetch("/api/viagens/verificar-nfs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: itemsToCheck }),
      });

      if (!checkRes.ok) {
        throw new Error("Erro ao verificar duplicidade de Notas Fiscais no histórico.");
      }

      const { conflitos } = await checkRes.json();

      if (conflitos && conflitos.length > 0) {
        setConflictQueue(conflitos);
        setCurrentConflictIdx(0);
        setIsProcessing(false);
        return;
      }

      await proceedWithSave(filesData);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Erro ao iniciar importação.");
      setIsProcessing(false);
    }
  };

  const proceedWithSave = async (dataToSave: any[]) => {
    setIsProcessing(true);
    try {
      const chunkSize = 50;
      const totalItems = dataToSave.length;
      
      for (let i = 0; i < totalItems; i += chunkSize) {
        const chunk = dataToSave.slice(i, i + chunkSize);
        const res = await fetch("/api/viagens/importar-xml", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ viagens: chunk }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.error || `Erro ao importar lote ${Math.floor(i/chunkSize) + 1}`);
        }
      }

      onImportComplete();
      window.dispatchEvent(new CustomEvent("duplicates-updated"));
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Erro ao salvar CT-es.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResolveConflict = async (option: 1 | 2 | 3 | 4) => {
    const activeConflict = conflictQueue[currentConflictIdx];
    if (!activeConflict) return;

    const nfNum = activeConflict.nota_fiscal;
    const novoCteNum = activeConflict.novo_cte;
    const currentFilesData = [...filesData];
    const primaryCteId = activeConflict.previousCtes[0]?.id || null;

    let updatedFiles = currentFilesData;

    if (option === 1) {
      updatedFiles = currentFilesData.filter(f => String(f.cte) !== String(novoCteNum));
      setFilesData(updatedFiles);
      alert(`⚠️ Arquivo descartado: O CT-e de número ${novoCteNum} (NF ${nfNum || "não identificada"}) foi descartado e não será registrado.`);
    } 
    else if (option === 2) {
      updatedFiles = currentFilesData.map(f => {
        if (String(f.cte) === String(novoCteNum)) {
          const extra: any = {};
          if (activeConflict.existing_complement) {
            extra.substitute_id = activeConflict.existing_complement.id;
          }
          return {
            ...f,
            is_complemento: true,
            parent_cte_id: primaryCteId,
            ...extra
          };
        }
        return f;
      });
      setFilesData(updatedFiles);
      if (activeConflict.existing_complement) {
        alert(`♻️ Substituição de Complementar: O CT-e complementar nº ${activeConflict.existing_complement.cte} foi substituído pelo novo de número ${novoCteNum}.`);
      } else {
        alert(`✅ CT-e Complementar: O CT-e de número ${novoCteNum} foi registrado como complemento da Nota Fiscal nº ${nfNum || "não identificada"}.`);
      }
    } 
    else if (option === 3) {
      updatedFiles = currentFilesData.map(f => {
        if (String(f.cte) === String(novoCteNum)) {
          return {
            ...f,
            substitute_id: primaryCteId
          };
        }
        return f;
      });
      setFilesData(updatedFiles);
      alert(`🔄 CT-e Substituto: O CT-e de número ${novoCteNum} substituirá o registro anterior da Nota Fiscal nº ${nfNum || "não identificada"} no histórico.`);
    } 
    else if (option === 4) {
      setConflictQueue([]);
      setCurrentConflictIdx(0);
      alert("❌ Operação cancelada pelo usuário. Nenhum dado foi salvo.");
      return;
    }

    const nextIdx = currentConflictIdx + 1;
    if (nextIdx < conflictQueue.length) {
      setCurrentConflictIdx(nextIdx);
    } else {
      setConflictQueue([]);
      setCurrentConflictIdx(0);
      
      if (updatedFiles.length > 0) {
        await proceedWithSave(updatedFiles);
      } else {
        alert("⚠️ Todos os arquivos foram descartados.");
        onClose();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 w-full max-w-[95vw] shadow-xl max-h-[95vh] flex flex-col">
        <div className="flex justify-between items-center mb-6 shrink-0">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center">
            <FileCode2 className="h-6 w-6 mr-2 text-indigo-600" />
            Importar CT-e (XML)
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:text-slate-300 transition-colors p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-6 pr-2 mb-6">
          {errorMessage && (
            <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 p-4 rounded-xl text-sm font-semibold flex items-center shrink-0">
              <AlertCircle className="w-5 h-5 mr-2 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-center w-full shrink-0">
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-indigo-300 dark:border-indigo-500/30 border-dashed rounded-2xl cursor-pointer bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <Upload className="w-8 h-8 mb-3 text-indigo-500" />
                <p className="mb-2 text-sm text-indigo-700 font-medium">
                  <span className="font-bold">Clique para enviar</span> ou
                  arraste os arquivos
                </p>
                <p className="text-xs text-indigo-500">Arquivos XML de CT-e</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".xml"
                multiple
                onChange={handleFileChange}
              />
            </label>
          </div>

          {filesData.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
              {(() => {
                const semRegra = Array.from(new Set(filesData.filter(d => !d.has_regra && d.cliente.cnpj).map(d => d.cliente.cnpj))).map(cnpj => filesData.find(d => d.cliente.cnpj === cnpj)!);
                if (semRegra.length === 0) return null;
                return (
                   <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4 mb-6">
                     <h4 className="font-bold text-orange-800 dark:text-orange-300 mb-2 flex items-center">
                       <AlertCircle className="w-5 h-5 mr-2" />
                       Alguns clientes não possuem regra de dias de vencimento
                     </h4>
                     <p className="text-orange-700 dark:text-orange-400 text-sm mb-4">
                       Defina os dias corridos para salvar o padrão e auto-preencher os próximos XMLs.
                     </p>
                     <div className="space-y-3">
                       {semRegra.map((d, idx) => (
                         <div key={idx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-orange-200/50 dark:border-orange-800/50 pb-3 sm:pb-2 last:border-0 last:pb-0 gap-2 sm:gap-4">
                           <span className="text-sm font-bold text-slate-700 dark:text-slate-300 w-full sm:w-1/3 truncate" title={d.cliente.razao_social}>{d.cliente.razao_social}</span>
                           <div className="flex flex-1 flex-col sm:flex-row items-start sm:items-center w-full sm:w-auto gap-2 justify-end">
                             <select
                               className="border border-orange-300 dark:border-orange-700 rounded-lg px-2 py-1.5 w-full sm:w-auto focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-sm"
                               value={d.nova_regra_tipo}
                               onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_tipo', e.target.value)}
                             >
                               <option value="DIAS">Dias corridos</option>
                               <option value="QUINZENA">Quinzena</option>
                               <option value="PERSONALIZADO">Personalizado</option>
                             </select>
                             
                             {d.nova_regra_tipo === 'DIAS' && (
                               <input
                                 type="number"
                                 placeholder="Dias corridos"
                                 className="border border-orange-300 dark:border-orange-700 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-sm w-full sm:w-32"
                                 value={d.nova_regra_dias}
                                 onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_dias', e.target.value)}
                               />
                             )}
                             
                             {d.nova_regra_tipo === 'PERSONALIZADO' && (
                                <div className="flex gap-2 w-full sm:w-auto">
                                  <input
                                    type="number"
                                    placeholder="Dia Início"
                                    className="border border-orange-300 dark:border-orange-700 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-xs w-full sm:w-24"
                                    value={d.nova_regra_personalizado_inicio || ""}
                                    onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_personalizado_inicio', e.target.value)}
                                  />
                                  <input
                                    type="number"
                                    placeholder="Dia Fim"
                                    className="border border-orange-300 dark:border-orange-700 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-xs w-full sm:w-24"
                                    value={d.nova_regra_personalizado_fim || ""}
                                    onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_personalizado_fim', e.target.value)}
                                  />
                                  <input
                                    type="number"
                                    placeholder="Vencimento"
                                    className="border border-orange-300 dark:border-orange-700 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-xs w-full sm:w-24"
                                    value={d.nova_regra_personalizado_vencimento || ""}
                                    onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_personalizado_vencimento', e.target.value)}
                                  />
                                </div>
                              )}
                              {d.nova_regra_tipo === 'QUINZENA' && (
                               <div className="flex gap-2 w-full sm:w-auto">
                                 <input
                                   type="number"
                                   placeholder="Dia (NF 01 a 15)"
                                   className="border border-orange-300 dark:border-orange-700 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-xs w-full sm:w-32"
                                   value={d.nova_regra_quinzena_dia_15}
                                   onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_quinzena_dia_15', e.target.value)}
                                 />
                                 <input
                                   type="number"
                                   placeholder="Dia (NF 16 a 31)"
                                   className="border border-orange-300 dark:border-orange-700 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-orange-500 bg-white dark:bg-slate-900 text-xs w-full sm:w-32"
                                   value={d.nova_regra_quinzena_dia_31}
                                   onChange={(e) => handleSetRegra(d.cliente.cnpj, 'nova_regra_quinzena_dia_31', e.target.value)}
                                 />
                               </div>
                             )}
                           </div>
                         </div>
                       ))}
                     </div>
                   </div>
                );
              })()}

              {(() => {
                const nfs = filesData.map(d => d.nota_fiscal).filter(Boolean);
                const ctes = filesData.map(d => String(d.cte)).filter(Boolean);
                
                const duplicateNfs = nfs.filter((nf, index) => nfs.indexOf(nf) !== index);
                const duplicateCtes = ctes.filter((cte, index) => ctes.indexOf(cte) !== index);
                
                const uniqueDuplicateNfs = Array.from(new Set(duplicateNfs));
                const uniqueDuplicateCtes = Array.from(new Set(duplicateCtes));
                
                if (uniqueDuplicateNfs.length === 0 && uniqueDuplicateCtes.length === 0) return null;
                
                return (
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-6">
                    <h4 className="font-bold text-amber-800 dark:text-amber-300 mb-2 flex items-center text-sm">
                      <Copy className="w-4 h-4 mr-2" />
                      Atenção: Duplicatas detectadas nesta seleção
                    </h4>
                    <ul className="text-amber-700 dark:text-amber-400 text-xs list-disc list-inside space-y-1">
                      {uniqueDuplicateNfs.length > 0 && (
                        <li>{uniqueDuplicateNfs.length} grupos de Notas Fiscais com múltiplos CT-es.</li>
                      )}
                      {uniqueDuplicateCtes.length > 0 && (
                        <li>{uniqueDuplicateCtes.length} números de CT-e repetidos.</li>
                      )}
                    </ul>
                  </div>
                );
              })()}

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  CT-es Carregados ({filesData.length})
                </h3>
                <div className="flex items-center space-x-2 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Aplicar data a todos:
                  </span>
                  <input
                    type="date"
                    onChange={(e) => handleApplyToAll(e.target.value)}
                    className="border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left whitespace-nowrap">
                  <thead className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                    <tr>
                      <th className="pb-2 pr-4">CT-e</th>
                      <th className="pb-2 pr-4">Nota Fiscal</th>
                      <th className="pb-2 pr-4">Cliente</th>
                      <th className="pb-2 pr-4">Rotas/Produto</th>
                      <th className="pb-2 pr-4">Veículo</th>
                      <th className="pb-2 pr-4">Valor</th>
                      <th className="pb-2 pr-4">Data Emissão</th>
                      <th className="pb-2 text-right pr-4">Data de Pagamento *</th>
                      <th className="pb-2 text-right">Previsão de Recebimento</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 pt-2">
                    {filesData.map((d, idx) => {
                      const isNfDuplicate = d.nota_fiscal && filesData.filter(f => f.nota_fiscal === d.nota_fiscal).length > 1;
                      const isCteDuplicate = d.cte && filesData.filter(f => String(f.cte) === String(d.cte)).length > 1;
                      const isDuplicate = isNfDuplicate || isCteDuplicate;
                      
                      return (
                        <tr key={idx} className={cn(isDuplicate ? "bg-orange-50/30 dark:bg-orange-500/5" : "")}>
                          <td className="py-3 pr-4 font-bold text-slate-900 dark:text-slate-100">
                             <div className="flex flex-col">
                               <span>{d.cte || "-"}</span>
                               {isCteDuplicate && (
                                 <span className="text-[10px] text-orange-600 font-bold flex items-center">
                                   <AlertCircle className="w-3 h-3 mr-1" /> Duplicado
                                 </span>
                               )}
                             </div>
                          </td>
                          <td className="py-3 pr-4">
                            <span className={cn(
                              "px-2 py-0.5 rounded-md text-[10px] font-bold inline-flex flex-col",
                              isNfDuplicate 
                                ? "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                            )}>
                              {d.nota_fiscal || "N/A"}
                            </span>
                          </td>
                          <td
                            className="py-3 pr-4 text-slate-600 dark:text-slate-300 truncate max-w-[200px]"
                            title={d.cliente.razao_social}
                          >
                            {d.cliente.razao_social || "Desconhecido"}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="text-xs text-slate-900 dark:text-slate-100 font-medium">{d.coleta || "..."} ➔ {d.destino || "..."}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[150px]">{d.produto || "..."}</div>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">CM: {d.cm || "N/A"}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">{d.placas_carretas || "..."}</div>
                          </td>
                          <td className="py-3 pr-4 text-emerald-600 font-bold">
                            R$ {d.total}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                            {d.data_nf ? d.data_nf.split('-').reverse().join('/') : "-"}
                          </td>
                          <td className="py-3 pr-4 text-right">
                            <input
                              type="date"
                              required
                              value={d.vencimento}
                              onChange={(e) =>
                                handleVencimentoChange(idx, e.target.value)
                              }
                              className="border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="py-3 text-right">
                            <input
                              type="date"
                              required
                              value={d.previsao || ""}
                              onChange={(e) =>
                                handlePrevisaoChange(idx, e.target.value)
                              }
                              className="border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-between items-center pt-6 border-t border-slate-100 dark:border-slate-700/50 shrink-0">
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {filesData.length > 0 ? `${filesData.length} XML(s) carregado(s)` : "Nenhum XML carregado"}
            </div>
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="px-6 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50 transition-colors text-sm"
                disabled={isProcessing}
              >
                Cancelar
              </button>
              <button
                onClick={handleImport}
                disabled={isProcessing || filesData.length === 0}
                className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors text-sm inline-flex items-center"
              >
                <Check className="w-4 h-4 mr-2" />
                {isProcessing ? "Importando..." : "Importar CT-es"}
              </button>
            </div>
          </div>
        </div>
        <CteConflictModal
          isOpen={conflictQueue.length > 0}
          conflict={conflictQueue[currentConflictIdx]}
          currentCount={currentConflictIdx + 1}
          totalCount={conflictQueue.length}
          onSelectOption={handleResolveConflict}
        />
      </div>
  );
}
