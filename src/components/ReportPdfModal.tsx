import React, { useState, useEffect } from "react";
import { X, FileDown, Calendar, User, Briefcase, FileCode2, Info } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "../lib/utils";

interface Viagem {
  id: number;
  data_nf: string;
  nota_fiscal: string;
  cte: number;
  chave_cte?: string;
  parent_cte_id?: number | null;
  status: string;
  motorista_nome: string;
  cliente_nome: string;
  destino: string;
  frete: number;
  icms?: number;
  total: number;
  quantidade?: number;
  observacoes?: string;
  vencimento?: string;
}

interface ReportPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  viagens: Viagem[];
  initialFilters: {
    motoristaFilter: string;
    clienteFilter: string;
    periodFilter: string;
    startDate: string;
    endDate: string;
  };
}

export function ReportPdfModal({
  isOpen,
  onClose,
  viagens,
  initialFilters,
}: ReportPdfModalProps) {
  // Modal filter states
  const [period, setPeriod] = useState("Este Mês");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedCliente, setSelectedCliente] = useState("");
  const [selectedMotorista, setSelectedMotorista] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [groupByCliente, setGroupByCliente] = useState(false);

  // Synchronize modal filters with current page filters on open
  useEffect(() => {
    if (isOpen) {
      setPeriod(initialFilters.periodFilter || "Todo o Período");
      setStartDate(initialFilters.startDate || "");
      setEndDate(initialFilters.endDate || "");
      setSelectedCliente(initialFilters.clienteFilter || "");
      setSelectedMotorista(initialFilters.motoristaFilter || "");
    }
  }, [isOpen, initialFilters]);

  if (!isOpen) return null;

  // Get unique candidates for selection from overall viagens list
  const uniqueClientes = Array.from(
    new Set(viagens.map((v) => v.cliente_nome).filter(Boolean))
  ).sort();

  const uniqueMotoristas = Array.from(
    new Set(viagens.map((v) => v.motorista_nome).filter(Boolean))
  ).sort();

  // Helper date function
  const isDateInSelectedPeriod = (dataNfStr: string) => {
    if (!dataNfStr) return false;

    if (period === "Este Mês") {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, "0");
      return dataNfStr.startsWith(`${year}-${month}`);
    }

    if (period === "Últimos 30 dias") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(today.getDate() - 30);
      thirtyDaysAgo.setHours(0, 0, 0, 0);

      const parts = dataNfStr.split("-");
      if (parts.length === 3) {
        const vYear = parseInt(parts[0], 10);
        const vMonth = parseInt(parts[1], 10);
        const vDay = parseInt(parts[2], 10);
        const vDate = new Date(vYear, vMonth - 1, vDay);
        vDate.setHours(0, 0, 0, 0);
        return vDate >= thirtyDaysAgo && vDate <= today;
      }
      return false;
    }

    if (period === "Este Ano") {
      const today = new Date();
      return dataNfStr.startsWith(`${today.getFullYear()}-`);
    }

    if (period === "Personalizado") {
      if (startDate && dataNfStr < startDate) return false;
      if (endDate && dataNfStr > endDate) return false;
      return true;
    }

    return true; // "Todo o Período"
  };

  // Filter viagens specifically for printing (reacting instantly)
  const filteredViagens = viagens.filter((viagem) => {
    if (selectedCliente && viagem.cliente_nome !== selectedCliente) return false;
    if (selectedMotorista && viagem.motorista_nome !== selectedMotorista) return false;
    if (!isDateInSelectedPeriod(viagem.data_nf)) return false;
    return true;
  }).sort((a, b) => {
    if (!a.data_nf) return 1;
    if (!b.data_nf) return -1;
    return a.data_nf.localeCompare(b.data_nf);
  });

  // Calculate totals for report preview instantly
  const totalFrete = filteredViagens.reduce((sum, v) => sum + (v.frete || 0), 0);
  const totalIcms = filteredViagens.reduce((sum, v) => sum + (v.icms || 0), 0);
  const totalGeral = filteredViagens.reduce((sum, v) => sum + (v.total || 0), 0);
  const totalM3 = filteredViagens.reduce((sum, v) => sum + Number(v.quantidade || 0), 0);

  // Generate A4 Landscape PDF using jsPDF + Table
  const handleGeneratePdf = () => {
    setIsGenerating(true);
    
    setTimeout(() => {
      try {
        const doc = new jsPDF({
          orientation: "landscape",
          unit: "mm",
          format: "a4",
        });

        const nowFormatted = new Date().toLocaleString("pt-BR");
        let periodLabel = period;
        if (period === "Personalizado") {
          const startF = startDate ? startDate.split("-").reverse().join("/") : "Início";
          const endF = endDate ? endDate.split("-").reverse().join("/") : "Fim";
          periodLabel = `Personalizado (${startF} a ${endF})`;
        } else if (period === "Este Mês") {
          const meses = [
            "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
            "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
          ];
          const currentMonthName = meses[new Date().getMonth()];
          periodLabel = currentMonthName;
        }

        if (groupByCliente) {
          // --- REPORT GROUPED BY CLIENT ---
          // Group filteredViagens by client name
          const clientGroups: Record<string, Viagem[]> = {};
          filteredViagens.forEach((v) => {
            const key = v.cliente_nome || "Não Informado";
            if (!clientGroups[key]) {
              clientGroups[key] = [];
            }
            clientGroups[key].push(v);
          });

          const sortedClientNames = Object.keys(clientGroups).sort();

          // PAGE 1: Consolidated Cover / Summary by Client
          doc.setFillColor(79, 70, 229); // Indigo 600
          doc.rect(14, 10, 269, 3, "F");

          // Document Title
          doc.setFont("helvetica", "bold");
          doc.setFontSize(18);
          doc.setTextColor(15, 23, 42); // slate-900
          doc.text("CONSOLIDADO DE FATURAMENTO POR CLIENTE", 14, 20);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139); // slate-500
          doc.text(`Gerado em: ${nowFormatted} | Exportação A4 Paisagem`, 14, 25);

          // Filters summary
          doc.setFillColor(248, 250, 252); // slate-50
          doc.roundedRect(14, 29, 269, 20, 2, 2, "F");
          doc.setDrawColor(226, 232, 240); // slate-200
          doc.roundedRect(14, 29, 269, 20, 2, 2, "D");

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105); // slate-600
          doc.text("RESUMO GERAL DOS CLIENTES ATENDIDOS:", 18, 34);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85); // slate-700
          doc.text(`• Período: ${periodLabel}    • Motorista: ${selectedMotorista || "Todos os motoristas"}    • Total de Clientes: ${sortedClientNames.length}    • Volume Geral: ${totalM3.toFixed(3)} m³    • Faturamento Geral: ${formatCurrency(totalGeral)}`, 18, 41);

          // Build cover table: Client name, count of viagens, total m³, total value faturado
          const coverTableBody = sortedClientNames.map((clientName) => {
            const clientViagens = clientGroups[clientName];
            const clientM3 = clientViagens.reduce((sum, v) => sum + Number(v.quantidade || 0), 0);
            const clientTotal = clientViagens.reduce((sum, v) => sum + (v.total || 0), 0);
            return [
              clientName,
              String(clientViagens.length),
              clientM3.toFixed(3),
              formatCurrency(clientTotal),
            ];
          });

          autoTable(doc, {
            startY: 54,
            head: [[
              { content: "Nome do Cliente", styles: { halign: "left" } },
              { content: "Nº de Conhecimentos (CT-e)", styles: { halign: "center" } },
              { content: "Volume Total (m³)", styles: { halign: "right" } },
              { content: "Valor Total Faturado", styles: { halign: "right" } }
            ]],
            body: coverTableBody,
            theme: "striped",
            headStyles: {
              fillColor: [15, 23, 42],
              textColor: [255, 255, 255],
              fontStyle: "bold",
              fontSize: 9.5,
              cellPadding: 3.5,
            },
            bodyStyles: {
              fontSize: 9,
              cellPadding: 3,
              textColor: [51, 65, 85],
            },
            columnStyles: {
              0: { cellWidth: "auto", fontStyle: "bold" },
              1: { cellWidth: 50, halign: "center" },
              2: { cellWidth: 50, halign: "right" },
              3: { cellWidth: 50, halign: "right", fontStyle: "bold" },
            },
            foot: [[
              { content: "TOTAL GERAL", styles: { halign: "left" } },
              { content: String(filteredViagens.length), styles: { halign: "center" } },
              { content: totalM3.toFixed(3), styles: { halign: "right" } },
              { content: formatCurrency(totalGeral), styles: { halign: "right" } },
            ]],
            footStyles: {
              fillColor: [241, 245, 249],
              textColor: [15, 23, 42],
              fontStyle: "bold",
              fontSize: 9.5,
              cellPadding: 3.5,
            },
            margin: { left: 14, right: 14 },
            didDrawPage: (data) => {
              const pageHeight = doc.internal.pageSize.getHeight();
              doc.setFont("helvetica", "normal");
              doc.setFontSize(7.5);
              doc.setTextColor(148, 163, 184);
              doc.text("Relatório Consolidado de Faturamento por Cliente", 14, pageHeight - 8);
              const pageString = `Página ${doc.getNumberOfPages()} de {total_pages_count_string}`;
              doc.text(pageString, 297 - 14 - doc.getTextWidth(pageString), pageHeight - 8);
            }
          });

          // PAGE 2+: Standalone details for each Client
          sortedClientNames.forEach((clientName) => {
            doc.addPage();

            // Page header line
            doc.setFillColor(79, 70, 229); // Indigo 600
            doc.rect(14, 10, 269, 3, "F");

            // Document Title with client name before the report itself
            doc.setFont("helvetica", "bold");
            doc.setFontSize(14);
            doc.setTextColor(15, 23, 42); // slate-900
            doc.text(`CLIENTE: ${clientName.toUpperCase()}`, 14, 20);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(100, 116, 139);
            doc.text(`Relatório Detalhado de Conhecimentos de Transporte (CT-e) | Período: ${periodLabel}`, 14, 25);

            // Calculate client specific totals
            const clientViagens = clientGroups[clientName];
            const clientTotalFrete = clientViagens.reduce((sum, v) => sum + (v.frete || 0), 0);
            const clientTotalIcms = clientViagens.reduce((sum, v) => sum + (v.icms || 0), 0);
            const clientTotalGeral = clientViagens.reduce((sum, v) => sum + (v.total || 0), 0);
            const clientTotalM3 = clientViagens.reduce((sum, v) => sum + Number(v.quantidade || 0), 0);

            // Client KPI box summary at top of detail
            doc.setFillColor(248, 250, 252); // slate-50
            doc.roundedRect(14, 29, 269, 20, 2, 2, "F");
            doc.setDrawColor(226, 232, 240); // slate-200
            doc.roundedRect(14, 29, 269, 20, 2, 2, "D");

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.5);
            doc.setTextColor(71, 85, 105);
            doc.text("DESEMPENHO DO CLIENTE NO PERÍODO:", 18, 34);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(51, 65, 85);
            doc.text(`• Total de Viagens: ${clientViagens.length}`, 18, 41);
            
            // Transported quantity and faturados
            doc.setFont("helvetica", "bold");
            doc.text(`• Volume Total: ${clientTotalM3.toFixed(3)} m³`, 80, 41);
            doc.text(`• Frete Líquido: ${formatCurrency(clientTotalFrete)}`, 145, 41);
            doc.text(`• ICMS: ${formatCurrency(clientTotalIcms)}`, 200, 41);

            doc.setTextColor(16, 185, 129); // emerald-600
            doc.text(`• Faturamento Total: ${formatCurrency(clientTotalGeral)}`, 235, 41);

            // Detailed table
            const clientTableBody = clientViagens.map((viagem) => {
              const dataFormatted = viagem.data_nf
                ? viagem.data_nf.split("-").reverse().join("/")
                : "-";
              
              return [
                dataFormatted,
                String(viagem.cte || "-"),
                String(viagem.nota_fiscal || "-"),
                viagem.destino || "-",
                Number(viagem.quantidade || 0).toFixed(3),
                formatCurrency(viagem.frete || 0),
                formatCurrency(viagem.icms || 0),
                formatCurrency(viagem.total || 0),
              ];
            });

            autoTable(doc, {
              startY: 54,
              head: [[
                { content: "Data", styles: { halign: "left" } },
                { content: "CT-e", styles: { halign: "left" } },
                { content: "NF", styles: { halign: "left" } },
                { content: "Destino das Viagens", styles: { halign: "left" } },
                { content: "m³", styles: { halign: "right" } },
                { content: "Valor FRETE", styles: { halign: "right" } },
                { content: "ICMS", styles: { halign: "right" } },
                { content: "Total", styles: { halign: "right" } }
              ]],
              body: clientTableBody,
              theme: "striped",
              headStyles: {
                fillColor: [15, 23, 42],
                textColor: [255, 255, 255],
                fontStyle: "bold",
                fontSize: 8.5,
                cellPadding: 2.5,
              },
              bodyStyles: {
                fontSize: 8,
                cellPadding: 2.5,
                textColor: [51, 65, 85],
              },
              columnStyles: {
                0: { cellWidth: 20 }, // Data
                1: { cellWidth: 15 }, // CT-e
                2: { cellWidth: 20 }, // NF
                3: { cellWidth: "auto" }, // Destino
                4: { cellWidth: 20, halign: "right" }, // m3
                5: { cellWidth: 28, halign: "right" }, // Valor FRETE
                6: { cellWidth: 25, halign: "right" }, // ICMS
                7: { cellWidth: 32, halign: "right", fontStyle: "bold" }, // Total
              },
              foot: [[
                { content: "TOTAL DO CLIENTE", styles: { halign: "left" } },
                { content: "", styles: { halign: "left" } },
                { content: "", styles: { halign: "left" } },
                { content: `${clientViagens.length} viagem(ns) listada(s)`, styles: { halign: "left" } },
                { content: clientTotalM3.toFixed(3), styles: { halign: "right" } },
                { content: formatCurrency(clientTotalFrete), styles: { halign: "right" } },
                { content: formatCurrency(clientTotalIcms), styles: { halign: "right" } },
                { content: formatCurrency(clientTotalGeral), styles: { halign: "right" } },
              ]],
              footStyles: {
                fillColor: [241, 245, 249],
                textColor: [15, 23, 42],
                fontStyle: "bold",
                fontSize: 8,
                cellPadding: 2.5,
              },
              margin: { left: 14, right: 14 },
              didDrawPage: (data) => {
                const pageHeight = doc.internal.pageSize.getHeight();
                doc.setFont("helvetica", "normal");
                doc.setFontSize(7.5);
                doc.setTextColor(148, 163, 184);
                doc.text(`Relatório Detalhado | Cliente: ${clientName}`, 14, pageHeight - 8);
                const pageString = `Página ${doc.getNumberOfPages()} de {total_pages_count_string}`;
                doc.text(pageString, 297 - 14 - doc.getTextWidth(pageString), pageHeight - 8);
              }
            });
          });

        } else {
          // --- STANDARD / ORIGINAL REPORT (DEFAULT) ---
          // Margins: Left/Right 14mm, Top 15mm
          // Table layout setup - Title & Decorative header bar
          doc.setFillColor(79, 70, 229); // Indigo 600
          doc.rect(14, 10, 269, 3, "F");

          // Document Title
          doc.setFont("helvetica", "bold");
          doc.setFontSize(18);
          doc.setTextColor(15, 23, 42); // slate-900
          doc.text("RELATÓRIO DE FATURAMENTO - CT-E", 14, 20);

          // Subtitle & Generated Info
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139); // slate-500
          doc.text(`Gerado em: ${nowFormatted} | Exportação A4 Paisagem`, 14, 25);

          // Applied Filters Section Box
          doc.setFillColor(248, 250, 252); // slate-50
          doc.roundedRect(14, 29, 175, 28, 2, 2, "F");
          doc.setDrawColor(226, 232, 240); // slate-200
          doc.roundedRect(14, 29, 175, 28, 2, 2, "D");

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105); // slate-600
          doc.text("FILTROS SELECIONADOS PARA IMPRESSÃO:", 18, 34);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85); // slate-700
          
          doc.text(`• Período: ${periodLabel}`, 18, 39);
          doc.text(`• Cliente: ${selectedCliente || "Todos os clientes"}`, 18, 43);
          doc.text(`• Motorista: ${selectedMotorista || "Todos os motoristas"}`, 18, 47);
          doc.text(`• Total de CT-es do Período: ${filteredViagens.length}`, 18, 51);

          // KPI totals block on the right
          doc.setFillColor(248, 250, 252); // slate-50
          doc.roundedRect(196, 29, 87, 28, 2, 2, "F");
          doc.setDrawColor(226, 232, 240); // slate-200
          doc.roundedRect(196, 29, 87, 28, 2, 2, "D");

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          doc.text("CONSOLIDACAO FINANCEIRA", 200, 34);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.text(`Total de CT-es: ${filteredViagens.length}`, 200, 39);
          doc.text(`Volume Total: ${totalM3.toFixed(3)} m³`, 200, 43);
          doc.text(`Frete Total: ${formatCurrency(totalFrete)}`, 200, 47);
          doc.text(`ICMS Total: ${formatCurrency(totalIcms)}`, 200, 51);
          
          doc.setFont("helvetica", "bold");
          doc.setTextColor(79, 70, 229); // Indigo 600
          doc.text(`TOTAL GERAL: ${formatCurrency(totalGeral)}`, 200, 55);

          // Prepare table body columns: Data, CT-e, NF, Cliente/Destino, Valor FRETE, ICMS, Total
          const tableBody = filteredViagens.map((viagem) => {
            const dataFormatted = viagem.data_nf
              ? viagem.data_nf.split("-").reverse().join("/")
              : "-";
            
            return [
              dataFormatted,
              String(viagem.cte || "-"),
              String(viagem.nota_fiscal || "-"),
              {
                content: `${viagem.cliente_nome}\nDestino: ${viagem.destino || "-"}`,
                styles: { cellPadding: 2 }
              },
              Number(viagem.quantidade || 0).toFixed(3),
              formatCurrency(viagem.frete || 0),
              formatCurrency(viagem.icms || 0),
              formatCurrency(viagem.total || 0),
            ];
          });

          // Compile Table
          autoTable(doc, {
            startY: 61,
            head: [[
              { content: "Data", styles: { halign: "left" } },
              { content: "CT-e", styles: { halign: "left" } },
              { content: "NF", styles: { halign: "left" } },
              { content: "Cliente / Destino", styles: { halign: "left" } },
              { content: "m³", styles: { halign: "right" } },
              { content: "Valor FRETE", styles: { halign: "right" } },
              { content: "ICMS", styles: { halign: "right" } },
              { content: "Total", styles: { halign: "right" } }
            ]],
            body: tableBody,
            theme: "striped",
            headStyles: {
              fillColor: [15, 23, 42], // deep slate-900
              textColor: [255, 255, 255],
              fontStyle: "bold",
              fontSize: 9,
              cellPadding: 3,
            },
            bodyStyles: {
              fontSize: 8,
              cellPadding: 2.5,
              textColor: [51, 65, 85], // slate-700
            },
            columnStyles: {
              0: { cellWidth: 20 }, // Data
              1: { cellWidth: 15 }, // CT-e
              2: { cellWidth: 20 }, // NF
              3: { cellWidth: "auto" }, // Cliente / Destino
              4: { cellWidth: 20, halign: "right" }, // m3
              5: { cellWidth: 28, halign: "right" }, // Valor FRETE
              6: { cellWidth: 25, halign: "right" }, // ICMS
              7: { cellWidth: 32, halign: "right", fontStyle: "bold" }, // Total
            },
            foot: [[
              { content: "TOTAL GERAL", styles: { halign: "left" } },
              { content: "", styles: { halign: "left" } },
              { content: "", styles: { halign: "left" } },
              { content: `${filteredViagens.length} viagem(ns) listada(s)`, styles: { halign: "left" } },
              { content: totalM3.toFixed(3), styles: { halign: "right" } },
              { content: formatCurrency(totalFrete), styles: { halign: "right" } },
              { content: formatCurrency(totalIcms), styles: { halign: "right" } },
              { content: formatCurrency(totalGeral), styles: { halign: "right" } },
            ]],
            footStyles: {
              fillColor: [241, 245, 249], // slate-100
              textColor: [15, 23, 42], // slate-900
              fontStyle: "bold",
              fontSize: 8.5,
              cellPadding: 3,
            },
            margin: { left: 14, right: 14 },
            didDrawPage: (data) => {
              const pageHeight = doc.internal.pageSize.getHeight();
              doc.setFont("helvetica", "normal");
              doc.setFontSize(7.5);
              doc.setTextColor(148, 163, 184); // slate-400
              
              const footerText = "Relatório Oficial de Viagens CT-e | Formato A4 Paisagem";
              doc.text(footerText, 14, pageHeight - 8);

              const pageString = `Página ${doc.getNumberOfPages()} de {total_pages_count_string}`;
              doc.text(pageString, 297 - 14 - doc.getTextWidth(pageString), pageHeight - 8);
            }
          });

          // -----------------------------------------------------
          // NOVOS INDICADORES DE DESEMPENHO (ÚLTIMA PÁGINA)
          // -----------------------------------------------------
          const dailyObj: Record<string, number> = {};

          filteredViagens.forEach(v => {
            if (v.data_nf) {
              const current = dailyObj[v.data_nf] || 0;
              dailyObj[v.data_nf] = current + (v.total || 0);
            }
          });

          const chronologicalDays = Object.keys(dailyObj).sort((a, b) => a.localeCompare(b));

          if (chronologicalDays.length > 0) {
            doc.addPage();
            
            const pageHeight = doc.internal.pageSize.getHeight();
            const pageWidth = doc.internal.pageSize.getWidth();

            // Header
            doc.setFillColor(79, 70, 229); // Indigo 600
            doc.rect(14, 10, pageWidth - 28, 3, "F");

            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.setTextColor(15, 23, 42); 
            doc.text("INDICADORES DE DESEMPENHO", 14, 20);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(100, 116, 139);
            doc.text(`Evolução do faturamento por dia. (Exibindo todos os dias de faturamento do período)`, 14, 25);

            // Card Background
            doc.setFillColor(248, 250, 252);
            doc.roundedRect(14, 32, pageWidth - 28, 140, 3, 3, "F");
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(14, 32, pageWidth - 28, 140, 3, 3, "D");

            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(15, 23, 42);
            doc.text("FATURAMENTO DIÁRIO NO PERÍODO", 20, 42);

            // Chart Dimensions
            const chartX = 20;
            const chartYPos = 150; // Base baseline for the bars
            const chartWidth = pageWidth - 40;
            const maxBarHeight = 90;
            
            const maxVal = Math.max(...Object.values(dailyObj));
            const daysCount = chronologicalDays.length;
            
            // Calculate column widths
            const availableWidthPerColumn = chartWidth / daysCount;
            const colWidth = Math.max(2, Math.min(12, availableWidthPerColumn * 0.7)); 
            
            let currentX = chartX + (availableWidthPerColumn / 2) - (colWidth / 2);

            for (let i = 0; i < daysCount; i++) {
              const dateStr = chronologicalDays[i]; // 'YYYY-MM-DD'
              const val = dailyObj[dateStr];
              const [year, month, day] = dateStr.split('-');
              const displayDay = `${day}/${month}`;
              
              const barHeight = maxVal > 0 ? (val / maxVal) * maxBarHeight : 0;
              const isHighest = val === maxVal;
              
              if (isHighest) {
                doc.setFillColor(34, 197, 94); // green-500
              } else {
                doc.setFillColor(99, 102, 241); // indigo-500
              }
              
              if (barHeight > 0) {
                doc.roundedRect(currentX, chartYPos - barHeight, colWidth, barHeight, 1, 1, "F");
              }
              
              // X-Axis Text
              doc.setFont("helvetica", "bold");
              doc.setFontSize(daysCount > 15 ? 6 : 8);
              doc.setTextColor(100, 116, 139);
              
              const txtWidth = doc.getTextWidth(displayDay);
              doc.text(displayDay, currentX + (colWidth / 2) - (txtWidth / 2), chartYPos + 6);
              
              if (daysCount <= 40) {
                  const valTxt = new Intl.NumberFormat('pt-BR', { notation: 'compact', compactDisplay: 'short' }).format(val);
                  doc.setFont("helvetica", "bold");
                  doc.setFontSize(daysCount > 15 ? 9 : 11);
                  doc.setTextColor(71, 85, 105);
                  const textX = currentX + (colWidth / 2) + (daysCount > 15 ? 1.5 : 2.5);
                  const textY = chartYPos - barHeight - 2.5;
                  
                  doc.text(valTxt, textX, textY, { angle: 90 });
              }

              currentX += availableWidthPerColumn;
            }

            // Y-Axis lines
            doc.setDrawColor(226, 232, 240);
            doc.setLineDashPattern([2, 2], 0);
            
            ['50', '100'].forEach((pct, index) => {
               const h = (maxVal * parseInt(pct) / 100);
               const lineY = chartYPos - ((h / maxVal) * maxBarHeight);
               doc.line(chartX, lineY, chartX + chartWidth, lineY);
               
               doc.setFont("helvetica", "normal");
               doc.setFontSize(6);
               doc.setTextColor(148, 163, 184);
               doc.text(formatCurrency(h), chartX, lineY - 1);
            });
            doc.setLineDashPattern([], 0); // reset pattern

            // Footer
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            doc.setTextColor(148, 163, 184);
            
            const footerText = "Relatório Oficial de Viagens CT-e | Formato A4 Paisagem";
            doc.text(footerText, 14, pageHeight - 8);

            const pageString = `Página ${doc.getNumberOfPages()} de {total_pages_count_string}`;
            doc.text(pageString, pageWidth - 14 - doc.getTextWidth(pageString), pageHeight - 8);
          }
        }

        // Put Total Pages
        if (typeof doc.putTotalPages === 'function') {
          doc.putTotalPages("{total_pages_count_string}");
        }

        // Save file down
        const fileName = `Relatorio_Viagens_CTE_${new Date().toISOString().slice(0,10)}.pdf`;
        doc.save(fileName);
        onClose();
      } catch (err) {
        console.error("Erro ao exportar PDF:", err);
        alert("Ocorreu um erro ao compilar o PDF do relatório. Verifique os dados e tente novamente.");
      } finally {
        setIsGenerating(false);
      }
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-150 dark:border-slate-800 flex items-center justify-between bg-indigo-50/10 dark:bg-slate-800/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl flex items-center justify-center">
              <FileDown className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 leading-none">
                Exportar Relatório PDF
              </h3>
              <p className="text-slate-400 font-medium text-xs mt-1">
                Gere e baixe a planilha de conhecimentos de transporte em formato A4 Paisagem.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:text-slate-350 dark:hover:text-white rounded-xl p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body content with scrolling capabilities */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Period filter */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Período das Viagens
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="w-full rounded-xl border border-slate-250 dark:border-slate-700 text-sm font-bold h-11 pl-10 pr-4 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors"
                >
                  <option value="Este Mês">Este Mês</option>
                  <option value="Últimos 30 dias">Últimos 30 dias</option>
                  <option value="Este Ano">Este Ano</option>
                  <option value="Todo o Período">Todo o Período</option>
                  <option value="Personalizado">Data personalizada</option>
                </select>
              </div>
            </div>

            {/* Custom Dates Inputs */}
            {period === "Personalizado" && (
              <div className="grid grid-cols-2 gap-2 animate-in slide-in-from-top-1 duration-150">
                <div className="space-y-1.5">
                  <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wide">
                    Data Inicial
                  </span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-250 dark:border-slate-700 text-sm font-medium h-11 px-3 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wide">
                    Data Final
                  </span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-250 dark:border-slate-700 text-sm font-medium h-11 px-3 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Tipo de Relatório */}
            <div className="space-y-1.5 col-span-1 md:col-span-2">
              <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Tipo de Relatório
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setGroupByCliente(false)}
                  className={`rounded-xl border h-11 text-sm font-bold transition-all px-4 ${
                    !groupByCliente
                      ? "border-indigo-600 bg-indigo-50/10 text-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/20 dark:text-indigo-400"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                  }`}
                >
                  Padrão (Geral)
                </button>
                <button
                  type="button"
                  onClick={() => setGroupByCliente(true)}
                  className={`rounded-xl border h-11 text-sm font-bold transition-all px-4 ${
                    groupByCliente
                      ? "border-indigo-600 bg-indigo-50/10 text-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/20 dark:text-indigo-400"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                  }`}
                >
                  Agrupar por Cliente
                </button>
              </div>
            </div>

            {/* Cliente selection selector */}
            <div className="space-y-1.5 col-span-1 md:col-span-2">
              <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Filtrar por Cliente
              </label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <select
                  value={selectedCliente}
                  onChange={(e) => setSelectedCliente(e.target.value)}
                  className="w-full rounded-xl border border-slate-250 dark:border-slate-700 text-sm font-bold h-11 pl-10 pr-4 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors"
                >
                  <option value="">Todos os clientes</option>
                  {uniqueClientes.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Motorista selection selector */}
            <div className="space-y-1.5 col-span-1 md:col-span-2">
              <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Filtrar por Motorista
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <select
                  value={selectedMotorista}
                  onChange={(e) => setSelectedMotorista(e.target.value)}
                  className="w-full rounded-xl border border-slate-250 dark:border-slate-700 text-sm font-bold h-11 pl-10 pr-4 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors"
                >
                  <option value="">Todos os motoristas</option>
                  {uniqueMotoristas.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

          </div>

          {/* Info Banner & Instant report statistics */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-150 dark:border-slate-800 flex items-start gap-3">
            <Info className="w-5 h-5 text-indigo-550 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-2 w-full">
              <span className="block text-xs font-black text-slate-700 dark:text-slate-350 uppercase tracking-wide">
                Configuração do Documento
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
                O arquivo será gerado com o layout <span className="text-indigo-600 dark:text-indigo-400 font-black font-mono">A4 Paisagem</span> (29.7cm de largura por 21.0cm de altura), garantindo que todas as tabelas (CT-e, NF, Cliente, Frete, ICMS, Total) caibam sem quebras de coluna.
              </p>
              
              {/* Summary counters */}
              <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                <div className="text-center md:text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Registros</span>
                  <span className="text-sm font-black text-slate-800 dark:text-slate-200">{filteredViagens.length}</span>
                </div>
                <div className="text-center md:text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Frete Total</span>
                  <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">{formatCurrency(totalFrete)}</span>
                </div>
                <div className="text-center md:text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Geral</span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">{formatCurrency(totalGeral)}</span>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Footer controls */}
        <div className="p-5 border-t border-slate-150 dark:border-slate-800 flex justify-end gap-3 bg-slate-50 dark:bg-slate-800/20">
          <button
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 font-bold text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:ring-2 focus:ring-slate-300"
          >
            Cancelar
          </button>
          <button
            onClick={handleGeneratePdf}
            disabled={isGenerating || filteredViagens.length === 0}
            className="rounded-xl px-4 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all inline-flex items-center gap-2 focus:ring-2 focus:ring-indigo-500 shrink-0 shadow-md"
          >
            {isGenerating ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Compilando PDF...
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                Baixar Relatório (PDF)
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
