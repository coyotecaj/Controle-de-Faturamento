import React, { useState, useEffect } from "react";
import { Plus, Trash2, FileText, ExternalLink, Calendar, DollarSign, Upload, AlertCircle, Info, LogIn } from "lucide-react";
import { initAuth, googleSignIn, logoutGoogle, auth } from "../lib/googleAuth";
import { uploadToGoogleDrive } from "../lib/googleDrive";
import { User } from "firebase/auth";
import { NumericFormat } from "react-number-format";

interface MotoristaAtivo {
  id: number;
  nome: string;
  cm: string;
  placas_carretas: string;
  ativo: number;
}

interface Infracao {
  id: number;
  motorista_id: number | null;
  motorista_nome: string;
  cm: string | null;
  placas_carretas: string | null;
  valor: number;
  data_infracao: string | null;
  observacao: string | null;
  pdf_url: string | null;
  pdf_drive_id: string | null;
  created_at: string;
}

export function Infracoes() {
  const [drivers, setDrivers] = useState<MotoristaAtivo[]>([]);
  const [infracoes, setInfracoes] = useState<Infracao[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(true);
  const [loadingInfracoes, setLoadingInfracoes] = useState(true);

  // Form State
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [formCm, setFormCm] = useState("");
  const [formPlacas, setFormPlacas] = useState("");
  const [formValor, setFormValor] = useState<number | "">("");
  const [formDataInfracao, setFormDataInfracao] = useState("");
  const [formObservacao, setFormObservacao] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Auth & Upload state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [savingInfracao, setSavingInfracao] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    fetchDrivers();
    fetchInfracoes();

    // Init the Google auth states
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const fetchDrivers = async () => {
    setLoadingDrivers(true);
    try {
      const res = await fetch("/api/motoristas/ativos-viagens");
      if (res.ok) {
        const data = await res.json();
        setDrivers(data);
      }
    } catch (e) {
      console.error("Erro ao buscar motoristas com viagens:", e);
    } finally {
      setLoadingDrivers(false);
    }
  };

  const fetchInfracoes = async () => {
    setLoadingInfracoes(true);
    try {
      const res = await fetch("/api/infracoes");
      if (res.ok) {
        const data = await res.json();
        setInfracoes(data);
      }
    } catch (e) {
      console.error("Erro ao buscar infrações:", e);
    } finally {
      setLoadingInfracoes(false);
    }
  };

  const handleDriverChange = (driverId: string) => {
    setSelectedDriverId(driverId);
    if (!driverId) {
      setFormCm("");
      setFormPlacas("");
      return;
    }

    const driver = drivers.find((d) => d.id === Number(driverId));
    if (driver) {
      setFormCm(driver.cm || "");
      setFormPlacas(driver.placas_carretas || "");
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setAccessToken(result.accessToken);
        setAuthError(null);
      }
    } catch (e: any) {
      console.error("Login falhou:", e);
      const errMsg = e?.message || "";
      if (errMsg.includes("popup-closed-by-user")) {
        setAuthError(
          "O pop-up de login do Google foi fechado antes da conclusão. Para salvar os PDFs no Google Drive, por favor tente novamente e conclua o fluxo na janela aberta."
        );
      } else if (errMsg.includes("popup-blocked")) {
        setAuthError(
          "O navegador bloqueou o pop-up de autenticação do Google Drive. Ative a exibição de pop-ups para este site e tente novamente."
        );
      } else {
        setAuthError(
          `Falha na conexão com o Google Drive: ${e?.message || "Erro desconhecido. Verifique suas conexões."}`
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await logoutGoogle();
      setGoogleUser(null);
      setAccessToken(null);
    } catch (e) {
      console.error("Logout falhou:", e);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file && file.type === "application/pdf") {
      setSelectedFile(file);
    } else if (file) {
      alert("Apenas arquivos no formato PDF são permitidos.");
      e.target.value = "";
    }
  };

  const handleSaveInfracao = async () => {
    if (!selectedDriverId) {
      alert("Por favor, selecione um motorista.");
      return;
    }
    if (formValor === "" || Number(formValor) <= 0) {
      alert("Por favor, informe um valor maior que zero para a infração.");
      return;
    }
    if (!formDataInfracao) {
      alert("Por favor, selecione a data da infração.");
      return;
    }

    const driver = drivers.find((d) => d.id === Number(selectedDriverId));
    if (!driver) return;

    setSavingInfracao(true);

    let pdf_url: string | null = null;
    let pdf_drive_id: string | null = null;

    try {
      // If there's a file, we require Google Account connection to save in Google Drive
      if (selectedFile) {
        if (!accessToken) {
          alert("Por favor, conecte-se ao seu Google Drive no botão indicado para salvar o PDF.");
          setSavingInfracao(false);
          return;
        }

        setIsUploading(true);
        const fileName = `Infracao_${driver.nome.replace(/\s+/g, "_")}_${formDataInfracao}.pdf`;
        const uploadResult = await uploadToGoogleDrive(accessToken, selectedFile, fileName);
        pdf_url = uploadResult.webViewLink;
        pdf_drive_id = uploadResult.id;
        setIsUploading(false);
      }

      // Save to server
      const payload = {
        motorista_id: driver.id,
        motorista_nome: driver.nome,
        cm: formCm || null,
        placas_carretas: formPlacas || null,
        valor: Number(formValor),
        data_infracao: formDataInfracao,
        observacao: formObservacao || null,
        pdf_url,
        pdf_drive_id,
      };

      const res = await fetch("/api/infracoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Erro ao salvar infração no banco de dados.");
      }

      // Clear Form state
      setSelectedDriverId("");
      setFormCm("");
      setFormPlacas("");
      setFormValor("");
      setFormDataInfracao("");
      setFormObservacao("");
      setSelectedFile(null);

      // Reload
      await fetchInfracoes();
      alert("Infração adicionada com sucesso!");
    } catch (e: any) {
      console.error(e);
      alert(e.message || "Erro desconhecido ao processar infração.");
    } finally {
      setIsUploading(false);
      setSavingInfracao(false);
    }
  };

  const handleDeleteInfracao = async (id: number) => {
    if (!window.confirm("Tem certeza que deseja excluir este registro de infração?")) return;

    try {
      const res = await fetch(`/api/infracoes/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setInfracoes(infracoes.filter((i) => i.id !== id));
      } else {
        alert("Erro ao remover infração.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(val);
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Controle de Infrações
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Lance e acompanhe infrações notificadas por clientes aos motoristas cadastrados.
          </p>
        </div>
        
        {/* Google Authentication Section */}
        <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded-2xl shadow-sm">
          {googleUser ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-[10px] font-bold text-emerald-500 block">● GOOGLE DRIVE ATIVO</span>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block max-w-[150px] truncate">
                  {googleUser.email}
                </span>
              </div>
              <button
                onClick={handleGoogleLogout}
                className="text-xs hover:text-red-500 text-slate-400 font-bold border-0 bg-transparent cursor-pointer transition-colors outline-none"
              >
                Desconectar
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleLogin}
              disabled={isLoggingIn}
              className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-650 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-500/30 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-sm outline-none"
            >
              <LogIn className="w-3.5 h-3.5" />
              {isLoggingIn ? "Conectando..." : "Conectar Google Drive para PDF"}
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200/50 dark:border-rose-200/25 p-4 rounded-2xl flex items-start gap-3.5 relative animate-in slide-in-from-top-2 duration-300">
          <AlertCircle className="w-5 h-5 text-rose-500 dark:text-rose-450 shrink-0 mt-0.5" />
          <div className="flex-1 pr-8">
            <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-0.5">Aviso de Autenticação</span>
            <p className="text-xs text-rose-700 dark:text-rose-350 font-semibold leading-relaxed">
              {authError}
            </p>
          </div>
          <button
            onClick={() => setAuthError(null)}
            className="absolute top-3 right-3 text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 font-black text-xs bg-transparent border-0 cursor-pointer outline-none px-2 py-1 rounded"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Formulário de Registro */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 h-fit">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-600" /> Nova Infração
          </h2>

          <div className="space-y-4">
            {/* Motorista */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-450 uppercase mb-1.5">
                Nome do Motorista
              </label>
              {loadingDrivers ? (
                <div className="text-xs text-slate-400 font-bold py-2">Carregando motoristas com viagens...</div>
              ) : (
                <select
                  value={selectedDriverId}
                  onChange={(e) => handleDriverChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <option value="" className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900">
                    Selecione um motorista...
                  </option>
                  {drivers.map((d) => (
                    <option
                      key={d.id}
                      value={d.id}
                      className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900"
                    >
                      {d.nome}
                    </option>
                  ))}
                </select>
              )}
              <p className="text-[10px] text-slate-450 font-semibold mt-1">
                Apenas motoristas cadastrados que já realizaram viagens são exibidos.
              </p>
            </div>

            {/* Read-only Pre-filled details */}
            <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 dark:bg-slate-800/25 rounded-xl border border-slate-100 dark:border-slate-800/40">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">CM (Placa Tração)</span>
                <span className="text-sm font-mono font-bold text-slate-700 dark:text-slate-200 block mt-0.5">
                  {formCm || "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Placa Carreta(s)</span>
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block mt-0.5 truncate" title={formPlacas}>
                  {formPlacas || "—"}
                </span>
              </div>
            </div>

            {/* Valor da Infração */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-450 uppercase mb-1.5">
                Valor da Infração (R$)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-450 text-sm font-extrabold select-none">
                  R$
                </span>
                <NumericFormat
                  value={formValor}
                  onValueChange={(values) => {
                    setFormValor(values.value !== "" ? Number(values.value) : "");
                  }}
                  thousandSeparator="."
                  decimalSeparator=","
                  decimalScale={2}
                  fixedDecimalScale={true}
                  allowNegative={false}
                  placeholder="0,00"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent pl-10 pr-3 py-2.5 text-sm font-bold focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Data da Infração */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-450 uppercase mb-1.5">
                Data do Cometimento
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={formDataInfracao}
                  onChange={(e) => setFormDataInfracao(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
                />
              </div>
            </div>

            {/* Campo de Observação */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-450 uppercase mb-1.5">
                Campo de Observação
              </label>
              <textarea
                value={formObservacao}
                onChange={(e) => setFormObservacao(e.target.value)}
                placeholder="Detalhes ou observações sobre o motivo/local da infração..."
                rows={3}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-800 dark:text-slate-100 resize-none font-medium leading-relaxed"
              />
            </div>

            {/* Anexar PDF */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-450 uppercase">
                Anexar Notificação (PDF)
              </label>
              
              {!googleUser && (
                <div className="bg-orange-50 dark:bg-orange-500/10 border border-orange-200/50 dark:border-orange-500/20 p-3 rounded-xl flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-orange-700 dark:text-orange-400 font-semibold leading-relaxed">
                    Você deve conectar sua conta Google no topo para fazer upload do anexo diretamente ao seu Google Drive.
                  </p>
                </div>
              )}

              <div className="border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800/10 transition-all rounded-xl p-4 text-center cursor-pointer relative group">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileChange}
                  disabled={!googleUser}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                />
                <Upload className="w-6 h-6 mx-auto text-slate-400 group-hover:text-indigo-500 mb-2" />
                <span className="text-xs text-slate-600 dark:text-slate-300 font-bold block max-w-full truncate">
                  {selectedFile ? selectedFile.name : "Selecionar arquivo PDF"}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold block mt-1">
                  {selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : "Tamanho máximo sugerido (10MB)"}
                </span>
              </div>
            </div>

            {/* Botão de Enviar */}
            <button
              onClick={handleSaveInfracao}
              disabled={savingInfracao}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
            >
              <Plus className="w-4.5 h-4.5" />
              {savingInfracao ? "Registrando..." : "Adicionar Infração"}
            </button>
          </div>
        </div>

        {/* Listagem de Registros */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col overflow-hidden min-h-[450px]">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-50/50 dark:bg-slate-800/10">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" /> Histórico de Infrações
              </h2>
              <p className="text-xs font-semibold text-slate-400 block mt-1">
                Visualização detalhada dos lançamentos ativos e documentos anexos.
              </p>
            </div>
            
            <div className="bg-indigo-50 dark:bg-indigo-950/40 rounded-xl px-4 py-2 border border-indigo-100 dark:border-indigo-800/40 text-center sm:text-right shrink-0">
              <span className="text-[10px] font-extrabold tracking-wider uppercase text-indigo-600 dark:text-indigo-300 block">Total de Multas</span>
              <span className="text-sm sm:text-base font-black text-indigo-900 dark:text-indigo-100 block mt-0.5">
                {formatCurrency(infracoes.reduce((acc, curr) => acc + curr.valor, 0))}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-x-auto">
            {loadingInfracoes ? (
              <div className="p-12 text-center text-slate-400 font-bold">
                Carregando histórico de lançamentos...
              </div>
            ) : infracoes.length === 0 ? (
              <div className="p-12 flex flex-col items-center justify-center text-center max-w-md mx-auto">
                <Info className="w-8 h-8 text-indigo-400 mb-3" />
                <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-250">Nenhuma infração registrada</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Lance infrações usando o formulário à esquerda. Elas serão salvas localmente e sincronizadas com a nuvem do cliente.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[650px]">
                <thead>
                  <tr className="border-b border-slate-150 dark:border-slate-850 bg-slate-50/25 dark:bg-slate-900/50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-3.5">Motorista</th>
                    <th className="px-6 py-3.5">Placas (CM / Carreta)</th>
                    <th className="px-6 py-3.5">Lanc. / Data</th>
                    <th className="px-6 py-3.5">Observação</th>
                    <th className="px-6 py-3.5 text-right">Valor</th>
                    <th className="px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {infracoes.map((inf) => (
                    <tr key={inf.id} className="hover:bg-slate-50/55 dark:hover:bg-slate-800/10 transition-colors">
                      <td className="px-6 py-4">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase">
                          {inf.motorista_nome}
                        </div>
                        {inf.pdf_url && (
                          <a
                            href={inf.pdf_url}
                            target="_blank"
                            referrerPolicy="no-referrer"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline mt-1 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded-md"
                          >
                            <FileText className="w-3 h-3" /> Ver Notificação
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </td>
                      <td className="px-6 py-4 space-y-1">
                        <div className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                          CM: <span className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-indigo-600 dark:text-indigo-400">{inf.cm || "—"}</span>
                        </div>
                        <div className="text-[10px] font-bold text-slate-450 truncate max-w-[200px]" title={inf.placas_carretas || ""}>
                          Carretas: {inf.placas_carretas || "—"}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {formatDate(inf.data_infracao)}
                        </div>
                        <span className="text-[9px] font-semibold text-slate-400 block mt-1">
                          Ref: {formatDate(inf.created_at.substring(0, 10))}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 max-w-[220px] line-clamp-2 leading-relaxed" title={inf.observacao || ""}>
                          {inf.observacao || <span className="text-slate-350 italic">Nenhuma observação</span>}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-black text-rose-600 dark:text-rose-400">
                          {formatCurrency(inf.valor)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleDeleteInfracao(inf.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg border-0 bg-transparent cursor-pointer transition-colors outline-none"
                          title="Excluir Registro"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
