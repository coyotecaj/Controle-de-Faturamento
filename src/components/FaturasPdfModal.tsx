import React, { useState, useEffect } from "react";
import { X, FileDown, Calendar, User, Briefcase, FileCode2, Info, LayoutGrid } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, formatCNPJ } from "../lib/utils";
import { format } from "date-fns";

interface ViagemFatura {
  id: number;
  cliente_nome: string;
  nota_fiscal: string;
  cte: string;
  total: number;
  vencimento: string;
  status: string;
  data_nf?: string;
  frete?: number;
  coleta?: string;
  destino?: string;
  produto?: string;
  quantidade?: number;
  antecipado?: number;
  banco_antecipacao?: string;
  taxa_banco?: number;
  data_antecipacao?: string;
  cliente_id?: number | string;
  data_emissao_cte?: string;
  data_recebimento?: string;
  data_pagamento?: string;
  pagamento_quinzenal?: number;
}

interface FaturasPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  faturas: ViagemFatura[];
  initialFilters?: {
    periodFilter?: string;
    startDate?: string;
    endDate?: string;
    dateType?: "vencimento" | "emissao";
  };
}

export function FaturasPdfModal({
  isOpen,
  onClose,
  faturas,
  initialFilters,
}: FaturasPdfModalProps) {
  const [period, setPeriod] = useState("Mês Atual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateType, setDateType] = useState<"vencimento" | "emissao">("vencimento");
  const [selectedCliente, setSelectedCliente] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [isGenerating, setIsGenerating] = useState(false);
  const [gruposEconomicos, setGruposEconomicos] = useState<any[]>([]);
  const [dbClientes, setDbClientes] = useState<any[]>([]);
  const [agruparGrupo, setAgruparGrupo] = useState(true);

  // Synchronize modal filters on open
  useEffect(() => {
    if (isOpen) {
      // Fetch grupos-economicos
      fetch("/api/grupos-economicos")
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setGruposEconomicos(data);
          }
        })
        .catch(console.error);

      // Fetch dbClientes
      fetch("/api/clientes")
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setDbClientes(data);
          }
        })
        .catch(console.error);

      if (initialFilters) {
        setPeriod(initialFilters.periodFilter === "Este Mês" ? "Mês Atual" : (initialFilters.periodFilter || "Mês Atual"));
        setStartDate(initialFilters.startDate || "");
        setEndDate(initialFilters.endDate || "");
        setDateType(initialFilters.dateType || "vencimento");
      } else {
        setPeriod("Mês Atual");
        setStartDate("");
        setEndDate("");
        setDateType("vencimento");
      }
      setSelectedCliente("Todos");
      setStatusFilter("Todos");
    }
  }, [isOpen, initialFilters]);

  if (!isOpen) return null;

  const resolverGrupoEconomico = (fatura: ViagemFatura) => {
    if (!agruparGrupo) return null;
    const cli = dbClientes.find(c => 
      c.id === fatura.cliente_id || 
      c.razao_social === fatura.cliente_nome
    );
    if (!cli || !cli.cnpj) return null;
    const grp = gruposEconomicos.find(g => 
      g.ativo && g.cnpjs.some((c: any) => c.cnpj === cli.cnpj)
    );
    return grp || null;
  };

  // Get unique clients for selector
  const uniqueClientes = Array.from(
    new Set((faturas || []).map((f) => f.cliente_nome).filter(Boolean))
  ).sort();

  const isDateInSelectedPeriod = (targetDate: string) => {
    if (!targetDate) return false;
    const compDate = targetDate.includes("T") ? targetDate.split("T")[0] : targetDate;

    if (period === "Mês Atual") {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, "0");
      return compDate.startsWith(`${year}-${month}`);
    }

    if (period === "Data Personalizada") {
      if (startDate && compDate < startDate) return false;
      if (endDate && compDate > endDate) return false;
      return true;
    }

    return true; // "Todos"
  };

  // Filter faturas based on modal selections
  const filteredFaturas = (faturas || []).filter((fatura) => {
    // Client selection
    if (selectedCliente !== "Todos" && fatura.cliente_nome !== selectedCliente) {
      return false;
    }

    // Status filter
    if (statusFilter !== "Todos") {
      if (statusFilter === "Pago" && fatura.status !== "PAGO") return false;
      if (statusFilter === "Pendente" && (fatura.status === "PAGO" || fatura.status === "RETIDO")) return false;
      if (statusFilter === "Retido" && fatura.status !== "RETIDO") return false;
    }

    // Date range filter
    const targetDate = dateType === "vencimento" ? fatura.vencimento : (fatura.data_emissao_cte || fatura.data_nf || "");
    return isDateInSelectedPeriod(targetDate);
  }).sort((a, b) => {
    const dateA = dateType === "vencimento" ? a.vencimento : (a.data_emissao_cte || a.data_nf || "");
    const dateB = dateType === "vencimento" ? b.vencimento : (b.data_emissao_cte || b.data_nf || "");
    if (!dateA) return 1;
    if (!dateB) return -1;
    return dateA.localeCompare(dateB);
  });

  const totalFaturas = filteredFaturas.reduce((sum, f) => sum + (f.total || 0), 0);
  const countFaturas = filteredFaturas.length;

  // Format date helper for PDF
  const formatDateForPdf = (dateStr?: string) => {
    if (!dateStr) return "-";
    try {
      const cleanStr = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
      const parts = cleanStr.split("-");
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return dateStr;
    } catch (e) {
      return "-";
    }
  };

  const handleGeneratePdf = () => {
    setIsGenerating(true);
    try {
      // Create A4 landscape PDF document
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      const nowFormatted = new Date().toLocaleString("pt-BR");
      let periodLabel = period;
      if (period === "Mês Atual") {
        const meses = [
          "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
          "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
        ];
        periodLabel = meses[new Date().getMonth()];
      } else if (period === "Data Personalizada") {
        const startF = startDate ? startDate.split("-").reverse().join("/") : "Início";
        const endF = endDate ? endDate.split("-").reverse().join("/") : "Fim";
        periodLabel = `Período (${startF} a ${endF})`;
      }

      // Group filtered faturas by Client or Economic Group
      const clientGroups: Record<string, ViagemFatura[]> = {};
      const clientGroupCNPJs: Record<string, string> = {};

      filteredFaturas.forEach((f) => {
        const grp = resolverGrupoEconomico(f);
        const key = grp ? grp.nome : (f.cliente_nome || "Cliente Não Informado");
        if (!clientGroups[key]) {
          clientGroups[key] = [];
        }
        clientGroups[key].push(f);

        if (grp) {
          clientGroupCNPJs[key] = "Múltiplos CNPJs";
        } else {
          const cli = dbClientes.find(c => c.id === f.cliente_id || c.razao_social === f.cliente_nome);
          clientGroupCNPJs[key] = cli ? cli.cnpj : "";
        }
      });

      const sortedClientNames = Object.keys(clientGroups).sort();

      // HEADER BANNER - elegant styling (A4 width is 297mm)
      doc.setFillColor(79, 70, 229); // Indigo 600
      doc.rect(14, 10, 269, 3, "F");

      // Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text("RELATÓRIO DE FATURAS A RECEBER", 14, 20);

      // Metadata
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(`Gerado em: ${nowFormatted} | Exportação A4 Paisagem`, 14, 25);

      // Filter summary card
      doc.setFillColor(248, 250, 252); // slate-50
      doc.roundedRect(14, 29, 269, 18, 2, 2, "F");
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.roundedRect(14, 29, 269, 18, 2, 2, "D");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105); // slate-600
      doc.text("FILTROS APLICADOS:", 18, 34);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85); // slate-700
      const dateTypeLabel = dateType === "vencimento" ? "Data de Vencimento" : "Data de Emissão";
      doc.text(
        `• Período: ${periodLabel}   • Filtrado por: ${dateTypeLabel}   • Faturas: ${countFaturas}   • Total Geral: ${formatCurrency(totalFaturas)}`,
        18,
        40
      );

      // Calculate next 8 days starting from the report date (today)
      const next8Days = [];
      const tempDate = new Date();
      for (let i = 0; i < 8; i++) {
        const d = new Date(tempDate.getFullYear(), tempDate.getMonth(), tempDate.getDate() + i);
        next8Days.push(d);
      }

      const diasSemana = [
        "Domingo",
        "Segunda-feira",
        "Terça-feira",
        "Quarta-feira",
        "Quinta-feira",
        "Sexta-feira",
        "Sábado"
      ];

      const projectionTableBody = next8Days.map((dateObj) => {
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, "0");
        const day = String(dateObj.getDate()).padStart(2, "0");
        const dateStrYMD = `${year}-${month}-${day}`;

        // Filter faturas for this day
        const faturasOnDay = (faturas || []).filter((f) => {
          if (selectedCliente !== "Todos" && f.cliente_nome !== selectedCliente) {
            return false;
          }
          const fDate = f.vencimento ? (f.vencimento.includes("T") ? f.vencimento.split("T")[0] : f.vencimento) : "";
          return fDate === dateStrYMD;
        });

        // Sum up total to be received (pending/retido, i.e., status !== "PAGO")
        const pendingTotal = faturasOnDay
          .filter((f) => f.status !== "PAGO")
          .reduce((sum, f) => sum + (f.total || 0), 0);

        const countPending = faturasOnDay.filter((f) => f.status !== "PAGO").length;

        const dateFormatted = `${day}/${month}/${year}`;
        const weekdayLabel = diasSemana[dateObj.getDay()];

        return [
          dateFormatted,
          weekdayLabel,
          String(countPending),
          formatCurrency(pendingTotal)
        ];
      });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("CRONOGRAMA DE RECEBIMENTOS (PRÓXIMOS 8 DIAS)", 14, 53);

      autoTable(doc, {
        startY: 56,
        head: [[
          { content: "Data de Vencimento", styles: { halign: "left" } },
          { content: "Dia da Semana", styles: { halign: "left" } },
          { content: "Faturas a Receber", styles: { halign: "center" } },
          { content: "Valor a Receber", styles: { halign: "right" } }
        ]],
        body: projectionTableBody,
        theme: "striped",
        headStyles: {
          fillColor: [79, 70, 229], // Indigo 600
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 9,
          cellPadding: 3,
        },
        bodyStyles: {
          fontSize: 8.5,
          cellPadding: 2.5,
          textColor: [51, 65, 85],
        },
        columnStyles: {
          0: { cellWidth: 40, fontStyle: "bold" },
          1: { cellWidth: "auto" },
          2: { cellWidth: 40, halign: "center" },
          3: { cellWidth: 45, halign: "right", fontStyle: "bold" },
        },
        margin: { left: 14, right: 14 },
      });

      const finalY = (doc as any).lastAutoTable ? (doc as any).lastAutoTable.finalY : 120;

      // 1. Calculate Daily Billing Evolution (Evolução Diária do Faturamento)
      const dailyMap: Record<string, { count: number; total: number }> = {};
      filteredFaturas.forEach((f) => {
        const fDate = dateType === "vencimento" 
          ? (f.vencimento ? f.vencimento.split("T")[0] : "") 
          : (f.data_emissao_cte || f.data_nf || f.vencimento || "").split("T")[0].split(" ")[0];
        
        if (fDate) {
          if (!dailyMap[fDate]) {
            dailyMap[fDate] = { count: 0, total: 0 };
          }
          dailyMap[fDate].count += 1;
          dailyMap[fDate].total += (f.total || 0);
        }
      });

      const sortedDates = Object.keys(dailyMap).sort();

      // Calculate Average Day-over-Day Evolution and Maximum Daily jump
      let totalDOD = 0;
      let countDOD = 0;
      let maxDOD = -Infinity;
      let maxDODDate = "";
      
      for (let i = 1; i < sortedDates.length; i++) {
        const prevTotal = dailyMap[sortedDates[i - 1]].total;
        const currTotal = dailyMap[sortedDates[i]].total;
        if (prevTotal > 0) {
          const change = ((currTotal - prevTotal) / prevTotal) * 100;
          totalDOD += change;
          countDOD++;
          if (change > maxDOD) {
            maxDOD = change;
            maxDODDate = sortedDates[i].split("-").reverse().join("/");
          }
        }
      }
      
      const avgDOD = countDOD > 0 ? (totalDOD / countDOD) : 0;
      const avgDODText = avgDOD > 0 
        ? `+${avgDOD.toFixed(1).replace('.', ',')}%` 
        : `${avgDOD.toFixed(1).replace('.', ',')}%`;
        
      const maxDODText = maxDOD !== -Infinity
        ? `+${maxDOD.toFixed(1).replace('.', ',')}% (${maxDODDate})`
        : "0,0%";

      const dailyTableBody = sortedDates.length > 0 
        ? sortedDates.map((dateStr, idx) => {
            const item = dailyMap[dateStr];
            const formattedDate = dateStr.split("-").reverse().join("/");
            
            let variationText = "-";
            if (idx > 0) {
              const prevTotal = dailyMap[sortedDates[idx - 1]].total;
              if (prevTotal > 0) {
                const change = ((item.total - prevTotal) / prevTotal) * 100;
                variationText = change > 0 
                  ? `+${change.toFixed(1).replace('.', ',')}%` 
                  : `${change.toFixed(1).replace('.', ',')}%`;
              } else if (item.total > 0) {
                variationText = "+100,0%";
              } else {
                variationText = "0,0%";
              }
            }
            
            return [
              formattedDate,
              String(item.count),
              formatCurrency(item.total),
              variationText
            ];
          })
        : [["-", "0", formatCurrency(0), "-"]];

      // Force page break to Page 2 for "EVOLUÇÃO DIÁRIA DO FATURAMENTO" so it has dedicated space and looks incredibly polished
      doc.addPage("a4", "landscape");

      // HEADER BANNER for Page 2
      doc.setFillColor(79, 70, 229); // Indigo 600
      doc.rect(14, 10, 269, 3, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text("EVOLUÇÃO DIÁRIA DO FATURAMENTO", 14, 20);

      // Metadata/Subtitle for Page 2
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(`Período: ${periodLabel} | Evolução de Faturamento Diário e Gráfico`, 14, 25);

      // Pointer badge/callout on Page 2 with beautiful KPIs (Y=28, height=11)
      doc.setFillColor(239, 246, 255); // blue-50
      doc.roundedRect(14, 28, 269, 11, 1.5, 1.5, "F");
      doc.setDrawColor(191, 219, 254); // blue-200
      doc.roundedRect(14, 28, 269, 11, 1.5, 1.5, "D");
      
      // Column 1: Pointer guide
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(29, 78, 216); // blue-700
      doc.text("📈 GRÁFICO EM CURVA", 18, 32);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(51, 65, 85); // slate-700
      doc.text("Veja ao lado a curva de evolução diária e as porcentagens.", 18, 36.5);
      
      // Vertical separator 1 (X=115)
      doc.setDrawColor(191, 219, 254); // blue-200
      doc.setLineWidth(0.3);
      doc.line(115, 29, 115, 38);
      
      // Column 2: Average Evolution KPI
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(29, 78, 216); // blue-700
      doc.text("CRESCIMENTO MÉDIO DIÁRIO (DoD)", 119, 32);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      if (avgDOD > 0) {
        doc.setTextColor(22, 163, 74); // green-600
      } else if (avgDOD < 0) {
        doc.setTextColor(220, 38, 38); // red-600
      } else {
        doc.setTextColor(100, 116, 139); // slate-500
      }
      doc.text(`${avgDODText} de variação média`, 119, 36.5);
      
      // Vertical separator 2 (X=195)
      doc.setDrawColor(191, 219, 254); // blue-200
      doc.line(195, 29, 195, 38);
      
      // Column 3: Max Spike KPI
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(29, 78, 216); // blue-700
      doc.text("MAIOR ALTA DIÁRIA REGISTRADA", 199, 32);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(22, 163, 74); // green-600
      doc.text(maxDODText, 199, 36.5);

      // Daily billing list table (spans margin to margin: left 14, right 14)
      autoTable(doc, {
        startY: 42,
        head: [[
          { content: "Data", styles: { halign: "left" } },
          { content: "Qtd Faturas", styles: { halign: "center" } },
          { content: "Total Faturado", styles: { halign: "right" } },
          { content: "Evolução (%)", styles: { halign: "right" } }
        ]],
        body: dailyTableBody,
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42], // Slate 900
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8.5,
          cellPadding: 2.5,
        },
        bodyStyles: {
          fontSize: 8,
          cellPadding: 2,
          textColor: [51, 65, 85],
        },
        columnStyles: {
          0: { cellWidth: 60, fontStyle: "bold", halign: "left" },
          1: { cellWidth: 50, halign: "center" },
          2: { cellWidth: "auto", halign: "right", fontStyle: "bold" },
          3: { cellWidth: 60, halign: "right" },
        },
        margin: { left: 14, right: 14 }, // Width: 269 (starts at X=14, ends at X=283)
      });

      // Position Curve Chart below the table (or on a new page if it doesn't fit)
      let chartY = (doc as any).lastAutoTable.finalY + 8;
      const chartH = 90;
      const pageHeight = 210;

      if (chartY + chartH + 15 > pageHeight) {
        doc.addPage("a4", "landscape");
        
        // Draw header/banner on the new page if it broke
        doc.setFillColor(79, 70, 229); // Indigo 600
        doc.rect(14, 10, 269, 3, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text("CURVA DE EVOLUÇÃO DIÁRIA DO FATURAMENTO", 14, 20);
        
        chartY = 25;
      }

      const chartX = 14;
      const chartW = 269;

      // Draw background
      doc.setFillColor(248, 250, 252); // slate-50
      doc.roundedRect(chartX, chartY, chartW, chartH, 2, 2, "F");
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.roundedRect(chartX, chartY, chartW, chartH, 2, 2, "D");

      // Chart Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85); // slate-700
      doc.text("CURVA DE EVOLUÇÃO DIÁRIA DO FATURAMENTO", chartX + 8, chartY + 8);

      const maxDailyTotal = sortedDates.length > 0 
        ? Math.max(...sortedDates.map(d => dailyMap[d].total), 1)
        : 1;

      const plotX = chartX + 18;
      const plotY = chartY + 14;
      const plotW = chartW - 26;
      const plotH = chartH - 24;

      // Draw horizontal grid lines inside the chart
      doc.setDrawColor(241, 245, 249); // slate-100
      doc.setLineWidth(0.3);
      const gridSteps = 4;
      for (let i = 1; i < gridSteps; i++) {
        const gy = plotY + (plotH / gridSteps) * i;
        doc.line(chartX + 2, gy, chartX + chartW - 2, gy);
      }

      // Y-axis labels
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(formatCurrency(maxDailyTotal), chartX + 16, plotY + 1, { align: "right" });
      doc.text(formatCurrency(maxDailyTotal * 3 / 4), chartX + 16, plotY + (plotH / 4) + 1, { align: "right" });
      doc.text(formatCurrency(maxDailyTotal / 2), chartX + 16, plotY + (plotH / 2) + 1, { align: "right" });
      doc.text(formatCurrency(maxDailyTotal / 4), chartX + 16, plotY + (plotH * 3 / 4) + 1, { align: "right" });
      doc.text("R$ 0", chartX + 16, plotY + plotH + 1, { align: "right" });

      // Draw the curve/line chart
      const numPoints = sortedDates.length;
      if (numPoints > 0) {
        const stepX = numPoints > 1 ? plotW / (numPoints - 1) : plotW;

        const points = sortedDates.map((dateStr, idx) => {
          const dayTotal = dailyMap[dateStr].total;
          const pointHeight = (dayTotal / maxDailyTotal) * plotH;
          const px = numPoints > 1 ? plotX + idx * stepX : plotX + (plotW / 2);
          const py = (plotY + plotH) - pointHeight;
          return { x: px, y: py, dateStr, total: dayTotal, idx };
        });

        // 1. Draw connecting line segments (Evolução)
        doc.setDrawColor(79, 70, 229); // Indigo 600
        doc.setLineWidth(1.2);
        for (let i = 0; i < points.length - 1; i++) {
          const p1 = points[i];
          const p2 = points[i + 1];
          doc.line(p1.x, p1.y, p2.x, p2.y);
        }

        // 2. Draw nodes (marker dots) and labels (values & percentages)
        const drawTextWithBacking = (
          text: string,
          x: number,
          y: number,
          fontSize: number,
          isBold: boolean,
          color: [number, number, number],
          align: "center" | "left" | "right"
        ) => {
          const textLength = text.length;
          const estimatedWidth = textLength * (fontSize * 0.45) * 0.3527;
          const textHeight = fontSize * 0.3527;
          
          const rectW = estimatedWidth + 1.2;
          const rectH = textHeight + 0.8;
          
          let rectX = x;
          if (align === "center") {
            rectX = x - rectW / 2;
          } else if (align === "right") {
            rectX = x - rectW;
          }
          const rectY = y - textHeight + 0.2;
          
          doc.setFillColor(255, 255, 255);
          doc.roundedRect(rectX, rectY, rectW, rectH, 0.3, 0.3, "F");
          
          doc.setFont("helvetica", isBold ? "bold" : "normal");
          doc.setFontSize(fontSize);
          doc.setTextColor(color[0], color[1], color[2]);
          doc.text(text, x, y, { align });
        };

        points.forEach((p, idx) => {
          // Inner/Outer circle for node
          doc.setFillColor(79, 70, 229); // Indigo 600
          doc.circle(p.x, p.y, 1.2, "F");
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(79, 70, 229);
          doc.setLineWidth(0.4);
          doc.circle(p.x, p.y, 0.6, "FD");

          // Determine label density depending on chart points count
          let shouldShowLabel = true;
          if (numPoints > 7) {
            if (numPoints <= 14) {
              shouldShowLabel = true;
            } else if (numPoints <= 21) {
              shouldShowLabel = idx % 2 === 0 || idx === numPoints - 1;
            } else {
              shouldShowLabel = idx % 3 === 0 || idx === numPoints - 1;
            }
          }

          if (shouldShowLabel) {
            // Determine if this point is a local Valley (lower value, higher y coordinate)
            const prevPoint = idx > 0 ? points[idx - 1] : null;
            const nextPoint = idx < points.length - 1 ? points[idx + 1] : null;

            let isValley = false;
            if (prevPoint && nextPoint) {
              if (p.y > prevPoint.y && p.y > nextPoint.y) {
                isValley = true;
              }
            } else if (!prevPoint && nextPoint) {
              if (p.y > nextPoint.y) {
                isValley = true;
              }
            } else if (prevPoint && !nextPoint) {
              if (p.y > prevPoint.y) {
                isValley = true;
              }
            }

            // Values text: R$ XXk or R$ XX
            const valText = p.total >= 1000 
              ? `R$ ${(p.total / 1000).toFixed(1).replace(".", ",")}k`
              : `R$ ${p.total.toFixed(0)}`;

            // Percentage variation
            let pctText = "";
            let isPositive = true;
            if (idx > 0) {
              const prevTotal = dailyMap[sortedDates[idx - 1]].total;
              if (prevTotal > 0) {
                const change = ((p.total - prevTotal) / prevTotal) * 100;
                isPositive = change >= 0;
                pctText = change >= 0 
                  ? `+${change.toFixed(1).replace('.', ',')}%` 
                  : `${change.toFixed(1).replace('.', ',')}%`;
              } else if (p.total > 0) {
                pctText = "+100%";
              } else {
                pctText = "0%";
                isPositive = false;
              }
            }

            // Position values based on Valley vs Peak/Slope
            let valY = 0;
            let pctY = 0;

            if (isValley) {
              valY = p.y + 4.2;
              pctY = p.y + 7.8;
            } else {
              valY = p.y - 3.2;
              pctY = p.y - 6.8;
            }

            // Draw Value
            drawTextWithBacking(valText, p.x, valY, 5.5, true, [51, 65, 85], "center");

            // Draw Percentage variation (if not first point)
            if (idx > 0 && pctText) {
              const pctColor: [number, number, number] = isPositive ? [22, 163, 74] : [220, 38, 38];
              drawTextWithBacking(pctText, p.x, pctY, 5.2, true, pctColor, "center");
            }
          }

          // X-Axis date label
          const shouldDrawAxisLabel = numPoints <= 15 || (numPoints <= 25 && idx % 2 === 0) || (numPoints <= 31 && idx % 3 === 0) || (idx % 5 === 0);
          if (shouldDrawAxisLabel) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(5.5);
            doc.setTextColor(100, 116, 139);
            const dayLabel = p.dateStr.substring(8, 10);
            const monthLabel = p.dateStr.substring(5, 7);
            doc.text(`${dayLabel}/${monthLabel}`, p.x, plotY + plotH + 4, { align: "center" });
          }
        });

        // Draw X-axis baseline
        doc.setDrawColor(148, 163, 184); // slate-400
        doc.setLineWidth(0.4);
        doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);
      } else {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(148, 163, 184);
        doc.text("Nenhum faturamento registrado no período", chartX + (chartW / 2), chartY + (chartH / 2), { align: "center" });
      }

      // Restore active page to the last page of the document so subsequent operations work correctly
      const totalPages = doc.getNumberOfPages();
      doc.setPage(totalPages);

      // 2. PAGE BREAK & Move Consolidated Table to Page 2
      doc.addPage("a4", "landscape");

      // HEADER BANNER for Page 2
      doc.setFillColor(79, 70, 229); // Indigo 600
      doc.rect(14, 10, 269, 3, "F");

      // Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text("CONSOLIDADO POR CLIENTE", 14, 20);

      // Metadata
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(`Período: ${periodLabel} | Resumo de Faturamento Consolidado`, 14, 25);

      const overviewTableBody = sortedClientNames.map((clientName) => {
        const group = clientGroups[clientName];
        const groupTotal = group.reduce((sum, f) => sum + (f.total || 0), 0);
        return [
          clientName,
          String(group.length),
          formatCurrency(groupTotal)
        ];
      });

      autoTable(doc, {
        startY: 29,
        head: [[
          { content: "Cliente", styles: { halign: "left" } },
          { content: "Quantidade de Faturas", styles: { halign: "center" } },
          { content: "Valor Total Faturado", styles: { halign: "right" } }
        ]],
        body: overviewTableBody,
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 9,
          cellPadding: 3,
        },
        bodyStyles: {
          fontSize: 8.5,
          cellPadding: 2.5,
          textColor: [51, 65, 85],
        },
        columnStyles: {
          0: { cellWidth: "auto", fontStyle: "bold" },
          1: { cellWidth: 45, halign: "center" },
          2: { cellWidth: 45, halign: "right", fontStyle: "bold" },
        },
        margin: { left: 14, right: 14 },
      });

      // Now, generate detailed invoice blocks sequentially, fitting multiple clients per page
      doc.addPage("a4", "landscape");
      let currentY = 15;

      sortedClientNames.forEach((clientName) => {
        const group = clientGroups[clientName];
        const groupTotal = group.reduce((sum, f) => sum + (f.total || 0), 0);

        // Estimate vertical space required for this client block:
        // Client title: ~11mm
        // Subtitle: ~5mm
        // Stats card: ~10mm
        // Table: ~7mm (header) + (~6mm per row)
        // Safety margin: ~10mm
        const estimatedTableHeight = 7 + (group.length * 6);
        const heightNeeded = 26 + estimatedTableHeight + 10;

        // Leave a 15mm bottom margin on A4 landscape (total height is 210mm, so max Y is 195mm)
        if (currentY !== 15 && currentY + heightNeeded > 195) {
          doc.addPage("a4", "landscape");
          currentY = 15;
        }

        // Top border bar - draw only at the top of a new page
        if (currentY === 15) {
          doc.setFillColor(79, 70, 229);
          doc.rect(14, 10, 269, 3, "F");
          currentY = 18; // Offset below top bar
        }

        // Client Title
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        const displayCnpj = clientGroupCNPJs[clientName] ? ` | CNPJ: ${formatCNPJ(clientGroupCNPJs[clientName])}` : "";
        doc.text(`CLIENTE: ${clientName.toUpperCase()}${displayCnpj}`, 14, currentY + 6);

        // Subtitle
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`Relatório Detalhado de Faturas a Receber | Período: ${periodLabel}`, 14, currentY + 11);

        // Stats summary header
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(14, currentY + 14, 269, 10, 1.5, 1.5, "F");
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(14, currentY + 14, 269, 10, 1.5, 1.5, "D");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`Total de Faturas deste Cliente: ${group.length}        |        Valor Total Acumulado: ${formatCurrency(groupTotal)}`, 18, currentY + 20.5);

        // Client's detailed table data
        const clientTableBody = group.map((f) => {
          let prevPagamento = "-";
          if (f.pagamento_quinzenal === 1) {
            prevPagamento = "Quinzenal";
          } else if (f.data_recebimento) {
            prevPagamento = formatDateForPdf(f.data_recebimento);
          }

          // CT-e display (if empty or 0, fallback to NF)
          const cteValue = f.cte && f.cte !== "0" ? String(f.cte) : (f.nota_fiscal ? `NF: ${f.nota_fiscal}` : "-");

          // Emission date (from data_emissao_cte or data_nf)
          const emissionDate = f.data_emissao_cte || f.data_nf || "";

          return [
            cteValue,
            formatDateForPdf(emissionDate),
            formatDateForPdf(f.vencimento),
            formatCurrency(f.total),
            prevPagamento,
            f.status === "PAGO" ? "Pago" : f.status === "RETIDO" ? "Retido" : "Pendente",
          ];
        });

        autoTable(doc, {
          startY: currentY + 27,
          head: [[
            { content: "Conhecimento (CT-e / NF)", styles: { halign: "left" } },
            { content: "Emissão", styles: { halign: "center" } },
            { content: "Vencimento", styles: { halign: "center" } },
            { content: "Valor Total", styles: { halign: "right" } },
            { content: "Previsão de Pagamento", styles: { halign: "center" } },
            { content: "Status", styles: { halign: "center" } }
          ]],
          body: clientTableBody,
          theme: "striped",
          headStyles: {
            fillColor: [15, 23, 42],
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 8,
            cellPadding: 2,
          },
          bodyStyles: {
            fontSize: 7.5,
            cellPadding: 2,
            textColor: [51, 65, 85],
          },
          columnStyles: {
            0: { cellWidth: "auto", fontStyle: "bold" },
            1: { cellWidth: 25, halign: "center" },
            2: { cellWidth: 25, halign: "center" },
            3: { cellWidth: 32, halign: "right", fontStyle: "bold" },
            4: { cellWidth: 38, halign: "center" },
            5: { cellWidth: 22, halign: "center" },
          },
          margin: { left: 14, right: 14 },
        });

        // Determine where this table finished and add spacing
        const finalTableY = (doc as any).lastAutoTable ? (doc as any).lastAutoTable.finalY : currentY + 40;
        currentY = finalTableY + 12; // 12mm spacing before the next client block
      });

      // Save document
      const fileName = `Faturas_Receber_${periodLabel.replace(/\s+/g, "_")}.pdf`;
      doc.save(fileName);
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      alert("Erro ao gerar o relatório PDF. Verifique os dados das faturas.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-850/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center">
              <FileDown className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Relatório de Faturas em PDF
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Configure os filtros para gerar o relatório impresso
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content / Filters Form */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-white dark:bg-slate-900">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Period selector */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Período do Relatório
              </label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold h-11 px-3 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 transition-all cursor-pointer"
              >
                <option value="Mês Atual">Mês Atual</option>
                <option value="Data Personalizada">Data Personalizada</option>
                <option value="Todos">Todo o Período</option>
              </select>
            </div>

            {/* Date Type */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Filtrar por Campo de Data
              </label>
              <select
                value={dateType}
                onChange={(e) => setDateType(e.target.value as "vencimento" | "emissao")}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold h-11 px-3 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 transition-all cursor-pointer"
              >
                <option value="vencimento">Data de Vencimento</option>
                <option value="emissao">Data de Emissão (CT-e / NF)</option>
              </select>
            </div>
          </div>

          {/* Custom Date Range */}
          {period === "Data Personalizada" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800 animate-in slide-in-from-top-1 duration-150">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                  Data Inicial
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">
                  Data Final
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium h-10 px-3 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Client selector */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Filtrar por Cliente
              </label>
              <select
                value={selectedCliente}
                onChange={(e) => setSelectedCliente(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold h-11 px-3 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 transition-all cursor-pointer"
              >
                <option value="Todos">Todos os Clientes</option>
                {uniqueClientes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Situação das Faturas
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold h-11 px-3 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 transition-all cursor-pointer"
              >
                <option value="Todos">Todas as Situações</option>
                <option value="Pendente">Apenas Pendentes</option>
                <option value="Pago">Apenas Pagas</option>
                <option value="Retido">Apenas Retidas</option>
              </select>
            </div>
          </div>

          {/* Grouping Toggle */}
          <div className="flex items-center space-x-2 p-1 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-150 dark:border-slate-800">
            <input
              type="checkbox"
              id="agruparGrupo"
              checked={agruparGrupo}
              onChange={(e) => setAgruparGrupo(e.target.checked)}
              className="h-4.5 w-4.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <label htmlFor="agruparGrupo" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              Agrupar por Grupo Econômico (unificar sob a marca do grupo)
            </label>
          </div>

          {/* Quick Preview Info Card */}
          <div className="bg-indigo-50/50 dark:bg-indigo-950/10 border border-indigo-100/40 dark:border-indigo-900/30 rounded-2xl p-4 flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center shrink-0">
              <LayoutGrid className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-indigo-900 dark:text-indigo-400 uppercase tracking-wider">
                Resumo da seleção
              </div>
              <div className="text-sm font-extrabold text-slate-700 dark:text-slate-300 mt-0.5">
                {countFaturas} {countFaturas === 1 ? "fatura localizada" : "faturas localizadas"} somando <span className="text-indigo-600 dark:text-indigo-400">{formatCurrency(totalFaturas)}</span>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50 dark:bg-slate-850/50">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={handleGeneratePdf}
            disabled={isGenerating || countFaturas === 0}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 focus:outline-none disabled:opacity-50 transition-colors cursor-pointer"
          >
            <FileDown className="-ml-1 mr-2 h-4 w-4" />
            {isGenerating ? "Gerando PDF..." : "Exportar PDF"}
          </button>
        </div>

      </div>
    </div>
  );
}
