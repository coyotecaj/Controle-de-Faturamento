import React, { useState, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import { NumericFormat } from "react-number-format";
import {
  Settings,
  Trash2,
  RefreshCw,
  Users,
  Truck,
  CarFront,
  Package,
  FileText,
  Map,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Database,
  Download,
  Upload,
  FileSpreadsheet,
  Mail,
  Clock,
  Plus,
  Play,
  Eye,
  AlertCircle,
  Shield,
  Edit2,
  Lock,
  UserX,
  UserPlus,
  HardDrive,
  Cloud,
  Building,
  Layers,
  Check,
  X
} from "lucide-react";

export function Configuracoes() {
  const [options, setOptions] = useState({
    viagens: true,
    clientes: true,
    motoristas: true,
    produtos: true,
    faturas: true,
    tarifas: false, // Default false to avoid resetting import rates by accident
  });

  const [resetAll, setResetAll] = useState(true);
  const [confirmText, setConfirmText] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  // Email configurations states
  const [emailConfig, setEmailConfig] = useState({
    id: 1,
    meta_faturamento: 6000000.00,
    horario_envio_1: "12:00",
    horario_envio_2: "18:00",
    ativo: 1,
    incluir_resumo_metas: 1,
    incluir_evolucao_diaria: 1,
    incluir_faturamento_motorista: 1,
    incluir_faturamento_cliente: 1,
    smtp_host: "",
    smtp_port: "",
    smtp_user: "",
    smtp_pass: "",
    smtp_from_email: ""
  });
  const [destinatarios, setDestinatarios] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [newDestName, setNewDestName] = useState("");
  const [newDestEmail, setNewDestEmail] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [recipientToDelete, setRecipientToDelete] = useState<number | null>(null);
  const [testError, setTestError] = useState("");
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [showSmtpSettings, setShowSmtpSettings] = useState(false);

  // Database and storage stats states
  const [stats, setStats] = useState<{
    dbSize: number;
    diskTotal: number;
    diskUsed: number;
    diskFree: number;
    totalRows?: number;
    pendingSyncCount?: number;
    firestoreLimitBytes?: number;
    estimatedFirestoreSize?: number;
    tableStats?: { table: string; label: string; count: number; estimatedSize: number; }[];
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const res = await fetch("/api/database-stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (e) {
      console.error("Failed to fetch database stats:", e);
    } finally {
      setStatsLoading(false);
    }
  };

  const formatBytes = (bytes: number, decimals = 2) => {
    if (!bytes || bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    if (Math.abs(i) === Infinity || isNaN(i)) return "0 Bytes";
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[Math.min(i, sizes.length - 1)];
  };

  const calculateUsagePercent = (used: number, total: number) => {
    if (!total || total === 0) return "0";
    return ((used / total) * 100).toFixed(1);
  };

  // System users and permissions management states
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [userLoading, setUserLoading] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isEditingUser, setIsEditingUser] = useState<any | null>(null);
  const [userForm, setUserForm] = useState({
    username: "",
    senha: "123",
    nome: "",
    role: "OPERADOR",
    visualizar_dashboard: true,
    visualizar_calendario: true,
    gerenciar_viagens: true,
    gerenciar_clientes: true,
    gerenciar_motoristas: true,
    gerenciar_tarifas: true,
    gerenciar_faturas: true,
    ver_exclusoes: true,
    gerenciar_configuracoes: false,
    ativo: true
  });

  const fetchUsuarios = async () => {
    try {
      const res = await fetch("/api/usuarios-sistema");
      if (res.ok) {
        const data = await res.json();
        setUsuarios(data);
      }
    } catch (e) {
      console.error("Failed to fetch system users:", e);
    }
  };

  const handleOpenAddUser = () => {
    setIsEditingUser(null);
    setUserForm({
      username: "",
      senha: "123",
      nome: "",
      role: "OPERADOR",
      visualizar_dashboard: true,
      visualizar_calendario: true,
      gerenciar_viagens: true,
      gerenciar_clientes: true,
      gerenciar_motoristas: true,
      gerenciar_tarifas: true,
      gerenciar_faturas: true,
      ver_exclusoes: true,
      gerenciar_configuracoes: false,
      ativo: true
    });
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (usr: any) => {
    setIsEditingUser(usr);
    setUserForm({
      username: usr.username,
      senha: usr.senha,
      nome: usr.nome || "",
      role: usr.role || "OPERADOR",
      visualizar_dashboard: usr.visualizar_dashboard === 1,
      visualizar_calendario: usr.visualizar_calendario === 1,
      gerenciar_viagens: usr.gerenciar_viagens === 1,
      gerenciar_clientes: usr.gerenciar_clientes === 1,
      gerenciar_motoristas: usr.gerenciar_motoristas === 1,
      gerenciar_tarifas: usr.gerenciar_tarifas === 1,
      gerenciar_faturas: usr.gerenciar_faturas === 1,
      ver_exclusoes: usr.ver_exclusoes === 1,
      gerenciar_configuracoes: usr.gerenciar_configuracoes === 1,
      ativo: usr.ativo === 1
    });
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.username.trim()) {
      alert("Por favor, preencha o campo de usuário.");
      return;
    }
    setUserLoading(true);
    try {
      const url = isEditingUser 
        ? `/api/usuarios-sistema/${isEditingUser.id}`
        : "/api/usuarios-sistema";
      const method = isEditingUser ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userForm)
      });

      if (res.ok) {
        setIsUserModalOpen(false);
        fetchUsuarios();
        setBackupSuccess(isEditingUser ? "Excelente! Usuário e permissões atualizados com sucesso." : "Excelente! Novo usuário cadastrado no sistema.");
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Erro ao salvar o usuário.");
      }
    } catch (err: any) {
      alert("Erro na requisição: " + err.message);
    } finally {
      setUserLoading(false);
    }
  };

  const handleDeleteUser = async (id: number, username: string) => {
    const currentAuthUser = localStorage.getItem("authUser");
    if (username.toLowerCase() === "admin") {
      alert("O usuário 'admin' padrão não pode ser excluído por segurança.");
      return;
    }
    if (currentAuthUser && username.toLowerCase() === currentAuthUser.toLowerCase()) {
      alert("Você não pode excluir o seu próprio usuário logado no momento.");
      return;
    }

    if (!window.confirm(`Deseja realmente remover o usuário "${username}" e todas as suas permissões?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/usuarios-sistema/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchUsuarios();
        setBackupSuccess("Usuário excluído com sucesso.");
      } else {
        const errData = await res.json();
        alert(errData.error || "Falha ao remover usuário.");
      }
    } catch (e: any) {
      alert("Erro ao remover: " + e.message);
    }
  };

  const handleToggleUserAtivo = async (id: number, username: string) => {
    const currentAuthUser = localStorage.getItem("authUser");
    if (username.toLowerCase() === "admin") {
      alert("O usuário 'admin' principal não pode ser inativado.");
      return;
    }
    if (currentAuthUser && username.toLowerCase() === currentAuthUser.toLowerCase()) {
      alert("Você não pode inativar a si mesmo enquanto estiver conectado.");
      return;
    }

    try {
      const res = await fetch(`/api/usuarios-sistema/${id}/toggle`, { method: "POST" });
      if (res.ok) {
        fetchUsuarios();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchEmailData = async () => {
    try {
      const res = await fetch("/api/configuracao-email");
      if (res.ok) {
        const data = await res.json();
        if (data.config) setEmailConfig(data.config);
        if (data.destinatarios) setDestinatarios(data.destinatarios);
        if (data.logs) setLogs(data.logs);
      }
    } catch (e) {
      console.error("Failed to fetch email configurations:", e);
    }
  };

  // Filiais management states
  const [filiais, setFiliais] = useState<{ id: number; nome: string; ativo: number }[]>([]);
  const [filiaisLoading, setFiliaisLoading] = useState(false);
  const [newFilialNome, setNewFilialNome] = useState("");
  const [editingFilial, setEditingFilial] = useState<{ id: number; nome: string; ativo: number } | null>(null);
  const [editFilialNome, setEditFilialNome] = useState("");

  const fetchFiliais = async () => {
    try {
      setFiliaisLoading(true);
      const res = await fetch("/api/filiais");
      if (res.ok) {
        const data = await res.json();
        setFiliais(data);
      }
    } catch (e) {
      console.error("Failed to fetch filiais:", e);
    } finally {
      setFiliaisLoading(false);
    }
  };

  const handleAddFilial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFilialNome.trim()) return;
    try {
      const res = await fetch("/api/filiais", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: newFilialNome.toUpperCase() })
      });
      if (res.ok) {
        setNewFilialNome("");
        fetchFiliais();
        setBackupSuccess("Filial cadastrada com sucesso!");
        setTimeout(() => setBackupSuccess(""), 4000);
      } else {
        const errData = await res.json();
        alert(errData.error || "Falha ao cadastrar filial.");
      }
    } catch (e: any) {
      alert("Erro ao cadastrar filial: " + e.message);
    }
  };

  const handleToggleFilialAtivo = async (id: number, currentAtivo: number) => {
    try {
      const res = await fetch(`/api/filiais/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ativo: currentAtivo === 1 ? 0 : 1 })
      });
      if (res.ok) {
        fetchFiliais();
      } else {
        const errData = await res.json();
        alert(errData.error || "Falha ao alterar status da filial.");
      }
    } catch (e: any) {
      console.error("Erro ao alterar status da filial:", e);
    }
  };

  const handleUpdateFilial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFilial || !editFilialNome.trim()) return;
    try {
      const res = await fetch(`/api/filiais/${editingFilial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: editFilialNome.toUpperCase() })
      });
      if (res.ok) {
        setEditingFilial(null);
        setEditFilialNome("");
        fetchFiliais();
        setBackupSuccess("Nome da filial atualizado com sucesso!");
        setTimeout(() => setBackupSuccess(""), 4000);
      } else {
        const errData = await res.json();
        alert(errData.error || "Falha ao atualizar filial.");
      }
    } catch (e: any) {
      alert("Erro ao atualizar filial: " + e.message);
    }
  };

  const handleDeleteFilial = async (id: number, nome: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir a filial "${nome}"? Isso pode afetar relatórios se houver registros vinculados a ela.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/filiais/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchFiliais();
        setBackupSuccess("Filial removida com sucesso.");
        setTimeout(() => setBackupSuccess(""), 4000);
      } else {
        const errData = await res.json();
        alert(errData.error || "Falha ao excluir filial.");
      }
    } catch (e: any) {
      alert("Erro ao excluir filial: " + e.message);
    }
  };

  useEffect(() => {
    fetchEmailData();
    fetchUsuarios();
    fetchStats();
    fetchFiliais();
  }, []);

  const handleSaveEmailConfig = async () => {
    setSavingConfig(true);
    setEmailConfigSuccess("");
    setEmailConfigError("");
    try {
      const res = await fetch("/api/configuracao-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailConfig)
      });
      if (res.ok) {
        setEmailConfigSuccess("Configurações do relatório salvas com sucesso!");
        fetchEmailData();
        setTimeout(() => setEmailConfigSuccess(""), 4000);
      } else {
        setEmailConfigError("Falha ao salvar as configurações.");
      }
    } catch (e: any) {
      setEmailConfigError("Erro ao salvar: " + e.message);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAddDestinatario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDestEmail) return;
    try {
      const res = await fetch("/api/configuracao-email/destinatarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: newDestName, email: newDestEmail })
      });
      if (res.ok) {
        setNewDestName("");
        setNewDestEmail("");
        fetchEmailData();
      } else {
        const errData = await res.json();
        alert(errData.error || "Falha ao adicionar destinatário.");
      }
    } catch (e: any) {
      alert("Erro ao adicionar: " + e.message);
    }
  };

  const handleToggleDestinatario = async (id: number) => {
    try {
      const res = await fetch(`/api/configuracao-email/destinatarios/${id}/toggle`, {
        method: "POST"
      });
      if (res.ok) {
        fetchEmailData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteDestinatario = async (id: number) => {
    try {
      const res = await fetch(`/api/configuracao-email/destinatarios/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        fetchEmailData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleTriggerTest = async () => {
    if (destinatarios.filter(d => d.ativo).length === 0) {
      setTestError("Por favor, ative pelo menos um destinatário na tabela ao lado para disparar o teste.");
      setIsErrorModalOpen(true);
      return;
    }
    setSendingTest(true);
    setTestResult(null);
    setTestError("");
    try {
      const res = await fetch("/api/configuracao-email/enviar-teste", {
        method: "POST"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPreviewHtml(data.htmlPreview);
        setTestResult(data.summary);
        setIsPreviewModalOpen(true);
        fetchEmailData();
      } else {
        setTestError(data.error || "Ocorreu um erro ao gerar o relatório teste.");
        setIsErrorModalOpen(true);
      }
    } catch (e: any) {
      setTestError("Erro de conexão ao disparar teste: " + e.message);
      setIsErrorModalOpen(true);
    } finally {
      setSendingTest(false);
    }
  };

  // Backup state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupSuccess, setBackupSuccess] = useState("");
  const [backupError, setBackupError] = useState("");

  // Email report settings local feedback
  const [emailConfigSuccess, setEmailConfigSuccess] = useState("");
  const [emailConfigError, setEmailConfigError] = useState("");

  const [usePeriodFilter, setUsePeriodFilter] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [exportOptions, setExportOptions] = useState({
    viagens: true,
    viagens_excluidas: true,
    produtos: true,
    motoristas: true,
    clientes: true,
    contatos_cliente: true,
    tarifas_br: true,
    faturas_receber: true,
    viagem_historico: true,
    historico_status: true,
    infracoes: true,
    usuarios_sistema: true,
    configuracao_relatorios_email: true,
    destinatarios_relatorios_email: true,
    relatorios_enviados_log: true,
  });

  const handleToggleExportOption = (key: keyof typeof exportOptions) => {
    setExportOptions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSelectAllExport = (value: boolean) => {
    setExportOptions({
      viagens: value,
      viagens_excluidas: value,
      produtos: value,
      motoristas: value,
      clientes: value,
      contatos_cliente: value,
      tarifas_br: value,
      faturas_receber: value,
      viagem_historico: value,
      historico_status: value,
      infracoes: value,
      usuarios_sistema: value,
      configuracao_relatorios_email: value,
      destinatarios_relatorios_email: value,
      relatorios_enviados_log: value,
    });
  };

  const getSafeExportRows = (key: string, rows: any[]) => {
    if (rows && rows.length > 0) {
      return rows;
    }
    // If the table is empty, return a placeholder row so that SheetJS can successfully write the spreadsheet
    switch (key) {
      case "viagens":
        return [{ "Mensagem": "Sem registros de viagens cadastrados" }];
      case "viagens_excluidas":
        return [{ "Mensagem": "Sem registros de exclusoes" }];
      case "produtos":
        return [{ "Mensagem": "Sem produtos cadastrados" }];
      case "motoristas":
        return [{ "Mensagem": "Sem motoristas cadastrados" }];
      case "clientes":
        return [{ "Mensagem": "Sem clientes cadastrados" }];
      case "contatos_cliente":
        return [{ "Mensagem": "Sem contatos cadastrados" }];
      case "tarifas_br":
        return [{ "Mensagem": "Sem tarifas cadastradas" }];
      case "faturas_receber":
        return [{ "Mensagem": "Sem faturas cadastradas" }];
      case "viagem_historico":
        return [{ "Mensagem": "Sem alteracoes de historico" }];
      case "historico_status":
        return [{ "Mensagem": "Sem historico de status" }];
      case "infracoes":
        return [{ "Mensagem": "Sem infracoes cadastradas" }];
      case "usuarios_sistema":
        return [{ "Mensagem": "Sem usuarios do sistema" }];
      case "configuracao_relatorios_email":
        return [{ "Mensagem": "Sem configuracao de relatorios de email" }];
      case "destinatarios_relatorios_email":
        return [{ "Mensagem": "Sem destinatarios de relatorios de email" }];
      case "relatorios_enviados_log":
        return [{ "Mensagem": "Sem logs de envio de email" }];
      default:
        return [{ "Mensagem": "Sem dados para exportar" }];
    }
  };

  const handleExportBackup = async () => {
    const selectedKeys = Object.entries(exportOptions)
      .filter(([_, value]) => value)
      .map(([key]) => key);

    if (selectedKeys.length === 0) {
      setBackupError("Selecione pelo menos um item para exportar.");
      return;
    }

    if (usePeriodFilter) {
      if (!startDate || !endDate) {
        setBackupError("Selecione as datas Inicial e Final para aplicar o filtro por período.");
        return;
      }
      if (startDate > endDate) {
        setBackupError("A Data Inicial não pode ser maior que a Data Final.");
        return;
      }
    }

    setBackupLoading(true);
    setBackupError("");
    setBackupSuccess("");
    try {
      let url = "/api/backup/export";
      if (usePeriodFilter) {
        url += `?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
      }

      const res = await fetch(url);
      if (!res.ok) {
        let errMsg = "Falha ao obter os dados do servidor.";
        try {
          const errData = await res.json();
          if (errData && errData.error) {
            errMsg = errData.error;
          }
        } catch (_) {}
        throw new Error(errMsg);
      }
      const data = await res.json();

      // Create a spreadsheet workbook using SheetJS
      const wb = XLSX.utils.book_new();

      const sheets = [
        { key: "viagens", name: "Viagens" },
        { key: "viagens_excluidas", name: "Exclusoes" },
        { key: "produtos", name: "Produtos" },
        { key: "motoristas", name: "Motoristas" },
        { key: "clientes", name: "Clientes" },
        { key: "contatos_cliente", name: "Contatos" },
        { key: "tarifas_br", name: "Tarifas" },
        { key: "faturas_receber", name: "Faturas" },
        { key: "viagem_historico", name: "Viagem_Historico" },
        { key: "historico_status", name: "Historico_Status" },
        { key: "infracoes", name: "Infracoes" },
        { key: "usuarios_sistema", name: "Usuarios_Sistema" },
        { key: "configuracao_relatorios_email", name: "Config_Email" },
        { key: "destinatarios_relatorios_email", name: "Destinatarios_Email" },
        { key: "relatorios_enviados_log", name: "Logs_Envio_Email" },
      ];

      let exportedSheetsCount = 0;
      sheets.forEach((sheet) => {
        if (exportOptions[sheet.key as keyof typeof exportOptions]) {
          const rawRows = data[sheet.key] || [];
          const rows = getSafeExportRows(sheet.key, rawRows);
          
          // Truncate cell contents exceeding Excel's 32,767 character limit to prevent export failure
          const cleanRows = rows.map((row: any) => {
            const cleanRow: any = {};
            for (const colKey in row) {
              if (Object.prototype.hasOwnProperty.call(row, colKey)) {
                let val = row[colKey];
                if (val !== null && val !== undefined) {
                  if (typeof val === "string") {
                    if (val.length > 32700) {
                      val = val.substring(0, 32700) + "... [Texto truncado, limite do Excel atingido]";
                    }
                  } else if (typeof val === "object") {
                    try {
                      const stringified = JSON.stringify(val);
                      if (stringified.length > 32700) {
                        val = stringified.substring(0, 32700) + "... [JSON truncado, limite do Excel atingido]";
                      }
                    } catch (_) {}
                  }
                }
                cleanRow[colKey] = val;
              }
            }
            return cleanRow;
          });

          const ws = XLSX.utils.json_to_sheet(cleanRows);
          XLSX.utils.book_append_sheet(wb, ws, sheet.name);
          exportedSheetsCount++;
        }
      });

      if (exportedSheetsCount === 0) {
        throw new Error("Selecione pelo menos um item para exportar.");
      }

      // Format current date or period for file name
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      let fileName = `copia_seguranca_work_transportes_${dateStr}.xlsx`;
      if (usePeriodFilter) {
        fileName = `copia_seguranca_work_transportes_${startDate}_a_${endDate}.xlsx`;
      }

      // Manual fallback utilizing a robust Blob download mechanism to bypass sandbox iframe download blocks
      const woptsObj: any = { bookType: 'xlsx', bookSST: false, type: 'binary' };
      const wbout = XLSX.write(wb, woptsObj);
      
      const s2ab = (s: string) => {
        const buf = new ArrayBuffer(s.length);
        const view = new Uint8Array(buf);
        for (let i = 0; i < s.length; i++) view[i] = s.charCodeAt(i) & 0xFF;
        return buf;
      };

      const blob = new Blob([s2ab(wbout)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = fileName;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      
      // Delay removal slightly so the browser registers the click event before removing it
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(downloadUrl);
      }, 100);

      setBackupSuccess(
        usePeriodFilter 
          ? `Cópia de segurança (${startDate} a ${endDate}) exportada com sucesso em formato de planilha (.xlsx)!`
          : "Cópia de segurança completa exportada com sucesso em formato de planilha (.xlsx)!"
      );
    } catch (err: any) {
      console.error(err);
      setBackupError("Erro ao exportar cópia de segurança: " + (err.message || err));
    } finally {
      setBackupLoading(false);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Confirm that they really want to overwrite
    const confirmRestore = window.confirm(
      "CONFIRMAÇÃO CRÍTICA:\n\nRestaurar uma cópia de segurança irá SUBSTITUIR TOTALMENTE e permanentemente todos os dados atuais do sistema pelos dados da planilha.\n\nEsta ação não poderá ser desfeita. Deseja prosseguir?"
    );
    if (!confirmRestore) {
      e.target.value = ""; // reset input
      return;
    }

    setBackupLoading(true);
    setBackupError("");
    setBackupSuccess("");

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const wb = XLSX.read(data, { type: "array" });
        const backupData: any = {};

        const sheetMappingNormalized: { [key: string]: string } = {
          "viagens": "viagens",
          "exclusoes": "viagens_excluidas",
          "produtos": "produtos",
          "motoristas": "motoristas",
          "clientes": "clientes",
          "contatos": "contatos_cliente",
          "tarifas": "tarifas_br",
          "faturas": "faturas_receber",
          "viagem_historico": "viagem_historico",
          "historico_status": "historico_status",
          "infracoes": "infracoes",
          "usuarios_sistema": "usuarios_sistema",
          "config_email": "configuracao_relatorios_email",
          "destinatarios_email": "destinatarios_relatorios_email",
          "logs_envio_email": "relatorios_enviados_log"
        };

        let sheetsCount = 0;
        wb.SheetNames.forEach((sheetName) => {
          const normalized = sheetName.trim().toLowerCase();
          const dbKey = sheetMappingNormalized[normalized];
          if (dbKey) {
            const ws = wb.Sheets[sheetName];
            const rows = XLSX.utils.sheet_to_json(ws);
            backupData[dbKey] = rows;
            sheetsCount++;
          }
        });

        if (sheetsCount === 0) {
          throw new Error("Nenhuma aba com nome correspondente (Viagens, Clientes, Motoristas, etc.) foi encontrada na planilha.");
        }

        const response = await fetch("/api/backup/import", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(backupData)
        });

        if (!response.ok) {
          const resJson = await response.json();
          throw new Error(resJson.error || "Erro ao salvar os novos dados.");
        }

        setBackupSuccess("Excelente! Cópia de segurança restaurada com sucesso a partir da planilha. Recarregando dados...");
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } catch (err: any) {
        console.error(err);
        setBackupError("Erro ao importar planilha: " + (err.message || err));
      } finally {
        setBackupLoading(false);
        e.target.value = ""; // clear input
      }
    };

    reader.onerror = () => {
      setBackupError("Erro ao carregar o arquivo selecionado.");
      setBackupLoading(false);
      e.target.value = "";
    };

    reader.readAsArrayBuffer(file);
  };

  const handleCheckboxChange = (key: keyof typeof options) => {
    setOptions((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // If any is unchecked, setResetAll to false. If all checked, resetAll true.
      const allChecked = Object.values(next).every((v) => v);
      setResetAll(allChecked);
      return next;
    });
  };

  const handleResetAllChange = () => {
    const newVal = !resetAll;
    setResetAll(newVal);
    setOptions({
      viagens: newVal,
      clientes: newVal,
      motoristas: newVal,
      produtos: newVal,
      faturas: newVal,
      tarifas: newVal,
    });
  };

  const triggerResetModal = () => {
    setError("");
    setSuccess(false);
    // Check if at least one option is selected
    const anySelected = resetAll || Object.values(options).some((v) => v);
    if (!anySelected) {
      setError("Por favor, selecione pelo menos uma categoria para resetar.");
      return;
    }
    setConfirmText("");
    setIsModalOpen(true);
  };

  const executeReset = async () => {
    if (confirmText !== "CONFIRMAR") {
      setError("Texto de confirmação incorreto. Digite CONFIRMAR em maiúsculas.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const payload = resetAll
        ? { resetAll: true }
        : {
            resetAll: false,
            ...options,
          };

      const res = await fetch("/api/reset-database", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao executar o reset.");
      }

      setSuccess(true);
      setIsModalOpen(false);
    } catch (e: any) {
      setError(e.message || "Erro de conexão ao tentar resetar os dados.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-8 pb-36 space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center space-x-3 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="p-3 bg-indigo-50 dark:bg-indigo-500/10 rounded-2xl text-indigo-600 dark:text-indigo-400">
          <Settings className="w-6 h-6 animate-spin-slow" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Configurações do Sistema
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
            Gerenciamento geral de banco de dados, limpezas e ferramentas de manutenção.
          </p>
        </div>
      </div>

      {success && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 rounded-2xl flex items-start space-x-3 text-emerald-800 dark:text-emerald-300 animate-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Dados limpos com sucesso!</h4>
            <p className="text-xs mt-1 opacity-90 leading-relaxed">
              As tabelas selecionadas do banco de dados foram redefinidas. Os contadores de IDs automáticos foram restaurados para o início. Agora você pode adicionar novos dados limpos no sistema.
            </p>
          </div>
        </div>
      )}

      {error && !isModalOpen && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 rounded-2xl flex items-start space-x-3 text-rose-800 dark:text-rose-300">
          <ShieldAlert className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Atenção</h4>
            <p className="text-xs mt-1 opacity-90 leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {backupSuccess && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 rounded-2xl flex items-start space-x-3 text-emerald-800 dark:text-emerald-300 animate-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Backup processado com sucesso!</h4>
            <p className="text-xs mt-1 opacity-90 leading-relaxed">{backupSuccess}</p>
          </div>
        </div>
      )}

      {backupError && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 rounded-2xl flex items-start space-x-3 text-rose-800 dark:text-rose-300 animate-in slide-in-from-top-4 duration-300">
          <ShieldAlert className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm font-semibold">Falha operacional</h4>
            <p className="text-xs mt-1 opacity-90 leading-relaxed">{backupError}</p>
          </div>
        </div>
      )}

      {/* Capacidade e Armazenamento do Banco de Dados */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
              <Database className="w-5 h-5 mr-3 text-indigo-600 dark:text-indigo-400" />
              Capacidade e Armazenamento Integrado do Sistema
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Painel de auditoria do cache local (SQLite) integrado com a persistência redundante em nuvem (Firebase Firestore).
            </p>
          </div>
          <button
            type="button"
            onClick={fetchStats}
            disabled={statsLoading}
            className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition duration-150 cursor-pointer disabled:opacity-50 border-0 bg-transparent outline-none"
            title="Atualizar Estatísticas"
          >
            <RefreshCw className={`w-4 h-4 ${statsLoading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="p-6">
          {statsLoading && !stats ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
              <span className="text-xs text-slate-400 font-semibold italic">Acessando métricas de persistência física e em nuvem...</span>
            </div>
          ) : stats ? (
            <div className="space-y-8">
              {/* Cards de Métricas Principais */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* SQLite Cache */}
                <div className="p-5 bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-100/40 dark:border-indigo-900/30 rounded-2xl flex flex-col justify-between h-full min-h-[140px] animate-in fade-in duration-300">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Cache do Servidor</span>
                      <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                        {formatBytes(stats.dbSize)}
                      </h3>
                    </div>
                    <div className="p-2.5 bg-indigo-100 dark:bg-indigo-950/40 rounded-xl text-indigo-600 dark:text-indigo-400">
                      <Database className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/40 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-bold">Banco SQLite Local</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulseinline-block" /> Otimizado
                    </span>
                  </div>
                </div>

                {/* Fila de Sincronização */}
                <div className={`p-5 border rounded-2xl flex flex-col justify-between h-full min-h-[140px] animate-in fade-in duration-300 ${
                  stats.pendingSyncCount === 0 
                  ? "bg-emerald-500/5 border-emerald-100/40 dark:border-emerald-900/30" 
                  : "bg-amber-500/5 border-amber-100/40 dark:border-amber-900/30"
                }`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Status de Sincronização</span>
                      <h3 className={`text-2xl font-black mt-1 ${
                        stats.pendingSyncCount === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                      }`}>
                        {stats.pendingSyncCount === 0 ? "Consistente" : `${stats.pendingSyncCount} Pendentes`}
                      </h3>
                    </div>
                    <div className={`p-2.5 rounded-xl ${
                      stats.pendingSyncCount === 0 
                      ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400" 
                      : "bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400"
                    }`}>
                      <RefreshCw className={`w-5 h-5 ${stats.pendingSyncCount && stats.pendingSyncCount > 0 ? "animate-spin" : ""}`} />
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-850 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-bold">Replicação de Dados</span>
                    <span className={`font-extrabold inline-flex items-center gap-1 ${
                      stats.pendingSyncCount === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                    }`}>
                      {stats.pendingSyncCount === 0 ? "Nuvem atualizada" : "Fila em transmissão"}
                    </span>
                  </div>
                </div>

                {/* Firestore Cloud Data (Principal Persistence) */}
                <div className="p-5 bg-sky-500/5 dark:bg-sky-500/10 border border-sky-100/40 dark:border-sky-900/30 rounded-2xl flex flex-col justify-between h-full min-h-[140px] animate-in fade-in duration-300">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Armazenamento Nuvem</span>
                      <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                        {formatBytes(stats.estimatedFirestoreSize || 0)}
                      </h3>
                    </div>
                    <div className="p-2.5 bg-sky-100 dark:bg-sky-950/40 rounded-xl text-sky-600 dark:text-sky-400">
                      <Cloud className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-sky-950/30 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-bold">Cota Firestore (Spark)</span>
                    <span className="text-sky-600 dark:text-sky-400 font-extrabold text-[10px]">
                      Páreo de {formatBytes(stats.firestoreLimitBytes || 1024*1024*1024)} ({( ((stats.estimatedFirestoreSize || 0) / (stats.firestoreLimitBytes || 1024*1024*1024)) * 100).toFixed(3)}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Informativo Técnico de Limites Reais */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-805/40 rounded-2xl text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500 mt-0.5" />
                <div>
                  <span className="font-extrabold text-slate-700 dark:text-slate-300 block mb-0.5">Nota sobre os Termos de Capacidade:</span>
                  O volume agregado do sistema de arquivos relata <strong className="text-slate-600 dark:text-slate-300">{formatBytes(stats.diskTotal)}</strong> correspondentes ao nó do cluster do provedor. No entanto, o container possui limite de persistência efêmera SQLite recomendada de até <strong className="text-slate-600 dark:text-slate-300">2 GB</strong>, enquanto que nossa base permanente e principal possui plano gratuito de <strong className="text-slate-600 dark:text-slate-300">1.0 GB no Firebase Firestore Cloud (100% persistente e imune a reinicializações)</strong>. Temos pleno espaço livre para expandir por muitos anos.
                </div>
              </div>

              {/* Progress Bar de Firestore */}
              <div className="space-y-2 bg-slate-50 dark:bg-slate-950/50 p-4 rounded-2xl border border-dotted border-slate-200 dark:border-slate-800">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center">
                    <Cloud className="w-4 h-4 mr-1.5 text-sky-500" />
                    Consumo Estimado da Persistência na Nuvem:
                  </span>
                  <span className="text-slate-605 dark:text-slate-305 font-bold text-[11px]">
                    {formatBytes(stats.estimatedFirestoreSize || 0)} / {formatBytes(stats.firestoreLimitBytes || 1024*1024*1024)} utilized
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                  {/* Utilized storage */}
                  <div 
                    title={`Espaço de persistência em nuvem: ${formatBytes(stats.estimatedFirestoreSize || 0)}`}
                    style={{ width: `${Math.max(0.1, Math.min(100, ((stats.estimatedFirestoreSize || 0) / (stats.firestoreLimitBytes || 1024*1024*1024)) * 100))}%` }} 
                    className="bg-sky-500 h-full rounded-full transition-all duration-300"
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 font-bold pt-1">
                  <span>0 B (Vazio)</span>
                  <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="w-3 h-3" /> Seguro (Menos de 1% Consumido)
                  </span>
                  <span>1.0 GB (Limite Gratuito do Firestore)</span>
                </div>
              </div>

              {/* Detalhamento dos Registros Locais no Banco */}
              {stats.tableStats && stats.tableStats.length > 0 && (
                <div className="space-y-4 pt-2">
                  <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300 flex items-center">
                    <svg className="w-4 h-4 mr-2 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                    </svg>
                    Auditoria de Elementos e Registros Armazenados ({stats.totalRows?.toLocaleString()} registros globais)
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {stats.tableStats.map((item: any, i: number) => (
                      <div key={item.table} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between hover:border-indigo-400/40 dark:hover:border-indigo-500/30 transition-all duration-150">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none mb-1">Tabela</span>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.label}</span>
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">Peso estimado: {formatBytes(item.estimatedSize)}</span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-lg font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                            {(item.count ?? 0).toLocaleString()}
                          </span>
                          <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 tracking-wider">ITEMS</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-4 text-center text-xs text-rose-500 font-bold bg-rose-50 dark:bg-rose-950/15 border border-slate-100 dark:border-slate-800 rounded-xl" id="storage-error">
              Falha ao obter as estatísticas do servidor. Clique no botão de atualizar para buscar novamente.
            </div>
          )}
        </div>
      </div>

      {/* Controle de Usuários e Controle de Permissões Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
              <Users className="w-5 h-5 mr-4 text-indigo-600 dark:text-indigo-400" />
              Controle de Usuários e Permissões do Sistema
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              Gerencie as credenciais de acesso e configure as permissões de visibilidade e atualização de cada colaborador.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddUser}
            className="flex items-center space-x-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 hover:shadow-md dark:hover:shadow-indigo-950/20 active:scale-[0.98] transition-all duration-150 cursor-pointer outline-none border-0 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            <span>Adicionar Usuário</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-850 p-2.5 border-b border-slate-200/60 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase">
                <th className="p-4">Usuário</th>
                <th className="p-4">Nome Completo</th>
                <th className="p-4">Função</th>
                <th className="p-4">Status</th>
                <th className="p-4">Abas Permitidas</th>
                <th className="p-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 dark:divide-slate-800/40">
              {usuarios.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-xs text-slate-400 text-center italic font-semibold">
                    Processando lista de usuários do sistema...
                  </td>
                </tr>
              ) : (
                usuarios.map((usr) => {
                  const isMainAdmin = usr.username.toLowerCase() === "admin";
                  return (
                    <tr key={usr.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/10 transition-colors">
                      <td className="p-4 font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                        @{usr.username}
                      </td>
                      <td className="p-4 text-xs text-slate-800 dark:text-slate-300 font-bold">
                        {usr.nome || <span className="text-slate-450 italic font-semibold">Não Informado</span>}
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                          usr.role === "ADMIN" 
                            ? "bg-purple-100 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border border-purple-200/30" 
                            : usr.role === "VISUALIZADOR"
                            ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/30"
                            : "bg-blue-100 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border border-blue-200/30"
                        }`}>
                          {usr.role || "OPERADOR"}
                        </span>
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => handleToggleUserAtivo(usr.id, usr.username)}
                          disabled={isMainAdmin}
                          title={isMainAdmin ? "O admin padrão não pode ser desativado." : "Clique para alterar status"}
                          className={`flex items-center space-x-1 px-2.5 py-1 text-[10px] font-extrabold rounded-full border cursor-pointer select-none transition-all outline-none ${
                            usr.ativo === 1
                              ? "bg-emerald-50 dark:bg-emerald-950/10 text-emerald-600 dark:text-emerald-400 border-emerald-250/20"
                              : "bg-rose-50 dark:bg-rose-950/10 text-rose-600 dark:text-rose-400 border-rose-250/20 opacity-70"
                          } ${isMainAdmin ? "opacity-100 cursor-not-allowed" : "hover:scale-[1.03]"}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${usr.ativo === 1 ? "bg-emerald-500" : "bg-rose-500"}`} />
                          <span>{usr.ativo === 1 ? "ATIVO" : "INATIVO"}</span>
                        </button>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1 max-w-sm">
                          {isMainAdmin ? (
                            <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/25 px-1.5 py-0.5 rounded leading-none">
                              ★ Superusuário (Acesso Irrestrito)
                            </span>
                          ) : (
                            <>
                              {usr.visualizar_dashboard === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#3b82f6] bg-blue-50 dark:bg-blue-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Dashboard
                                </span>
                              )}
                              {usr.visualizar_calendario === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#ec4899] bg-pink-50 dark:bg-pink-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Cronograma
                                </span>
                              )}
                              {usr.gerenciar_viagens === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#6366f1] bg-indigo-50 dark:bg-indigo-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Viagens (CT-e)
                                </span>
                              )}
                              {usr.gerenciar_clientes === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#06b6d4] bg-cyan-50 dark:bg-cyan-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Clientes
                                </span>
                              )}
                              {usr.gerenciar_motoristas === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#10b981] bg-emerald-50 dark:bg-emerald-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Motoristas
                                </span>
                              )}
                              {usr.gerenciar_tarifas === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#f59e0b] bg-amber-50 dark:bg-amber-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Tarifas BR
                                </span>
                              )}
                              {usr.gerenciar_faturas === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#8b5cf6] bg-violet-50 dark:bg-violet-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Faturas
                                </span>
                              )}
                              {usr.ver_exclusoes === 1 && (
                                <span className="text-[9.5px] font-extrabold text-[#ef4444] bg-rose-50 dark:bg-rose-950/20 px-1.5 py-0.5 rounded leading-none">
                                  Cancelados
                                </span>
                              )}
                              {usr.gerenciar_configuracoes === 1 && (
                                <span className="text-[9.5px] font-extrabold text-slate-600 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded leading-none">
                                  Configurações
                                </span>
                              )}
                              {[
                                usr.visualizar_dashboard,
                                usr.visualizar_calendario,
                                usr.gerenciar_viagens,
                                usr.gerenciar_clientes,
                                usr.gerenciar_motoristas,
                                usr.gerenciar_tarifas,
                                usr.gerenciar_faturas,
                                usr.ver_exclusoes,
                                usr.gerenciar_configuracoes
                              ].every(perm => perm === 0) && (
                                <span className="text-[10px] italic text-rose-500 font-semibold bg-rose-50 dark:bg-rose-950/20 px-1.5 py-0.5 rounded leading-none">
                                  ⚠ Bloqueado (Sem Acesso)
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditUser(usr)}
                            title="Editar Usuário e Permissões"
                            className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-455 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors duration-150 border-0 bg-transparent outline-none"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(usr.id, usr.username)}
                            disabled={isMainAdmin}
                            title={isMainAdmin ? "O admin padrão não pode ser deletado." : "Excluir Usuário"}
                            className={`p-1.5 border-0 bg-transparent rounded-lg transition-colors duration-150 outline-none ${
                              isMainAdmin 
                                ? "text-slate-300 dark:text-slate-800 cursor-not-allowed" 
                                : "text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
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
      </div>

      {/* Slide-over User Form Panel */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-200">
            <form onSubmit={handleSaveUser} className="flex flex-col h-full m-0">
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-805 flex items-center justify-between bg-slate-50 dark:bg-slate-800/30">
                <div className="flex items-center space-x-2.5">
                  <Shield className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isEditingUser ? `Editar Usuário @${userForm.username}` : "Cadastrar Novo Usuário"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:text-slate-300 text-lg font-bold p-1 bg-transparent border-0 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Nome de Usuário (Login)
                    </label>
                    <input
                      type="text"
                      disabled={!!isEditingUser}
                      required
                      value={userForm.username}
                      onChange={(e) => setUserForm(prev => ({ ...prev, username: e.target.value }))}
                      placeholder="Ex: joao.transportes"
                      className="block w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:text-slate-900 dark:focus:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Senha de Acesso
                    </label>
                    <input
                      type="text"
                      required
                      value={userForm.senha}
                      onChange={(e) => setUserForm(prev => ({ ...prev, senha: e.target.value }))}
                      placeholder="Sua senha secreta"
                      className="block w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:text-slate-900 dark:focus:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1 col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Nome Completo do Funcionário
                    </label>
                    <input
                      type="text"
                      required
                      value={userForm.nome}
                      onChange={(e) => setUserForm(prev => ({ ...prev, nome: e.target.value }))}
                      placeholder="Ex: João Silva de Souza"
                      className="block w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:text-slate-900 dark:focus:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Função de Sistema (Role)
                    </label>
                    <select
                      value={userForm.role}
                      disabled={userForm.username.toLowerCase() === "admin"}
                      onChange={(e) => setUserForm(prev => ({ ...prev, role: e.target.value }))}
                      className="block w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:text-slate-900 dark:focus:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all cursor-pointer"
                    >
                      <option value="OPERADOR" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Operador de Viagens</option>
                      <option value="ADMIN" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Administrador (Total)</option>
                      <option value="VISUALIZADOR" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Apenas Visualização</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Status da Conta
                    </label>
                    <select
                      value={userForm.ativo ? "true" : "false"}
                      disabled={userForm.username.toLowerCase() === "admin"}
                      onChange={(e) => setUserForm(prev => ({ ...prev, ativo: e.target.value === "true" }))}
                      className="block w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:text-slate-900 dark:focus:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all cursor-pointer"
                    >
                      <option value="true" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Conta Ativa (Pode Logar)</option>
                      <option value="false" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Conta Inativa (Bloqueada)</option>
                    </select>
                  </div>
                </div>

                {/* Permissions Grid Section */}
                {userForm.username.toLowerCase() === "admin" || userForm.role === "ADMIN" ? (
                  <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-150 rounded-2xl">
                    <div className="flex items-start space-x-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                      <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <span><strong>Privilégio de Administrador Total</strong></span>
                        <p className="text-[10px] font-medium leading-relaxed mt-1 opacity-90">
                          Este usuário tem autorização plena para gerenciar todas as abas e operações de faturamento do sistema (Dashboard, Viagens, Clientes, Motoristas, Contas a Receber e Configurações).
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="border-t border-slate-100 dark:border-slate-800/85 pt-3">
                      <span className="text-[10px] font-extrabold text-slate-505 dark:text-slate-400 uppercase tracking-wider">
                        Permissões Granulares
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                      {[
                        { key: "visualizar_dashboard", label: "Visualizar Dashboard" },
                        { key: "visualizar_calendario", label: "Visualizar Cronograma" },
                        { key: "gerenciar_viagens", label: "Gerenciar Viagens (CT-e)" },
                        { key: "gerenciar_clientes", label: "Gerenciar Clientes" },
                        { key: "gerenciar_motoristas", label: "Gerenciar Motoristas" },
                        { key: "gerenciar_tarifas", label: "Gerenciar Tarifas BR" },
                        { key: "gerenciar_faturas", label: "Gerenciar Faturas" },
                        { key: "ver_exclusoes", label: "Ver CT-es Cancelados" },
                        { key: "gerenciar_configuracoes", label: "Acessar Configurações" },
                      ].map((perm) => (
                        <label
                          key={perm.key}
                          className="flex items-center space-x-2.5 p-2 bg-slate-100/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer select-none transition-all duration-100 hover:bg-slate-200/50 dark:hover:bg-slate-700/60"
                        >
                          <input
                            type="checkbox"
                            checked={userForm[perm.key as keyof typeof userForm] === true}
                            onChange={(e) => setUserForm(prev => ({ 
                              ...prev, 
                              [perm.key]: e.target.checked 
                            }))}
                            className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                          />
                          <span className="text-xs font-bold text-slate-800 dark:text-white leading-none">
                            {perm.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50 dark:bg-slate-850">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-350 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  disabled={userLoading}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={userLoading}
                  className="flex items-center space-x-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer border-0 shadow-sm"
                >
                  {userLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Shield className="w-3.5 h-3.5" />
                      <span>{isEditingUser ? "Salvar Permissões" : "Cadastrar Usuário"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Controle de Filiais Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
              <Building className="w-5 h-5 mr-4 text-indigo-600 dark:text-indigo-400" />
              Controle de Filiais (Empresas Temporárias)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Cadastre e gerencie novas filiais e frentes de serviço temporárias ou definitivas do grupo.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Add Filial Form */}
          <form onSubmit={handleAddFilial} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <input
                type="text"
                value={newFilialNome}
                onChange={(e) => setNewFilialNome(e.target.value)}
                placeholder="Ex: WORK-RJ, GRUPO-TESTE..."
                className="block w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:text-slate-900 dark:focus:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={!newFilialNome.trim()}
              className="flex items-center justify-center space-x-1.5 rounded-xl px-5 py-3 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer border-0 shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Filial</span>
            </button>
          </form>

          {/* Edit Filial In-place Form */}
          {editingFilial && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 animate-in slide-in-from-top-2 duration-200">
              <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-350 uppercase mb-3 tracking-wider">
                Editar Filial: {editingFilial.nome}
              </h4>
              <form onSubmit={handleUpdateFilial} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={editFilialNome}
                  onChange={(e) => setEditFilialNome(e.target.value)}
                  className="flex-1 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  required
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 sm:flex-none flex items-center justify-center space-x-1 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 shadow-sm cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Salvar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditingFilial(null); setEditFilialNome(""); }}
                    className="flex-1 sm:flex-none flex items-center justify-center space-x-1 px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancelar</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Filiais List */}
          <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
            <table className="min-w-full divide-y divide-slate-150 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/40">
                <tr>
                  <th scope="col" className="px-5 py-3 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Nome da Filial
                  </th>
                  <th scope="col" className="px-5 py-3 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-right text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {filiaisLoading && filiais.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-6 text-center text-xs text-slate-450">
                      Carregando filiais...
                    </td>
                  </tr>
                ) : filiais.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-6 text-center text-xs text-slate-450">
                      Nenhuma filial cadastrada.
                    </td>
                  </tr>
                ) : (
                  filiais.map((filial) => (
                    <tr key={filial.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {filial.nome}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleFilialAtivo(filial.id, filial.ativo)}
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                            filial.ativo === 1
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200/50 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30"
                              : "bg-slate-50 text-slate-500 border-slate-200/50 dark:bg-slate-800/40 dark:text-slate-400 dark:border-slate-800"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${filial.ativo === 1 ? "bg-emerald-500" : "bg-slate-400"}`}></span>
                          {filial.ativo === 1 ? "Ativo" : "Inativo"}
                        </button>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right text-xs font-medium space-x-3">
                        <button
                          type="button"
                          onClick={() => { setEditingFilial(filial); setEditFilialNome(filial.nome); }}
                          className="text-slate-550 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 font-bold border-0 bg-transparent p-0 cursor-pointer inline-flex items-center space-x-1"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFilial(filial.id, filial.nome)}
                          className="text-slate-550 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 font-bold border-0 bg-transparent p-0 cursor-pointer inline-flex items-center space-x-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Excluir</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Cópia de Segurança (Backup) Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
              <Database className="w-5 h-5 mr-4 text-indigo-600 dark:text-indigo-400" />
              Cópia de Segurança e Restauração de Dados
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Exporte seus dados para um arquivo de planilha Excel (.xlsx) para segurança ou importe um backup anterior para restaurar todo o sistema.
            </p>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Export Action Card */}
          <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 rounded-2xl flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400">
                  <FileSpreadsheet className="w-5 h-5" />
                  <h3 className="font-bold text-sm">Exportar Dados para Planilha</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Gera e faz o download de um arquivo de planilha Excel <strong className="text-indigo-600 dark:text-indigo-400 font-semibold font-bold">.xlsx</strong> contendo abas organizadas para as tabelas selecionadas do sistema.
                </p>
              </div>

              {/* Selection Block */}
              <div className="border border-slate-150 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 rounded-2xl space-y-3 shadow-xs">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Tabelas para Exportar
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => handleSelectAllExport(true)}
                      className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-bold"
                    >
                      Marcar Todas
                    </button>
                    <span className="text-slate-300 dark:text-slate-700 text-[10px]">•</span>
                    <button
                      type="button"
                      onClick={() => handleSelectAllExport(false)}
                      className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-bold"
                    >
                      Desmarcar Todas
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 max-h-48 overflow-y-auto pr-1">
                  {[
                    { key: "viagens", label: "Viagens" },
                    { key: "viagens_excluidas", label: "Exclusões" },
                    { key: "produtos", label: "Produtos" },
                    { key: "motoristas", label: "Motoristas" },
                    { key: "clientes", label: "Clientes" },
                    { key: "contatos_cliente", label: "Contatos" },
                    { key: "tarifas_br", label: "Tarifas BR" },
                    { key: "faturas_receber", label: "Faturas" },
                    { key: "viagem_historico", label: "Histórico Viagem" },
                    { key: "historico_status", label: "Log de Status" },
                    { key: "infracoes", label: "Infracoes & Multas" },
                    { key: "usuarios_sistema", label: "Usuários do Sistema" },
                    { key: "configuracao_relatorios_email", label: "Ajuste Envio E-mail" },
                    { key: "destinatarios_relatorios_email", label: "Contatos E-mail Relat." },
                    { key: "relatorios_enviados_log", label: "Logs de E-mail" },
                  ].map((tbl) => (
                    <label
                      key={tbl.key}
                      className="flex items-center space-x-2.5 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl cursor-pointer text-xs select-none transition-all duration-100"
                    >
                      <input
                        type="checkbox"
                        checked={exportOptions[tbl.key as keyof typeof exportOptions]}
                        onChange={() => handleToggleExportOption(tbl.key as keyof typeof exportOptions)}
                        className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-slate-700 dark:text-slate-300 font-semibold truncate">
                        {tbl.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Period Filter Block */}
              <div className="border border-slate-150 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 rounded-2xl space-y-3 shadow-xs animate-in fade-induration-200">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Filtrar por Período
                  </span>
                  <label className="flex items-center space-x-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={usePeriodFilter}
                      onChange={(e) => setUsePeriodFilter(e.target.checked)}
                      className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                      Ativar Filtro
                    </span>
                  </label>
                </div>

                {usePeriodFilter ? (
                  <div className="grid grid-cols-2 gap-3 transition-all duration-250 animate-in slide-in-from-top-2 duration-150">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        Data Inicial
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        Data Final
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                    Todos os registros históricos existentes serão exportados sem restrição de período.
                  </p>
                )}
              </div>
            </div>
            
            <button
              onClick={handleExportBackup}
              disabled={backupLoading}
              className="w-full flex items-center justify-center space-x-2 px-5 py-3 font-bold text-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 hover:shadow-lg dark:hover:shadow-indigo-950/20 active:scale-[0.98] rounded-xl transition-all duration-150 shadow-sm cursor-pointer"
            >
              {backupLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Processando...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>
                    {Object.values(exportOptions).every(Boolean)
                      ? "Exportar Planilha Completa"
                      : "Exportar Planilha Selecionada"}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Import Action Card */}
          <div className="p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 rounded-2xl flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                <Upload className="w-5 h-5" />
                <h3 className="font-bold text-sm">Restaurar Cópia de Segurança</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Carregue a planilha Excel <strong className="text-emerald-600 dark:text-emerald-400 font-semibold font-bold">.xlsx</strong> que você exportou anteriormente para reescrever todos os dados do banco de dados e restaurar o estado completo com segurança.
              </p>
            </div>

            <div className="relative">
              <input
                type="file"
                ref={fileInputRef}
                accept=".xlsx"
                onChange={handleImportBackup}
                disabled={backupLoading}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={backupLoading}
                className="w-full flex items-center justify-center space-x-2 px-5 py-3 font-bold text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-slate-200 dark:border-slate-700 disabled:opacity-50 hover:shadow-sm active:scale-[0.98] rounded-xl transition-all duration-155 cursor-pointer"
              >
                {backupLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Importando...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Selecionar e Restaurar Planilha</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        
        <div className="px-6 py-4 bg-amber-500/5 dark:bg-amber-500/10 border-t border-slate-100 dark:border-slate-800/50 flex items-start space-x-2 text-[11px] text-amber-700 dark:text-amber-400 leading-normal">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Observação Importante:</strong> Certifique-se de que as abas do arquivo mantêm os nomes originais (<em>Viagens, Exclusoes, Produtos, Motoristas, Clientes, Contatos, Tarifas, Faturas, Viagem_Historico, Historico_Status, Infracoes, Usuarios_Sistema, Config_Email, Destinatarios_Email, Logs_Envio_Email</em>) para garantir uma restauração bem-sucedida.
          </span>
        </div>
      </div>

      {/* Relatórios de Faturamento por E-mail Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
            <Mail className="w-5 h-5 mr-3 text-indigo-600 dark:text-indigo-400" />
            Relatórios Diários Automatizados por E-mail
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure o envio automático duas vezes ao dia do relatório de faturamento da empresa para os gerentes e diretores.
          </p>
        </div>

        <div className="p-6 space-y-8">
          {/* SMTP Integration Info Alert */}
          <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/10 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl flex items-start space-x-3 text-indigo-800 dark:text-indigo-300">
            <AlertCircle className="w-5 h-5 shrink-0 text-indigo-600 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm">Integração de E-mail (Serviço SMTP)</h4>
              <p className="text-xs mt-1 opacity-90 leading-relaxed">
                Este sistema utiliza e-mails integrados com suporte a provedores de e-mail profissionais (SMTP). Se as credenciais de SMTP não forem informadas no arquivo <code className="font-mono bg-indigo-100/50 dark:bg-indigo-950/40 px-1 py-0.5 rounded">.env</code> de configuração do servidor, o relatório de faturamento será <strong>gerado e simulado com sucesso</strong>, permitindo que você visualize o conteúdo completo diretamente na tela a qualquer momento através do botão "Testar Envio".
              </p>
              <div className="mt-2.5 text-[10px] font-mono text-slate-500 bg-white/40 dark:bg-black/20 p-3 rounded-lg border border-indigo-100/20 max-w-lg hidden sm:block">
                # Configure no .env:<br />
                SMTP_HOST=smtp.gmail.com<br />
                SMTP_PORT=587<br />
                SMTP_USER=coyotecaj@gmail.com<br />
                SMTP_PASS=sua-senha-de-aplicativo
              </div>
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3 border-t border-indigo-100/40 dark:border-indigo-900/20 pt-3">
                <button
                  type="button"
                  onClick={handleTriggerTest}
                  disabled={sendingTest}
                  className="flex items-center justify-center space-x-2 px-4.5 py-2 text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 hover:shadow-md rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-sm active:scale-[0.98]"
                >
                  {sendingTest ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Enviando Teste...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Disparar E-mail de Teste</span>
                    </>
                  )}
                </button>
                <span className="text-[11px] text-indigo-700/80 dark:text-indigo-400/80 font-bold leading-normal">
                  Clique aqui para testar o envio para os destinatários selecionados e abrir a tela de visualização do relatório.
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Column 1: Configurações Gerais */}
            <div className="lg:col-span-1 p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 rounded-2xl space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 border-b border-slate-200/50 dark:border-slate-800 pb-2">
                  <Settings className="w-4 h-4" />
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Parâmetros do Envio</h3>
                </div>

                <div className="space-y-3">
                  {/* Meta Faturamento */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                      Meta de Faturamento Mensal (R$)
                    </label>
                    <NumericFormat
                      value={emailConfig.meta_faturamento}
                      onValueChange={(values) => {
                        setEmailConfig({
                          ...emailConfig,
                          meta_faturamento: values.value !== "" ? parseFloat(values.value) : 0,
                        });
                      }}
                      thousandSeparator="."
                      decimalSeparator=","
                      decimalScale={2}
                      fixedDecimalScale={true}
                      allowNegative={false}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                      placeholder="6.000.000,00"
                    />
                    <span className="text-[10px] text-slate-400 italic block">
                      Valor de referência no gráfico de metas do e-mail.
                    </span>
                  </div>

                  {/* Horario 1 */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest block flex items-center">
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      1º Horário de Envio Diário
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={emailConfig.horario_envio_1}
                      onChange={(e) => setEmailConfig({ ...emailConfig, horario_envio_1: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 text-center font-mono"
                      placeholder="12:00"
                    />
                  </div>

                  {/* Horario 2 */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest block flex items-center">
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      2º Horário de Envio Diário
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={emailConfig.horario_envio_2}
                      onChange={(e) => setEmailConfig({ ...emailConfig, horario_envio_2: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 text-center font-mono"
                      placeholder="18:00"
                    />
                  </div>

                  {/* Ativo Checkbox */}
                  <div className="flex items-center space-x-2.5 pt-2">
                    <input
                      id="email-reports-active"
                      type="checkbox"
                      checked={emailConfig.ativo === 1}
                      onChange={(e) => setEmailConfig({ ...emailConfig, ativo: e.target.checked ? 1 : 0 })}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                    <label htmlFor="email-reports-active" className="text-xs text-slate-700 dark:text-slate-300 font-bold cursor-pointer select-none">
                      Ativar Disparos Automáticos
                    </label>
                  </div>

                  {/* Seções a incluir */}
                  <div className="border-t border-slate-200/50 dark:border-slate-800/80 pt-3 mt-3 space-y-2.5">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      Seções do Relatório Diário
                    </span>
                    
                    <div className="flex items-center space-x-2.5">
                      <input
                        id="report-include-resumo"
                        type="checkbox"
                        checked={emailConfig.incluir_resumo_metas !== 0}
                        onChange={(e) => setEmailConfig({ ...emailConfig, incluir_resumo_metas: e.target.checked ? 1 : 0 })}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <label htmlFor="report-include-resumo" className="text-xs text-slate-600 dark:text-slate-400 font-semibold cursor-pointer select-none">
                        Resumo Geral de Metas
                      </label>
                    </div>

                    <div className="flex items-center space-x-2.5">
                      <input
                        id="report-include-evolucao"
                        type="checkbox"
                        checked={emailConfig.incluir_evolucao_diaria !== 0}
                        onChange={(e) => setEmailConfig({ ...emailConfig, incluir_evolucao_diaria: e.target.checked ? 1 : 0 })}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <label htmlFor="report-include-evolucao" className="text-xs text-slate-600 dark:text-slate-400 font-semibold cursor-pointer select-none">
                        Evolução Diária do Faturamento
                      </label>
                    </div>

                    <div className="flex items-center space-x-2.5">
                      <input
                        id="report-include-motorista"
                        type="checkbox"
                        checked={emailConfig.incluir_faturamento_motorista !== 0}
                        onChange={(e) => setEmailConfig({ ...emailConfig, incluir_faturamento_motorista: e.target.checked ? 1 : 0 })}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <label htmlFor="report-include-motorista" className="text-xs text-slate-600 dark:text-slate-400 font-semibold cursor-pointer select-none">
                        Faturamento por Motorista
                      </label>
                    </div>

                    <div className="flex items-center space-x-2.5">
                      <input
                        id="report-include-cliente"
                        type="checkbox"
                        checked={emailConfig.incluir_faturamento_cliente !== 0}
                        onChange={(e) => setEmailConfig({ ...emailConfig, incluir_faturamento_cliente: e.target.checked ? 1 : 0 })}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <label htmlFor="report-include-cliente" className="text-xs text-slate-600 dark:text-slate-400 font-semibold cursor-pointer select-none">
                        Faturamento por Cliente
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* SMTP Personalizado Collapsible */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden mt-1.5 bg-white dark:bg-slate-900/45 shadow-3xs">
                <button
                  type="button"
                  onClick={() => setShowSmtpSettings(!showSmtpSettings)}
                  className="w-full flex items-center justify-between p-3.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors border-0 bg-transparent outline-none cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-indigo-500" />
                    Conta de Envio SMTP (Gmail/Outro)
                  </span>
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-extrabold font-mono">
                    {showSmtpSettings ? "OCULTAR" : "CONFIGURAR"}
                  </span>
                </button>
                {showSmtpSettings && (
                  <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 space-y-3.5 animate-in slide-in-from-top-1 duration-200">
                    
                    {/* SMTP Host */}
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        Servidor SMTP / Host
                      </label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                        placeholder="smtp.gmail.com"
                        value={emailConfig.smtp_host || ""}
                        onChange={(e) => setEmailConfig({ ...emailConfig, smtp_host: e.target.value })}
                      />
                    </div>

                    {/* SMTP Port */}
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        Porta SMTP
                      </label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                        placeholder="587"
                        value={emailConfig.smtp_port !== undefined && emailConfig.smtp_port !== null ? String(emailConfig.smtp_port) : ""}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "");
                          setEmailConfig({ ...emailConfig, smtp_port: val });
                        }}
                      />
                    </div>

                    {/* SMTP User */}
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        E-mail de Envio / Usuário SMTP
                      </label>
                      <input
                        type="email"
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                        placeholder="seu-novo-email@gmail.com"
                        value={emailConfig.smtp_user || ""}
                        onChange={(e) => setEmailConfig({ ...emailConfig, smtp_user: e.target.value })}
                      />
                    </div>

                    {/* SMTP Pass */}
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block flex items-center justify-between">
                        <span>Senha SMTP / Senha de App</span>
                        <span className="text-[7px] text-amber-600 dark:text-amber-400 lowercase italic font-normal">Gmail requer Senha de App de 16 dígitos</span>
                      </label>
                      <input
                        type="password"
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                        placeholder="••••••••••••••••"
                        value={emailConfig.smtp_pass || ""}
                        onChange={(e) => setEmailConfig({ ...emailConfig, smtp_pass: e.target.value })}
                      />
                    </div>

                    {/* SMTP From Email */}
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        E-mail Remetente Exibido (Opcional)
                      </label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                        placeholder="Work Transportes <seu-novo-email@gmail.com>"
                        value={emailConfig.smtp_from_email || ""}
                        onChange={(e) => setEmailConfig({ ...emailConfig, smtp_from_email: e.target.value })}
                      />
                      <span className="text-[8px] text-slate-400 dark:text-slate-500 block leading-tight font-medium italic mt-0.5">
                        Deixe vazio para herdar o endereço do usuário SMTP.
                      </span>
                    </div>

                  </div>
                )}
              </div>

              {emailConfigSuccess && (
                <div className="mt-3 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/25 px-3 py-2 rounded-xl border border-emerald-100 dark:border-emerald-900/30 text-center animate-in fade-in duration-300">
                  ✓ {emailConfigSuccess}
                </div>
              )}

              {emailConfigError && (
                <div className="mt-3 text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/25 px-3 py-2 rounded-xl border border-rose-100 dark:border-rose-900/30 text-center animate-in fade-in duration-300">
                  ⚠ {emailConfigError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveEmailConfig}
                disabled={savingConfig}
                className="w-full mt-4 flex items-center justify-center space-x-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 hover:shadow-md disabled:opacity-50 rounded-xl transition-all cursor-pointer"
              >
                {savingConfig ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <span>Salvar Parâmetros</span>
                )}
              </button>
            </div>

            {/* Column 2: Gestores (Recipients) */}
            <div className="lg:col-span-2 p-5 border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 border-b border-slate-200/50 dark:border-slate-800 pb-2">
                  <Users className="w-4 h-4" />
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Adicionar Mais E-mails (Destinatários)</h3>
                </div>

                {/* Form to Add Recipient */}
                <form onSubmit={handleAddDestinatario} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 mt-4">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200"
                      placeholder="Nome do Gerente (e.g., Marcos Souza)"
                      value={newDestName}
                      onChange={(e) => setNewDestName(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="email"
                      required
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200"
                      placeholder="E-mail (e.g., marcos@empresa.com)"
                      value={newDestEmail}
                      onChange={(e) => setNewDestEmail(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <button
                      type="submit"
                      className="w-full py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-pink-600 transition-all flex items-center justify-center space-x-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </form>

                {/* Recipient list */}
                <div className="mt-5 border border-slate-150 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-3xs overflow-hidden max-h-44 overflow-y-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-850 text-left border-b border-slate-200/60 dark:border-slate-800">
                        <th className="p-2 text-[10px] font-bold text-slate-500 uppercase">Status</th>
                        <th className="p-2 text-[10px] font-bold text-slate-500 uppercase">Gestor / Destinatário</th>
                        <th className="p-2 text-[10px] font-bold text-slate-500 uppercase">Endereço de E-mail</th>
                        <th className="p-2 text-[10px] font-bold text-slate-500 uppercase text-center">Remover</th>
                      </tr>
                    </thead>
                    <tbody>
                      {destinatarios.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-xs font-medium text-slate-400 dark:text-slate-500 text-center italic">
                            Nenhum e-mail de gerente cadastrado ainda para receber relatórios.
                          </td>
                        </tr>
                      ) : (
                        destinatarios.map((dest) => (
                          <tr key={dest.id} className="border-b border-slate-100 dark:border-slate-800/40 text-xs">
                            <td className="p-2">
                              <input
                                type="checkbox"
                                checked={dest.ativo === 1}
                                onChange={() => handleToggleDestinatario(dest.id)}
                                className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                              />
                            </td>
                            <td className="p-2 font-bold text-slate-800 dark:text-slate-200">{dest.nome || "—"}</td>
                            <td className="p-2 font-semibold text-slate-500 dark:text-slate-400">{dest.email}</td>
                            <td className="p-2 text-center">
                              {recipientToDelete === dest.id ? (
                                <div className="flex items-center justify-center gap-1.5 animate-in fade-in zoom-in-95 duration-100">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleDeleteDestinatario(dest.id);
                                      setRecipientToDelete(null);
                                    }}
                                    className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg cursor-pointer transition-colors shadow-xs"
                                  >
                                    Excluir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRecipientToDelete(null)}
                                    className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-250 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold rounded-lg cursor-pointer transition-colors border border-slate-200 dark:border-slate-700"
                                  >
                                    Voltar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setRecipientToDelete(dest.id)}
                                  className="p-1 text-slate-400 hover:text-rose-600 transition-colors border-0 bg-transparent cursor-pointer"
                                  title="Remover destinatário"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Instant Manual Fire Action Button */}
              <div className="mt-5 border-t border-slate-200/50 dark:border-slate-800 pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-slate-500 font-medium">
                  Ative os e-mails acima e dispare um relatório instantâneo com estatísticas reais em tempo de execução para inspecionar o design.
                </div>
                <button
                  type="button"
                  onClick={handleTriggerTest}
                  disabled={sendingTest}
                  className="flex items-center space-x-2 px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 hover:shadow-md rounded-xl transition-all whitespace-nowrap cursor-pointer shrink-0"
                >
                  {sendingTest ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Gerando Relatório...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Testar Envio (Disparar / Visualizar)</span>
                    </>
                  )}
                </button>
              </div>

            </div>
          </div>

          {/* Logs of reports Sent */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-slate-800 dark:text-slate-350 flex items-center">
              <Download className="w-4 h-4 mr-2 text-indigo-500" />
              Histórico de Relatórios Disparados (Logs)
            </h3>
            <div className="border border-slate-150 dark:border-slate-800 rounded-3xl overflow-hidden shadow-3xs max-h-56 overflow-y-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-850 p-2.5 text-left border-b border-slate-200/60 dark:border-slate-800">
                    <th className="p-3 font-bold text-slate-500 uppercase">Data e Hora</th>
                    <th className="p-3 font-bold text-slate-500 uppercase">Destinatários</th>
                    <th className="p-3 font-bold text-slate-500 uppercase">Assunto</th>
                    <th className="p-3 font-bold text-slate-500 uppercase text-center">Status de Envio</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-xs font-semibold text-slate-400 dark:text-slate-500 text-center italic">
                        Nenhum envio registrado até o momento. Envie um teste manual acima ou aguarde o agendamento diário.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="border-b border-slate-100 dark:border-slate-800/40 hover:bg-slate-50/50">
                        <td className="p-3 font-mono text-slate-500 dark:text-slate-400">
                          {new Date(log.data_envio).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                        </td>
                        <td className="p-3 text-slate-700 dark:text-slate-300 truncate max-w-xs" title={log.destinatarios}>
                          {log.destinatarios}
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 font-bold italic">{log.assunto}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            log.status === "SUCESSO"
                              ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-250/30"
                              : log.status.startsWith("SIMULADO")
                              ? "bg-blue-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 border border-indigo-250/30"
                              : "bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border border-rose-250/30"
                          }`}>
                            {log.status}
                          </span>
                          {log.erro && (
                            <span className="block text-[9.5px] text-rose-500 mt-1 font-mono tracking-tighter" title={log.erro}>
                              Erro: {log.erro}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

      {/* HTML Report Live View Modal */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden h-[90vh] flex flex-col border border-slate-200 dark:border-slate-850 animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center">
                  <Eye className="h-4 w-4 mr-2 text-indigo-600 dark:text-indigo-400" />
                  Visualização do E-mail Enviado aos Gestores
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-semibold">
                  Relatório de Faturamento real renderizado em formato HTML padrão para alta compatibilidade.
                </p>
              </div>
              <button
                onClick={() => setIsPreviewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 text-lg font-bold p-1 bg-transparent border-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Simulated sending alert description */}
            {testResult && (
              <div className="px-6 py-3 bg-emerald-50 dark:bg-emerald-950/10 border-b border-emerald-100/60 dark:border-emerald-950/20 text-xs text-emerald-800 dark:text-emerald-400 flex items-center justify-between animate-in slide-in-from-top-2">
                <div className="flex items-center space-x-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    <strong>Relatório Disparado com Sucesso!</strong> {testResult.simulated ? "(Modo Simulação local logado na lista de envios)" : `(E-mail real entregue a ${testResult.recipientCount} destinatários)`}
                  </span>
                </div>
                {testResult.simulated && (
                  <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold">
                    Sem Credencial SMTP
                  </span>
                )}
              </div>
            )}

            {/* Modal Iframe body container */}
            <div className="flex-1 bg-slate-100 dark:bg-slate-950 p-6 overflow-y-auto">
              <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-md">
                <iframe
                  title="Live Email HTML Report View"
                  srcDoc={previewHtml}
                  className="w-full h-[60vh] border-0"
                  sandbox="allow-same-origin"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-850">
              <button
                onClick={() => setIsPreviewModalOpen(false)}
                className="rounded-xl px-5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Fechar Visualização
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SMTP Test Error Modal */}
      {isErrorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-rose-950/10">
              <div className="flex items-center space-x-2.5">
                <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Falha no Disparo do E-mail
                </h3>
              </div>
              <button
                onClick={() => setIsErrorModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 text-lg font-bold p-1 bg-transparent border-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 rounded-xl">
                <p className="text-xs font-semibold text-rose-800 dark:text-rose-400 leading-relaxed font-mono">
                  {testError}
                </p>
              </div>

              {/* Gmail Special Instructions Column (Since Coyote or general Gmail is used) */}
              {(testError.includes("Gmail") || testError.includes("gmail") || testError.includes("Application-specific") || testError.includes("534") || testError.includes("535") || testError.includes("BadCredentials") || testError.includes("accepted")) && (
                <div className="p-4 bg-amber-50/70 dark:bg-amber-950/10 border border-amber-200/50 dark:border-amber-900/40 rounded-2xl space-y-3">
                  <div className="flex items-center space-x-2 text-amber-800 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <h4 className="font-bold text-xs uppercase tracking-wider">Como Resolver no seu E-mail Gmail:</h4>
                  </div>
                  
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    A conexão de rede com os servidores do Google (<strong>smtp.gmail.com</strong>) no seu arquivo <strong>.env</strong> funcionou com sucesso! Entretanto, o Google rejeitou a autenticação (erro 535 BadCredentials). Siga estes 5 passos rápidos para gerar e usar uma nova senha de aplicativo:
                  </p>

                  <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal pl-4 leading-normal font-semibold">
                    <li>
                      Acesse as configurações do seu e-mail no painel <a href="https://myaccount.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 underline font-bold">Minha Conta Google (clique aqui)</a>.
                    </li>
                    <li>
                      Vá na aba <strong>Segurança</strong> no menu lateral esquerdo e verifique se a <strong className="text-amber-700 dark:text-amber-400">"Verificação em duas etapas"</strong> está ativada (ela é temporariamente ou permanentemente necessária).
                    </li>
                    <li>
                      No topo da tela de segurança, utilize a barra de busca e digite exatamente <strong className="text-indigo-600 dark:text-indigo-400 font-bold">"Senhas de app"</strong> (ou "App passwords"). Se não encontrar, clique em Verificação em Duas Etapas e role até o final da página para encontrar "Senhas de app".
                    </li>
                    <li>
                      Crie uma nova senha dando um nome qualquer (Ex: <code className="font-mono bg-slate-100 dark:bg-black/20 px-1 py-0.5 rounded text-[11px]">Work Transportes</code>) e clique em <strong>Criar</strong>. O Google exibirá um código de <strong className="text-emerald-600 dark:text-emerald-400 font-mono text-[13px]">16 caracteres em uma caixa amarela</strong>.
                    </li>
                    <li>
                      <strong>Copie essa senha de 16 caracteres</strong> (sem os espaços!) e salve-a no campo <code className="font-mono bg-slate-100 dark:bg-black/20 px-1 py-0.5 rounded text-[11px]">SMTP_PASS</code> do arquivo <code className="font-mono bg-slate-100 dark:bg-black/20 px-1 py-0.5 rounded text-[11px]">.env</code> substituindo a antiga.
                    </li>
                  </ol>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-850">
              <button
                onClick={() => setIsErrorModalOpen(false)}
                className="rounded-xl px-5 py-2 text-xs font-bold text-white bg-slate-700 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
            <Trash2 className="w-5 h-5 mr-2 text-rose-600" />
            Redefinição total/parcial do Banco de Dados
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Esta seção permite limpar os registros para reinício de operação. Perfeito para quando deseja cadastrar os dados do zero.
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Master Item */}
          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Resetar Tudo</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Limpar completamente o banco de dados (altamente recomendado)</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={resetAll}
                onChange={handleResetAllChange}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-rose-600"></div>
            </label>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3">
              Ou selecione itens individuais:
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Category: Viagens */}
              <div 
                onClick={() => !resetAll && handleCheckboxChange("viagens")}
                className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                  resetAll ? "opacity-60 bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800" :
                  options.viagens ? "border-rose-200 dark:border-rose-800/50 bg-rose-50/10 dark:bg-rose-950/5" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className={`p-2 rounded-xl mt-0.5 ${options.viagens ? "bg-rose-50 dark:bg-rose-950/20 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                  <Truck className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Viagens (CT-e)</span>
                    <input 
                      type="checkbox" 
                      disabled={resetAll}
                      checked={options.viagens} 
                      onChange={() => {}} 
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                    Exclui viagens registradas, histórico de alterações e histórico de exclusão.
                  </p>
                </div>
              </div>

              {/* Category: Clientes */}
              <div 
                onClick={() => !resetAll && handleCheckboxChange("clientes")}
                className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                  resetAll ? "opacity-60 bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800" :
                  options.clientes ? "border-rose-200 dark:border-rose-800/50 bg-rose-50/10 dark:bg-rose-950/5" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className={`p-2 rounded-xl mt-0.5 ${options.clientes ? "bg-rose-50 dark:bg-rose-950/20 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                  <Users className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Clientes</span>
                    <input 
                      type="checkbox" 
                      disabled={resetAll}
                      checked={options.clientes} 
                      onChange={() => {}}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                    Exclui clientes cadastrados e contatos telefônicos/e-mails vinculados.
                  </p>
                </div>
              </div>

              {/* Category: Motoristas */}
              <div 
                onClick={() => !resetAll && handleCheckboxChange("motoristas")}
                className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                  resetAll ? "opacity-60 bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800" :
                  options.motoristas ? "border-rose-200 dark:border-rose-800/50 bg-rose-50/10 dark:bg-rose-950/5" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className={`p-2 rounded-xl mt-0.5 ${options.motoristas ? "bg-rose-50 dark:bg-rose-950/20 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                  <CarFront className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Motoristas</span>
                    <input 
                      type="checkbox" 
                      disabled={resetAll}
                      checked={options.motoristas} 
                      onChange={() => {}}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                    Exclui a lista de motoristas cadastrados e registros de placas.
                  </p>
                </div>
              </div>

              {/* Category: Produtos */}
              <div 
                onClick={() => !resetAll && handleCheckboxChange("produtos")}
                className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                  resetAll ? "opacity-60 bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800" :
                  options.produtos ? "border-rose-200 dark:border-rose-800/50 bg-rose-50/10 dark:bg-rose-950/5" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className={`p-2 rounded-xl mt-0.5 ${options.produtos ? "bg-rose-50 dark:bg-rose-950/20 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                  <Package className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Produtos</span>
                    <input 
                      type="checkbox" 
                      disabled={resetAll}
                      checked={options.produtos} 
                      onChange={() => {}}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                    Exclui os nomes dos produtos cadastrados no seletor de carga.
                  </p>
                </div>
              </div>

              {/* Category: Faturas */}
              <div 
                onClick={() => !resetAll && handleCheckboxChange("faturas")}
                className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                  resetAll ? "opacity-60 bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800" :
                  options.faturas ? "border-rose-200 dark:border-rose-800/50 bg-rose-50/10 dark:bg-rose-950/5" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className={`p-2 rounded-xl mt-0.5 ${options.faturas ? "bg-rose-50 dark:bg-rose-950/20 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                  <FileText className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Faturas de Clientes</span>
                    <input 
                      type="checkbox" 
                      disabled={resetAll}
                      checked={options.faturas} 
                      onChange={() => {}}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                    Exclui histórico de cobranças/faturas manuais no módulo de Contas a Receber.
                  </p>
                </div>
              </div>

              {/* Category: Tarifas */}
              <div 
                onClick={() => !resetAll && handleCheckboxChange("tarifas")}
                className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                  resetAll ? "opacity-60 bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800" :
                  options.tarifas ? "border-rose-200 dark:border-rose-800/50 bg-rose-50/10 dark:bg-rose-950/5" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className={`p-2 rounded-xl mt-0.5 ${options.tarifas ? "bg-rose-50 dark:bg-rose-950/20 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                  <Map className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Tabela de Tarifas BR</span>
                    <input 
                      type="checkbox" 
                      disabled={resetAll}
                      checked={options.tarifas} 
                      onChange={() => {}}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                    Exclui a tabela referencial de tarifas de transporte nacional.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-red-50 dark:bg-red-950/10 border border-red-200 dark:border-red-800/30 rounded-2xl flex items-start space-x-3 text-red-800 dark:text-red-300">
            <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm">Atenção Crítica</h4>
              <p className="text-xs mt-1 leading-relaxed opacity-90">
                Esta ação apagará de forma permanente os dados que estão armazenados no sistema. Uma vez executada, não haverá formas de recuperar os registros. Certifique-se de ter finalizado qualquer conferência pendente antes de prosseguir.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 bg-slate-50 dark:bg-slate-850 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={triggerResetModal}
            className="flex items-center space-x-2 px-6 py-3 font-bold text-sm text-white bg-rose-600 hover:bg-rose-700 hover:shadow-lg dark:hover:shadow-rose-950/20 active:scale-[0.98] rounded-xl transition-all duration-150 shadow-sm"
          >
            <Trash2 className="w-4 h-4" />
            <span>Resetar Dados Selecionados</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col border border-slate-100 dark:border-slate-850 animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50">
              <h3 className="text-lg font-bold text-rose-900 dark:text-rose-400 flex items-center">
                <Trash2 className="h-5 w-5 mr-2 text-rose-600" />
                Confirmar Limpeza
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-300 transition-colors"
              >
                +
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-semibold">
                Você receberá uma limpa completa dos registros selecionados. 
              </p>
              
              <div className="bg-slate-50 dark:bg-slate-850 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-500 space-y-1">
                <div className="font-bold mb-1 text-slate-700">Tabelas que serão limpas:</div>
                {resetAll ? (
                  <span>• Tudo (Todos os dados de Viagens, Clientes, Motoristas, Produtos, Faturas, Tarifas)</span>
                ) : (
                  Object.entries(options)
                    .filter(([_, enabled]) => enabled)
                    .map(([key]) => (
                      <div key={key} className="capitalize font-mono">
                        • {key === "viagens" ? "Viagens (CT-e) e Históricos" : key}
                      </div>
                    ))
                )}
              </div>

              <div>
                <label
                  htmlFor="confirm-phrase"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide mb-2"
                >
                  Digite a palavra <span className="text-rose-600 font-extrabold select-all">CONFIRMAR</span> para prosseguir:
                </label>
                <input
                  id="confirm-phrase"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="block w-full border font-bold text-center tracking-wider border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 p-3 text-slate-900 dark:text-slate-100 focus:bg-white focus:border-rose-500 focus:ring-rose-500 transition-colors sm:text-sm"
                  placeholder="DIGITE CONFIRMAR"
                  maxLength={15}
                />
              </div>

              {error && (
                <p className="text-xs text-red-600 dark:text-red-400 font-bold bg-red-50 dark:bg-red-950/20 p-2.5 rounded-lg border border-red-200 dark:border-red-900/30">
                  {error}
                </p>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50 dark:bg-slate-850">
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                onClick={executeReset}
                disabled={confirmText !== "CONFIRMAR" || loading}
                className="flex items-center space-x-2 rounded-xl px-5 py-2 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Redefinindo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Resetar Agora</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
