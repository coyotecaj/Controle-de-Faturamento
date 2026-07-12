import { useState, useEffect } from "react";
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  getDay,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  AlertCircle,
  Filter,
  FileDown,
  Printer,
} from "lucide-react";
import { formatCurrency, formatCNPJ } from "../lib/utils";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface CalendarioViagem {
  id: number;
  date: string;
  nota_fiscal: string;
  cte: string;
  cliente_id: number;
  cliente_nome?: string;
  cliente_cnpj?: string;
  value: number;
  status: string;
  situacao: "Pago" | "Pendente" | "Atrasado" | "Retido";
  data_pagamento?: string;
  antecipado?: number;
  data_antecipacao?: string;
  data_emissao_cte?: string;
}

export function Calendario() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [recebimentos, setRecebimentos] = useState<CalendarioViagem[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"vencimento" | "previsao" | "pagamento">("vencimento");
  const [selectedClienteId, setSelectedClienteId] = useState<number | null>(null);
  const [filterSituacao, setFilterSituacao] = useState<"TODOS" | "PAGO" | "PENDENTE" | "ATRASADA" | "RETIDO">("TODOS");

  useEffect(() => {
    fetch("/api/calendario")
      .then((res) => res.json())
      .then((data) => {
        setRecebimentos(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  const handleGenerateDayPdf = () => {
    if (!selectedDate || !selectedDateStr) return;

    // Filter non-excluded elements whose Previsão de Recebimento matches selectedDateStr
    const itemsForPdf = recebimentos.filter((item) => {
      const itemDate = item.date ? item.date.split("T")[0].split(" ")[0] : "";
      return itemDate === selectedDateStr;
    });

    if (itemsForPdf.length === 0) {
      alert("Não há recebimentos previstos para esta data.");
      return;
    }

    // Sort by client name
    itemsForPdf.sort((a, b) => {
      const nameA = a.cliente_nome || "";
      const nameB = b.cliente_nome || "";
      return nameA.localeCompare(nameB);
    });

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const formattedDate = format(selectedDate, "dd/MM/yyyy");
    const nowFormatted = new Date().toLocaleString("pt-BR");

    // Decorative top line (indigo)
    doc.setFillColor(79, 70, 229);
    doc.rect(14, 10, 182, 3, "F");

    // Title and metadata
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text("RELAÇÃO DE RECEBIMENTOS POR DIA", 14, 21);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Previsões de Recebimento para a data selecionada: ${formattedDate}`, 14, 26);
    doc.text(`Relatório gerado em: ${nowFormatted}`, 14, 30);

    // Summary Box
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 34, 182, 18, 2, 2, "F");
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 34, 182, 18, 2, 2, "D");

    const totalValue = itemsForPdf.reduce((sum, item) => sum + item.value, 0);
    const totalClients = new Set(itemsForPdf.map((item) => item.cliente_id)).size;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("RESUMO DOS RECEBIMENTOS:", 18, 39);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `• Data: ${formattedDate}   • Clientes: ${totalClients}   • Total de Documentos: ${itemsForPdf.length}   • Valor Total Geral: ${formatCurrency(totalValue)}`,
      18,
      45
    );

    // Build Table
    const tableBody = itemsForPdf.map((item) => {
      const cnpjFormatted = item.cliente_cnpj ? formatCNPJ(item.cliente_cnpj) : "-";
      const statusText = item.status === "PAGO" ? "Pago" : item.situacao;
      return [
        item.cliente_nome || "Não Informado",
        cnpjFormatted,
        item.nota_fiscal || "-",
        item.cte || "-",
        statusText,
        formatCurrency(item.value),
      ];
    });

    autoTable(doc, {
      startY: 58,
      head: [[
        { content: "Cliente", styles: { halign: "left" } },
        { content: "CNPJ", styles: { halign: "left" } },
        { content: "NF", styles: { halign: "center" } },
        { content: "CT-e", styles: { halign: "center" } },
        { content: "Situação", styles: { halign: "center" } },
        { content: "Valor", styles: { halign: "right" } }
      ]],
      body: tableBody,
      theme: "striped",
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
        cellPadding: 3,
      },
      bodyStyles: {
        fontSize: 8,
        cellPadding: 2.5,
        textColor: [51, 65, 85],
      },
      columnStyles: {
        0: { cellWidth: 50, fontStyle: "bold" },
        1: { cellWidth: 32 },
        2: { cellWidth: 20, halign: "center" },
        3: { cellWidth: 20, halign: "center" },
        4: { cellWidth: 22, halign: "center" },
        5: { cellWidth: 32, halign: "right", fontStyle: "bold" },
      },
      foot: [[
        { content: "TOTAL GERAL", colSpan: 5, styles: { halign: "left" } },
        { content: formatCurrency(totalValue), styles: { halign: "right" } }
      ]],
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
        fontSize: 9,
        cellPadding: 3,
      },
      margin: { left: 14, right: 14 },
      didDrawPage: (data) => {
        const pageHeight = doc.internal.pageSize.getHeight();
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(`Relação de Recebimentos por Dia - Data de Previsão: ${formattedDate}`, 14, pageHeight - 8);
        const pageString = `Página ${doc.getNumberOfPages()}`;
        doc.text(pageString, 210 - 14 - doc.getTextWidth(pageString), pageHeight - 8);
      },
    });

    const cleanFileName = `Recebimentos_${selectedDateStr.replace(/-/g, "_")}.pdf`;
    doc.save(cleanFileName);
  };

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const startDate = monthStart;
  const endDate = monthEnd;

  const dateFormat = "MMMM yyyy";

  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const startDay = getDay(startDate);
  const totalCellsNeeded = startDay + days.length > 35 ? 42 : 35;
  const endEmptyCellsCount = totalCellsNeeded - (startDay + days.length);

  // 1. Get unique clients from the received data to populate filter dropdown
  const uniqueClientes = Array.from(
    new Map(
      recebimentos
        .filter((r) => r.cliente_id && r.cliente_nome)
        .map((r) => [r.cliente_id, r.cliente_nome])
    ).entries()
  ).map(([id, nome]) => ({ id, nome: nome as string }))
   .sort((a, b) => a.nome.localeCompare(b.nome));

  // 2. Filter and map recebimentos based on filters and viewMode
  const processedRecebimentos = recebimentos
    .map((item) => {
      // Pick target calendar date based on viewMode
      let calendarDate = item.date; // default to previsao
      if (viewMode === "vencimento") {
        calendarDate = item.vencimento || item.date;
      } else if (viewMode === "pagamento") {
        calendarDate = item.data_pagamento || item.date;
      }

      // Clean up date string to YYYY-MM-DD to avoid timezone/time matching issues
      if (calendarDate && typeof calendarDate === "string") {
        calendarDate = calendarDate.split("T")[0].split(" ")[0];
      }

      // Recalculate situation based on the selected date type
      const todayStr = new Date().toISOString().split("T")[0];
      let situacao = item.situacao;
      if (item.status === "PAGO") {
        situacao = "Pago";
      } else if (item.status === "RETIDO") {
        situacao = "Retido";
      } else {
        const targetDate = calendarDate || "";
        if (targetDate && targetDate < todayStr) {
          situacao = "Atrasado";
        } else {
          situacao = "Pendente";
        }
      }

      return {
        ...item,
        calendarDate,
        situacao,
      };
    })
    .filter((item) => {
      // Filter by Client if selected
      if (selectedClienteId !== null && item.cliente_id !== selectedClienteId) {
        return false;
      }

      // Filter by Mode
      if (viewMode === "pagamento") {
        return item.status === "PAGO";
      }

      // Filter by Situation in Vencimento or Previsao Mode
      if (viewMode === "vencimento" || viewMode === "previsao") {
        if (filterSituacao === "PAGO" && item.status !== "PAGO") return false;
        if (filterSituacao === "PENDENTE" && item.situacao !== "Pendente") return false;
        if (filterSituacao === "ATRASADA" && item.situacao !== "Atrasado") return false;
        if (filterSituacao === "RETIDO" && item.situacao !== "Retido") return false;
      }

      return true;
    });

  // Group by date string (YYYY-MM-DD)
  const groupedRecebimentos = processedRecebimentos.reduce(
    (acc, current) => {
      const dKey = current.calendarDate;
      if (dKey) {
        if (!acc[dKey]) acc[dKey] = [];
        acc[dKey].push(current);
      }
      return acc;
    },
    {} as Record<string, CalendarioViagem[]>,
  );

  const selectedDateStr = selectedDate
    ? format(selectedDate, "yyyy-MM-dd")
    : null;
  const selectedDayItems = selectedDateStr
    ? groupedRecebimentos[selectedDateStr] || []
    : [];

  const situacaoColors = {
    Pago: "text-emerald-600 bg-emerald-50 border-emerald-100",
    Pendente: "text-amber-600 bg-amber-50 border-amber-100",
    Atrasado: "text-red-600 bg-red-50 border-red-100",
    Retido: "text-rose-600 bg-rose-50 border-rose-100 dark:text-rose-400 dark:bg-rose-950/30 dark:border-rose-900/50",
  };

  const situacaoIcons = {
    Pago: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
    Pendente: <Clock className="w-4 h-4 text-amber-600" />,
    Atrasado: <AlertCircle className="w-4 h-4 text-red-600" />,
    Retido: <AlertCircle className="w-4 h-4 text-rose-600" />,
  };

  return (
    <div className="flex flex-col min-h-screen pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 shrink-0">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-indigo-600" />
            Cronograma de Recebimentos
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            Visão geral de vencimentos e pagamentos
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm self-start sm:self-auto">
          <button
            onClick={prevMonth}
            className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="px-3 font-bold text-slate-700 dark:text-slate-300 capitalize min-w-[120px] text-center text-sm md:text-base">
            {format(currentDate, dateFormat, { locale: ptBR })}
          </div>
          <button
            onClick={nextMonth}
            className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="w-px h-6 bg-slate-200 mx-1"></div>
          <button
            onClick={goToToday}
            className="px-3 py-1.5 text-sm font-bold text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-xl transition-colors"
          >
            Hoje
          </button>
        </div>
      </div>

      {/* Filtros de Calendário */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-indigo-500" />
            Filtros do Calendário
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Visão:
            </span>
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as any)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            >
              <option value="vencimento">Vencimento Original (Diário)</option>
              <option value="previsao">Previsão de Recebimento</option>
              <option value="pagamento">Data de Pagamento</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Cliente:
            </span>
            <select
              value={selectedClienteId || ""}
              onChange={(e) => setSelectedClienteId(e.target.value ? Number(e.target.value) : null)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            >
              <option value="">Todos os Clientes</option>
              {uniqueClientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>

          {(viewMode === "vencimento" || viewMode === "previsao") && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Situação:
              </span>
              <select
                value={filterSituacao}
                onChange={(e) => setFilterSituacao(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
              >
                <option value="TODOS">Todas</option>
                <option value="PAGO">Pagas</option>
                <option value="PENDENTE">Pendentes</option>
                <option value="ATRASADA">Atrasadas</option>
                <option value="RETIDO">Retidas</option>
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden min-h-[650px] lg:min-h-[750px]">
        {/* Calendar Grid */}
        <div className="flex-1 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-700 min-h-[450px] lg:min-h-[520px]">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-700 shrink-0">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
              <div
                key={day}
                className="py-3 text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider"
              >
                {day}
              </div>
            ))}
          </div>
          <div className={`flex-1 grid grid-cols-7 ${totalCellsNeeded === 42 ? "grid-rows-6" : "grid-rows-5"}`}>
            {Array.from({ length: startDay }).map((_, i) => (
              <div
                key={`empty-start-${i}`}
                className="bg-slate-50/50 border-r border-b border-slate-100 dark:border-slate-700/50 last:border-r-0"
              />
            ))}

            {days.map((day) => {
              const dateKey = format(day, "yyyy-MM-dd");
              const isSelected = selectedDateStr === dateKey;
              const hasItems = groupedRecebimentos[dateKey]?.length > 0;
              const isTodayDate = isToday(day);

              const totalValue = hasItems
                ? groupedRecebimentos[dateKey].reduce(
                    (acc, curr) => acc + curr.value,
                    0,
                  )
                : 0;

              const hasAtrasado =
                hasItems &&
                groupedRecebimentos[dateKey].some(
                  (i) => i.situacao === "Atrasado",
                );
              const hasRetido =
                hasItems &&
                groupedRecebimentos[dateKey].some(
                  (i) => i.situacao === "Retido",
                );
              const hasPendente =
                hasItems &&
                groupedRecebimentos[dateKey].some(
                  (i) => i.situacao === "Pendente",
                );
              const statusDotClass = hasAtrasado || hasRetido
                ? "bg-red-500"
                : hasPendente
                  ? "bg-amber-500"
                  : "bg-emerald-500";

              return (
                <div
                  key={day.toISOString()}
                  onClick={() => setSelectedDate(day)}
                  className={`border-r border-b border-slate-100 dark:border-slate-700/50 last:border-r-0 p-2 lg:p-3 relative cursor-pointer hover:bg-indigo-50/50 transition-colors flex flex-col group ${
                    isSelected
                      ? "bg-indigo-50/50 !border-indigo-200 z-10 shadow-[0_0_0_1px_theme(colors.indigo.400)]"
                      : ""
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span
                      className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-semibold shrink-0 ${
                        isTodayDate
                          ? "bg-indigo-600 text-white shadow-sm"
                          : isSelected
                            ? "bg-indigo-100 text-indigo-700"
                            : "text-slate-700 dark:text-slate-300 group-hover:text-indigo-600"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                    {hasItems && (
                      <div
                        className={`w-2 h-2 rounded-full ${statusDotClass} mt-1.5`}
                      />
                    )}
                  </div>

                  {hasItems && (
                    <div className="mt-auto hidden sm:block">
                      <div className="text-[10px] xl:text-xs font-bold text-slate-700 dark:text-slate-300 truncate">
                        {formatCurrency(totalValue)}
                      </div>
                      <div className="text-[9px] xl:text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {groupedRecebimentos[dateKey].length} reg.
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {Array.from({ length: endEmptyCellsCount }).map((_, i) => (
              <div
                key={`empty-end-${i}`}
                className="bg-slate-50/50 border-r border-b border-slate-100 dark:border-slate-700/50 last:border-r-0"
              />
            ))}
          </div>
        </div>

        {/* Sidebar details */}
        <div className="w-full lg:w-96 flex flex-col bg-slate-50 dark:bg-slate-800/50 shrink-0 border-t lg:border-t-0 border-slate-200 dark:border-slate-700">
          <div className="p-5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 capitalize truncate">
                  {selectedDate
                    ? format(selectedDate, "dd 'de' MMMM", { locale: ptBR })
                    : "Selecione um dia"}
                </h3>
                {selectedDateStr && (
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                    Total:{" "}
                    <span className="text-indigo-600 font-bold">
                      {formatCurrency(
                        recebimentos
                          .filter((item) => {
                            const itemDate = item.date ? item.date.split("T")[0].split(" ")[0] : "";
                            return itemDate === selectedDateStr;
                          })
                          .reduce((sum, item) => sum + item.value, 0)
                      )}
                    </span>
                  </p>
                )}
              </div>
              {selectedDateStr && (
                <button
                  onClick={handleGenerateDayPdf}
                  title="Exportar Clientes e Recebimentos do Dia para PDF"
                  className="inline-flex items-center justify-center p-2.5 text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  <FileDown className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 lg:max-h-[680px]">
            {loading ? (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm font-medium">
                Carregando...
              </div>
            ) : !selectedDateStr ? (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm font-medium">
                Selecione uma data para ver os detalhes
              </div>
            ) : selectedDayItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
                <div className="w-12 h-12 bg-white dark:bg-slate-900 rounded-xl flex items-center justify-center border border-slate-100 dark:border-slate-700/50 shadow-sm">
                  <CalendarIcon className="w-6 h-6 text-slate-300" />
                </div>
                <div>
                  <p className="font-bold text-slate-700 dark:text-slate-300">Sem registros</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Nenhum recebimento
                    <br />
                    previsto para este dia.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3 hover:border-indigo-200 transition-colors group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                          Nota Fiscal: {item.nota_fiscal || "-"}
                        </div>
                        <div className="text-lg font-black text-slate-900 dark:text-slate-100">
                          {formatCurrency(item.value)}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div
                          className={`px-2 py-1 flex items-center gap-1.5 rounded-md border text-xs font-bold ${situacaoColors[item.situacao]}`}
                        >
                          {situacaoIcons[item.situacao]}
                          {item.situacao === "Retido" ? "RETIDO" : item.situacao}
                        </div>
                        {item.status === "PAGO" && item.data_pagamento && (
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tracking-wide">
                            {(() => {
                              try {
                                const d = new Date(item.data_pagamento + "T12:00:00");
                                if (isNaN(d.getTime())) return "";
                                return format(d, "dd/MM/yyyy");
                              } catch (e) {
                                return "";
                              }
                            })()}
                          </span>
                        )}
                      </div>
                    </div>
                    {item.cliente_nome && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                        <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px] block mb-0.5">Cliente</span>
                        <div className="font-bold text-slate-800 dark:text-slate-200 truncate" title={item.cliente_nome}>
                          {item.cliente_nome}
                        </div>
                      </div>
                    )}
                    {item.cte && (
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg border border-slate-100 dark:border-slate-700/50 text-xs font-semibold text-slate-600 dark:text-slate-300 flex flex-col gap-1.5">
                        <div className="flex justify-between">
                          <span>CT-e</span>
                          <span className="font-bold">{item.cte}</span>
                        </div>
                        {item.data_emissao_cte && (
                          <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium pt-1.5 border-t border-slate-100 dark:border-slate-800/50">
                            <span>Emissão</span>
                            <span>
                              {(() => {
                                try {
                                  const cleanDate = item.data_emissao_cte.split("T")[0].split(" ")[0];
                                  const parts = cleanDate.split("-");
                                  if (parts.length === 3) {
                                    return `${parts[2]}/${parts[1]}/${parts[0]}`;
                                  }
                                  return item.data_emissao_cte;
                                } catch (e) {
                                  return item.data_emissao_cte;
                                }
                              })()}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {item.antecipado === 1 && (
                      <div className="bg-indigo-50 dark:bg-indigo-500/10 p-2 rounded-lg border border-indigo-100 dark:border-indigo-500/10 text-xs font-semibold text-indigo-700 dark:text-indigo-400 flex justify-between">
                        <span>Antecipado</span>
                        <span>
                          {item.data_antecipacao ? (() => {
                            try {
                              const d = new Date(item.data_antecipacao + "T12:00:00");
                              if (isNaN(d.getTime())) return "-";
                              return format(d, "dd/MM/yyyy");
                            } catch (e) {
                              return "Sim";
                            }
                          })() : "Sim"}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
