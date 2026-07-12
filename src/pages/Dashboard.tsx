import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Truck,
  DollarSign,
  FileText,
  AlertCircle,
  TrendingUp,
  CheckCircle,
  MapPin,
  X,
  User,
  Package,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  ComposedChart,
  LineChart,
  Line,
  Legend,
} from "recharts";

interface DashboardData {
  totalViagens: number;
  totalViagensBruto?: number;
  freteTotal: number;
  faturasPendentesTotal: number;
  faturasPendentesBruto?: number;
  faturamentoTotal: number;
  faturamentoTotalBruto?: number;
  totalRecebido: number;
  totalRecebidoBruto?: number;
  totalVencido: number;
  totalVencidoBruto?: number;
  totalRetido?: number;
  totalRetidoBruto?: number;
  totalAntecipado?: number;
  totalAntecipadoBruto?: number;
  totalComplementar?: number;
  totalComplementarBruto?: number;
  previsaoRecebimentos?: { date: string; value: number; status: string }[];
  producaoMensal: { name: string; recebido: number; previsto: number }[];
  producaoSemanal: { name: string; recebido: number; previsto: number }[];
  producaoMotoristas?: { motorista_nome: string; viagens: number; total: number }[];
  faturamentoPorFilial?: { name: string; value: number }[];
  faturamentoPorProduto?: { name: string; total: number; volume: number }[];
  faturamentoPorData?: { date: string; total: number; fretes: number }[];
  topRotas?: { rota: string; fretes: number; total: number }[];
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [producaoView, setProducaoView] = useState<"Mensal" | "Semanal">(
    "Mensal",
  );

  const [selectedRoute, setSelectedRoute] = useState<{ coleta: string; destino: string } | null>(null);
  const [routeSummary, setRouteSummary] = useState<any | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const handleOpenRouteSummary = async (coleta: string, destino: string) => {
    setSelectedRoute({ coleta, destino });
    setLoadingSummary(true);
    setSummaryError(null);
    setRouteSummary(null);
    try {
      const params = new URLSearchParams({ coleta, destino });
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);
      const res = await fetch(`/api/rotas/resumo?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Erro ao carregar o resumo da rota.");
      }
      const data = await res.json();
      setRouteSummary(data);
    } catch (err: any) {
      setSummaryError(err.message || "Não foi possível carregar os dados.");
    } finally {
      setLoadingSummary(false);
    }
  };

  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const initialStartDate = `${y}-${m}-01`;
  const lastDayObj = new Date(y, today.getMonth() + 1, 0);
  const initialEndDate = `${y}-${m}-${String(lastDayObj.getDate()).padStart(2, "0")}`;

  const [preset, setPreset] = useState("mes-atual");
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [selectedFilial, setSelectedFilial] = useState<string | null>(null);

  const [selectedMotoristaForDetails, setSelectedMotoristaForDetails] = useState<string | null>(null);
  const [motoristaViagens, setMotoristaViagens] = useState<any[]>([]);
  const [loadingMotoristaViagens, setLoadingMotoristaViagens] = useState(false);

  const [prodSortConfig, setProdSortConfig] = useState<{
    key: "motorista_nome" | "viagens" | "total";
    direction: "asc" | "desc";
  }>({ key: "total", direction: "desc" });

  const handleProdSort = (key: "motorista_nome" | "viagens" | "total") => {
    setProdSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "desc" ? "asc" : "desc",
    }));
  };

  useEffect(() => {
    if (!selectedMotoristaForDetails) {
      setMotoristaViagens([]);
      return;
    }

    setLoadingMotoristaViagens(true);
    const params = new URLSearchParams();
    params.append("motorista_nome", selectedMotoristaForDetails);
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);
    if (selectedFilial) params.append("filial", selectedFilial);

    fetch(`/api/dashboard/motorista-viagens?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Erro ao obter viagens");
        return res.json();
      })
      .then((data) => {
        setMotoristaViagens(data);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoadingMotoristaViagens(false);
      });
  }, [selectedMotoristaForDetails, startDate, endDate, selectedFilial]);

  useEffect(() => {
    let url = "/api/dashboard";
    const params = new URLSearchParams();
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);
    if (selectedFilial) params.append("filial", selectedFilial);
    const query = params.toString();
    if (query) url += `?${query}`;

    fetch(url)
      .then((res) => res.json())
      .then((d) => setData(d))
      .catch(console.error);
  }, [startDate, endDate, selectedFilial]);

  const handlePresetChange = (value: string) => {
    setPreset(value);
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");

    if (value === "mes-atual") {
      setStartDate(`${y}-${m}-01`);
      const lastDayObj = new Date(y, today.getMonth() + 1, 0);
      setEndDate(`${y}-${m}-${String(lastDayObj.getDate()).padStart(2, "0")}`);
    } else if (value === "ultimos-30") {
      const past30 = new Date();
      past30.setDate(today.getDate() - 30);
      const py = past30.getFullYear();
      const pm = String(past30.getMonth() + 1).padStart(2, "0");
      const pd = String(past30.getDate()).padStart(2, "0");
      setStartDate(`${py}-${pm}-${pd}`);
      setEndDate(`${y}-${m}-${d}`);
    } else if (value === "ano-atual") {
      setStartDate(`${y}-01-01`);
      setEndDate(`${y}-12-31`);
    } else if (value === "tudo") {
      setStartDate("");
      setEndDate("");
    }
  };

  const currentChartData =
    producaoView === "Mensal"
      ? data?.producaoMensal || []
      : data?.producaoSemanal || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Dashboard
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
            Real-time overview of transportation metrics
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Período:</span>
            <select
              value={preset}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="mes-atual">Este Mês</option>
              <option value="ultimos-30">Últimos 30 dias</option>
              <option value="ano-atual">Este Ano</option>
              <option value="tudo">Todo o Período</option>
              <option value="custom">Personalizado</option>
            </select>
          </div>

          {(preset === "custom" || preset === "mes-atual" || preset === "ultimos-30" || preset === "ano-atual") && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                disabled={preset !== "custom"}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-xs text-slate-400 font-bold">até</span>
              <input
                type="date"
                value={endDate}
                disabled={preset !== "custom"}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {selectedFilial && (
            <button
              onClick={() => setSelectedFilial(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-all cursor-pointer shadow-sm group"
              title="Clique para limpar o filtro de filial"
            >
              <span>Filial: <strong className="underline decoration-indigo-400 decoration-2">{selectedFilial}</strong></span>
              <span className="text-indigo-400 dark:text-indigo-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 font-extrabold ml-0.5">×</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1480px]:grid-cols-6 min-[1800px]:grid-cols-8">
        <DashboardCard
          title="Total de CT-e"
          value={data?.totalViagens || 0}
          icon={Truck}
          trend="+12%"
          color="indigo"
        />
        <DashboardCard
          title="Faturamento Total"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.faturamentoTotal || 0)}
          icon={DollarSign}
          trend="+8%"
          color="indigo"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.faturamentoTotalBruto || 0)}
        />
        <DashboardCard
          title="Faturas Pendentes"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.faturasPendentesTotal || 0)}
          icon={AlertCircle}
          color="orange"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.faturasPendentesBruto || 0)}
        />
        <DashboardCard
          title="Faturas Vencidas"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalVencido || 0)}
          icon={AlertCircle}
          color="red"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalVencidoBruto || 0)}
        />
        <DashboardCard
          title="Total Recebido"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalRecebido || 0)}
          icon={CheckCircle}
          color="emerald"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalRecebidoBruto || 0)}
        />
        <DashboardCard
          title="Valores Complementar"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalComplementar || 0)}
          icon={TrendingUp}
          color="emerald"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalComplementarBruto || 0)}
        />
        <DashboardCard
          title="Total Retido"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalRetido || 0)}
          icon={AlertCircle}
          color="red"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalRetidoBruto || 0)}
        />
        <DashboardCard
          title="Valor Antecipado"
          value={new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalAntecipado || 0)}
          icon={TrendingUp}
          color="indigo"
          subValue={"Bruto (sem ICMS): " + new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(data?.totalAntecipadoBruto || 0)}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 flex flex-col h-[500px]">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-2xl font-bold tracking-tight mb-1 text-slate-900 dark:text-slate-100">
                {producaoView === "Mensal"
                  ? "Produção por Decêndio"
                  : "Produção Semanal"}
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Maio 2026</p>
            </div>
            <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                onClick={() => setProducaoView("Mensal")}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${producaoView === "Mensal" ? "bg-slate-900 dark:bg-slate-600 text-white shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"}`}
              >
                Mensal
              </button>
              <button
                onClick={() => setProducaoView("Semanal")}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${producaoView === "Semanal" ? "bg-slate-900 dark:bg-slate-600 text-white shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"}`}
              >
                Semanal
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={currentChartData}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }}
                  tickFormatter={(val) => `R$ ${Math.round(val / 1000)}k`}
                />
                <Tooltip
                  cursor={{ fill: "var(--chart-cursor)" }}
                  contentStyle={{
                    borderRadius: "1rem",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    fontWeight: "bold",
                  }}
                  formatter={(value: number) =>
                    new Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(value)
                  }
                />
                <Bar
                  dataKey="previsto"
                  name="Valor Previsto"
                  fill="#fb923c"
                  radius={[8, 8, 0, 0]}
                  barSize={32}
                />
                <Bar
                  dataKey="recebido"
                  name="Recebido"
                  fill="#10b981"
                  radius={[8, 8, 0, 0]}
                  barSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col h-[500px]">
          <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-700/50">
            <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
              Previsão Recebimentos
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Próximos dias</p>
          </div>
          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto custom-scrollbar">
            {(data?.previsaoRecebimentos || []).length > 0 ? (
              (data?.previsaoRecebimentos || []).map((item, i) => (
                <div
                  key={i}
                  className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 dark:bg-transparent transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 flex flex-col items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold shrink-0">
                      <span className="text-[10px] uppercase tracking-wider">
                        {item.date.split("/")[1]}
                      </span>
                      <span className="text-lg leading-none">
                        {item.date.split("/")[0]}
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Agendamento
                      </div>
                      <div
                        className={`text-xs font-semibold ${item.status === "Atrasado" ? "text-red-500" : "text-slate-400"}`}
                      >
                        {item.status}
                      </div>
                    </div>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {new Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(item.value)}
                  </div>
                </div>
              ))
            ) : (
              <div className="px-6 py-8 text-center text-slate-400 text-sm">
                Nenhuma previsão encontrada.
              </div>
            )}
          </div>
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/50 text-center text-sm">
            <Link target="_self"
              to="/calendario"
              className="font-bold text-indigo-600 hover:text-indigo-700 transition-colors flex items-center justify-center gap-1"
            >
              Ver cronograma completo &rarr;
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Faturamento por Produto */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-xl font-bold tracking-tight mb-1 text-slate-900 dark:text-slate-100">
                Faturamento por Produto
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Total e volume (m³)</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data?.faturamentoPorProduto || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 10, fontWeight: 600 }} dy={10} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }} tickFormatter={(val) => `R$ ${Math.round(val / 1000)}k`} />
                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }} />
                <Tooltip
                  cursor={{ fill: "var(--chart-cursor)" }}
                  contentStyle={{ borderRadius: "1rem", border: "1px solid #E2E8F0", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)", fontWeight: "bold" }}
                  formatter={(value: number, name: string) => {
                    if (name === "Volume (m³)") {
                      return [`${value} m³`, "Volume (m³)"];
                    }
                    return [
                      new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value),
                      "Total"
                    ];
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }} />
                <Bar yAxisId="left" dataKey="total" name="Total" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={24} />
                <Line yAxisId="right" type="monotone" dataKey="volume" name="Volume (m³)" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: "#10b981", strokeWidth: 2, stroke: "#fff" }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Faturamento por Filial */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-xl font-bold tracking-tight mb-1 text-slate-900 dark:text-slate-100">
                Faturamento por Filial
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
                {selectedFilial ? `Filtrando por ${selectedFilial} (clique para limpar)` : "Clique em uma filial para filtrar todo o painel"}
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.faturamentoPorFilial || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={110}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {(data?.faturamentoPorFilial || []).map((entry, index) => {
                    const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'];
                    const baseColor = COLORS[index % COLORS.length];
                    const isSelected = selectedFilial === entry.name;
                    const opacity = selectedFilial ? (isSelected ? 1.0 : 0.2) : 1.0;
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={baseColor}
                        opacity={opacity}
                        onClick={() => setSelectedFilial(prev => prev === entry.name ? null : entry.name)}
                        className="cursor-pointer transition-all duration-300 hover:scale-105 outline-none"
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: "1rem", border: "1px solid #E2E8F0", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)", fontWeight: "bold" }}
                  formatter={(value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px', fontWeight: 600, color: '#64748B', cursor: 'pointer' }}
                  onClick={(e: any) => {
                    const value = e?.value || e?.payload?.value || e?.payload?.name;
                    if (value) {
                      setSelectedFilial(prev => prev === value ? null : value);
                    }
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Faturamento ao Longo do Tempo */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-xl font-bold tracking-tight mb-1 text-slate-900 dark:text-slate-100">
                Faturamento ao Longo do Tempo
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Total e número de fretes por data</p>
            </div>

            {data?.faturamentoPorData && data.faturamentoPorData.length > 0 && (() => {
              const fData = data.faturamentoPorData;
              const latest = fData[fData.length - 1];
              const previous = fData[fData.length - 2];
              const latestTotal = latest?.total || 0;
              const previousTotal = previous?.total || 0;
              let percentageChange = 0;
              if (previousTotal > 0) {
                percentageChange = ((latestTotal - previousTotal) / previousTotal) * 100;
              }
              const isPositive = percentageChange >= 0;

              return (
                <div className="flex flex-col items-start sm:items-end bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/50 min-w-[220px]">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Último Faturamento Diário ({latest?.date})
                  </span>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-slate-50 mt-1">
                    {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(latestTotal)}
                  </div>
                  {previous && previousTotal > 0 && (
                    <div className="flex items-center gap-1.5 mt-1 text-xs font-bold">
                      <span className={`inline-flex items-center gap-0.5 font-bold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isPositive ? <ArrowUp className="w-3.5 h-3.5 inline" /> : <ArrowDown className="w-3.5 h-3.5 inline" />}
                        {isPositive ? "+" : ""}{percentageChange.toFixed(1)}%
                      </span>
                      <span className="text-slate-400 dark:text-slate-500 font-medium">vs dia anterior ({previous?.date})</span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data?.faturamentoPorData || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }} dy={10} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }} tickFormatter={(val) => `R$ ${Math.round(val / 1000)}k`} />
                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }} />
                <Tooltip
                  cursor={{ fill: "var(--chart-cursor)" }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;

                    const chartData = data?.faturamentoPorData || [];
                    const index = chartData.findIndex(item => item.date === label);
                    const current = chartData[index];
                    const previous = index > 0 ? chartData[index - 1] : null;

                    const currentTotal = current?.total || 0;
                    const previousTotal = previous?.total || 0;
                    const fretes = current?.fretes || 0;

                    let percentageChange = 0;
                    if (previousTotal > 0) {
                      percentageChange = ((currentTotal - previousTotal) / previousTotal) * 100;
                    }
                    const isPositive = percentageChange >= 0;

                    return (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-2xl shadow-xl space-y-2">
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</p>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-6">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total:</span>
                            <span className="text-xs font-extrabold text-slate-900 dark:text-slate-50">
                              {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(currentTotal)}
                            </span>
                          </div>
                          
                          {previous && previousTotal > 0 && (
                            <div className="flex items-center justify-between gap-6">
                              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Evolução:</span>
                              <span className={`text-xs font-extrabold flex items-center gap-0.5 ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                {isPositive ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                                {isPositive ? "+" : ""}{percentageChange.toFixed(1)}%
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-6">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Nº fretes:</span>
                            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              {fretes} {fretes === 1 ? "frete" : "fretes"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }} />
                <Line yAxisId="right" type="monotone" dataKey="fretes" name="Nº fretes" stroke="#c084fc" strokeWidth={3} dot={{ r: 4, fill: "#c084fc", strokeWidth: 2, stroke: "#fff" }} />
                <Line yAxisId="left" type="monotone" dataKey="total" name="Total" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, fill: "#f59e0b", strokeWidth: 2, stroke: "#fff" }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

         {/* Top Rotas */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
          <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-700/50">
            <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
              Top Rotas
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Coleta → Destino</p>
          </div>
          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[352px]">
            {(data?.topRotas || []).length > 0 ? (
              (data?.topRotas || []).map((item, i) => {
                const parts = item.rota.split(" → ");
                const coletaVal = parts[0] ? parts[0].trim() : "...";
                const destinoVal = parts[1] ? parts[1].trim() : "...";
                
                return (
                  <div
                    key={i}
                    className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 dark:bg-transparent transition-colors"
                  >
                    <div className="flex items-start gap-3 w-2/3 min-w-0">
                      <button
                        onClick={() => handleOpenRouteSummary(coletaVal, destinoVal)}
                        className="mt-1 bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-full p-1.5 shrink-0 cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-500/30 transition-colors border-0 outline-none"
                        title="Ver resumo desta rota"
                      >
                        <MapPin className="w-4 h-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-full truncate" title={coletaVal}>
                            <span className="font-extrabold text-slate-400 mr-1 text-[10px] uppercase tracking-wider">Coleta:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">{coletaVal}</span>
                          </div>
                          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-full truncate" title={destinoVal}>
                            <span className="font-extrabold text-slate-400 mr-1 text-[10px] uppercase tracking-wider">Destino:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">{destinoVal}</span>
                          </div>
                        </div>
                        <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
                          {item.fretes} {item.fretes === 1 ? "frete" : "fretes"}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-bold text-emerald-600 shrink-0">
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(item.total)}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-6 py-8 text-center text-slate-400 text-sm">
                Nenhuma rota encontrada.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col mt-6">
        <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
              Produtividade por Motorista
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Desempenho no mês atual</p>
          </div>
        </div>
        <div className="overflow-auto max-h-[400px]">
          {(() => {
            const sortedMotoristas = [...(data?.producaoMotoristas || [])].sort((a, b) => {
              const valA = a[prodSortConfig.key];
              const valB = b[prodSortConfig.key];
              
              if (prodSortConfig.key === "motorista_nome") {
                const strA = String(valA || "").toLowerCase();
                const strB = String(valB || "").toLowerCase();
                return prodSortConfig.direction === "asc"
                  ? strA.localeCompare(strB, "pt-BR")
                  : strB.localeCompare(strA, "pt-BR");
              } else {
                const numA = Number(valA) || 0;
                const numB = Number(valB) || 0;
                return prodSortConfig.direction === "asc" ? numA - numB : numB - numA;
              }
            });

            return (
              <table className="w-full text-sm text-left relative">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider sticky top-0 z-10 shadow-sm before:content-[''] before:absolute before:left-0 before:right-0 before:bottom-0 before:border-b before:border-slate-200 dark:border-slate-700 select-none">
                  <tr>
                    <th 
                      onClick={() => handleProdSort("motorista_nome")}
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center gap-1.5">
                        Nome do Motorista
                        {prodSortConfig.key === "motorista_nome" && (
                          prodSortConfig.direction === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleProdSort("viagens")}
                      className="px-6 py-4 text-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        Nº de Viagens
                        {prodSortConfig.key === "viagens" && (
                          prodSortConfig.direction === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleProdSort("total")}
                      className="px-6 py-4 text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center justify-end gap-1.5 text-right w-full">
                        Frete Gerado
                        {prodSortConfig.key === "total" && (
                          prodSortConfig.direction === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedMotoristas.length > 0 ? (
                    sortedMotoristas.map((m, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 dark:bg-transparent transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">
                          <button
                            type="button"
                            onClick={() => setSelectedMotoristaForDetails(m.motorista_nome)}
                            className="text-slate-900 dark:text-slate-100 hover:text-indigo-650 dark:hover:text-indigo-400 hover:underline text-left font-bold border-0 bg-transparent p-0 cursor-pointer outline-none transition-colors"
                          >
                            {m.motorista_nome}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 font-bold">
                            {m.viagens}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-emerald-600">
                          {new Intl.NumberFormat("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          }).format(m.total || 0)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-slate-400 font-medium">
                        Nenhum dado de produtividade disponível.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            );
          })()}
        </div>
      </div>

      {/* MODAL RESUMO DA ROTA */}
      {selectedRoute && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-150 max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Resumo de Rota
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Informações e estatísticas de tráfego
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRoute(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-100 hover:bg-slate-150 dark:hover:bg-slate-800 p-2 rounded-full cursor-pointer transition-colors border-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {loadingSummary ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3">
                  <div className="w-10 h-10 border-4 border-amber-550 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Carregando resumo detalhado...</p>
                </div>
              ) : summaryError ? (
                <div className="p-4 bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-2xl text-sm font-bold text-red-600 flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <span>{summaryError}</span>
                </div>
              ) : routeSummary ? (
                <>
                  {/* Rota Title Panel */}
                  <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 rounded-2xl p-5 border border-amber-100/50 dark:border-amber-900/10">
                    <div className="flex flex-col md:flex-row items-center md:justify-between gap-4 text-center md:text-left">
                      <div className="min-w-0 flex-1 w-full">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 block mb-1">
                          Origem (Coleta)
                        </span>
                        <h4 className="text-sm md:text-base font-bold text-slate-800 dark:text-slate-200 truncate" title={routeSummary.coleta}>
                          {routeSummary.coleta}
                        </h4>
                      </div>
                      
                      <div className="text-2xl text-amber-500 font-extrabold shrink-0 px-2 animate-pulse">➔</div>

                      <div className="min-w-0 flex-1 text-center md:text-right w-full">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 block mb-1">
                          Destino (Fim da Viagem)
                        </span>
                        <h4 className="text-sm md:text-base font-bold text-slate-800 dark:text-slate-200 truncate" title={routeSummary.destino}>
                          {routeSummary.destino}
                        </h4>
                      </div>
                    </div>
                  </div>

                  {/* Quick stats grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-extrabold tracking-widest text-slate-400 dark:text-slate-500 uppercase block mb-1">
                        Total Viagens
                      </span>
                      <span className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                        {routeSummary.stats.total_viagens}
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-extrabold tracking-widest text-slate-400 dark:text-slate-500 uppercase block mb-1">
                        Faturamento
                      </span>
                      <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                          maximumFractionDigits: 0
                        }).format(routeSummary.stats.faturamento_total)}
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-extrabold tracking-widest text-slate-400 dark:text-slate-500 uppercase block mb-1">
                        Volume Total
                      </span>
                      <span className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                        {new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(routeSummary.stats.volume_total)} m³
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-extrabold tracking-widest text-slate-400 dark:text-slate-500 uppercase block mb-1">
                        Tarifa Média
                      </span>
                      <span className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL"
                        }).format(routeSummary.stats.tarifa_media)}
                      </span>
                    </div>
                  </div>

                  {/* Details block: Clientes and Motoristas */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Clientes */}
                    <div className="space-y-3">
                      <h5 className="text-xs font-extrabold text-slate-405 text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-indigo-500" />
                        Principais Clientes
                      </h5>
                      <div className="bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/60 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                        {routeSummary.clientes.length > 0 ? (
                          routeSummary.clientes.map((cli: any, idx: number) => (
                            <div key={idx} className="p-3.5 flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-700 dark:text-slate-300 truncate max-w-[180px]" title={cli.cliente_nome}>
                                {cli.cliente_nome}
                              </span>
                              <div className="text-right shrink-0">
                                <span className="text-slate-950 dark:text-slate-50 font-bold block">
                                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(cli.total_val)}
                                </span>
                                <span className="text-[10px] font-extrabold text-indigo-500 block">
                                  {cli.viagens} {cli.viagens === 1 ? "viagem" : "viagens"}
                                </span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-center text-slate-400 text-xs">Nenhum cliente registrado nesta rota.</div>
                        )}
                      </div>
                    </div>

                    {/* Motoristas */}
                    <div className="space-y-3">
                      <h5 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-amber-500" />
                          Principais Motoristas
                        </span>
                        {routeSummary.motoristas.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-400 lowercase Normal-case">
                            ({routeSummary.motoristas.length} {routeSummary.motoristas.length === 1 ? "motorista" : "motoristas"})
                          </span>
                        )}
                      </h5>
                      <div className="bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/60 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 max-h-[200px] overflow-y-auto scrollbar-thin">
                        {routeSummary.motoristas.length > 0 ? (
                          routeSummary.motoristas.map((mot: any, idx: number) => (
                            <div key={idx} className="p-3.5 flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-700 dark:text-slate-300 truncate max-w-[180px]" title={mot.motorista_nome}>
                                {mot.motorista_nome}
                              </span>
                              <div className="text-right shrink-0">
                                <span className="text-slate-950 dark:text-slate-50 font-bold block">
                                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(mot.total_val)}
                                </span>
                                <span className="text-[10px] font-extrabold text-amber-500 block">
                                  {mot.viagens} {mot.viagens === 1 ? "viagem" : "viagens"}
                                </span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-center text-slate-400 text-xs">Nenhum motorista registrado nesta rota.</div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Products on this route */}
                  <div className="space-y-3">
                    <h5 className="text-xs font-extrabold text-slate-450 text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-emerald-500" />
                      Produtos Transportados
                    </h5>
                    <div className="bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/60 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                      {routeSummary.produtos.length > 0 ? (
                        routeSummary.produtos.map((prod: any, idx: number) => (
                          <div key={idx} className="p-3.5 flex items-center justify-between text-xs font-semibold">
                            <div>
                              <span className="text-slate-700 dark:text-slate-300 font-bold block">
                                {prod.produto_nome}
                              </span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold block">
                                {prod.viagens} {prod.viagens === 1 ? "viagem" : "viagens"}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-slate-950 dark:text-slate-50 font-bold block">
                                {new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(prod.volume_total)} m³
                              </span>
                              <span className="text-[10px] font-extrabold text-emerald-500 block">
                                Faturamento: {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(prod.total_val)}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-center text-slate-400 text-xs">Nenhum produto registrado nesta rota.</div>
                      )}
                    </div>
                  </div>

                  {/* Recent History Table */}
                  <div className="space-y-3">
                    <h5 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                      <span>Viagens Recentes na Rota</span>
                      {routeSummary.historico.length > 0 && (
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-555 lowercase Normal-case">
                          ({routeSummary.historico.length} {routeSummary.historico.length === 1 ? "viagem" : "viagens"})
                        </span>
                      )}
                    </h5>
                    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700/50 rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto max-h-[350px] overflow-y-auto scrollbar-thin">
                        <table className="w-full text-left border-collapse min-w-[500px]">
                          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700/50 shadow-sm">
                            <tr className="bg-slate-50 dark:bg-slate-800 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                              <th className="p-3">Data</th>
                              <th className="p-3">CT-e / NF</th>
                              <th className="p-3">Motorista</th>
                              <th className="p-3 text-right">Valor Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-semibold">
                            {routeSummary.historico.length > 0 ? (
                              routeSummary.historico.map((trip: any) => (
                                <tr key={trip.id} className="text-slate-700 dark:text-slate-300">
                                  <td className="p-3">
                                    {new Date(trip.data_nf + "T12:00:00").toLocaleDateString("pt-BR")}
                                  </td>
                                  <td className="p-3">
                                    <div className="font-bold text-slate-900 dark:text-slate-100">
                                      CT-e: {trip.cte || "..."}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      NF: {trip.nota_fiscal || "..."}
                                    </div>
                                  </td>
                                  <td className="p-3 truncate max-w-[150px]" title={trip.motorista_nome}>
                                    {trip.motorista_nome}
                                  </td>
                                  <td className="p-3 text-right font-bold text-slate-900 dark:text-slate-100">
                                    {new Intl.NumberFormat("pt-BR", {
                                      style: "currency",
                                      currency: "BRL",
                                    }).format(trip.total)}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} className="p-4 text-center text-slate-400">Nenhuma viagem recente registrada para esta rota.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedRoute(null)}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-5 py-2 text-xs font-bold transition-colors cursor-pointer border-0"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALHES DO MOTORISTA */}
      {selectedMotoristaForDetails && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-150 max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Viagens do Motorista
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {selectedMotoristaForDetails}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedMotoristaForDetails(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-slate-100 hover:bg-slate-150 dark:hover:bg-slate-800 p-2 rounded-full cursor-pointer transition-colors border-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {loadingMotoristaViagens ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3">
                  <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Carregando viagens do motorista...</p>
                </div>
              ) : (
                <>
                  {/* Summary card */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-extrabold tracking-widest text-slate-400 dark:text-slate-500 uppercase block mb-1">
                        Total de Viagens
                      </span>
                      <span className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                        {motoristaViagens.length}
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-extrabold tracking-widest text-slate-400 dark:text-slate-500 uppercase block mb-1">
                        Frete Total Gerado
                      </span>
                      <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          motoristaViagens.reduce((sum, trip) => sum + (Number(trip.total) || 0), 0)
                        )}
                      </span>
                    </div>
                  </div>

                  {/* List of Viagens */}
                  <div className="space-y-3">
                    <h5 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                      <span>Relação de CT-es</span>
                    </h5>
                    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700/50 rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto max-h-[350px] overflow-y-auto scrollbar-thin">
                        <table className="w-full text-left border-collapse min-w-[500px]">
                          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700/50 shadow-sm">
                            <tr className="bg-slate-50 dark:bg-slate-800 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                              <th className="p-3">Data NF</th>
                              <th className="p-3">CT-e / NF</th>
                              <th className="p-3">Filial / Rota</th>
                              <th className="p-3 text-right">Valor Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-semibold">
                            {motoristaViagens.length > 0 ? (
                              motoristaViagens.map((trip: any) => (
                                <tr key={trip.id} className="text-slate-700 dark:text-slate-300">
                                  <td className="p-3">
                                    {trip.data_nf ? new Date(trip.data_nf + "T12:00:00").toLocaleDateString("pt-BR") : "—"}
                                  </td>
                                  <td className="p-3">
                                    <div className="font-bold text-slate-900 dark:text-slate-100">
                                      CT-e: {trip.cte || "..."}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      NF: {trip.nota_fiscal || "..."}
                                    </div>
                                  </td>
                                  <td className="p-3">
                                    <div className="font-bold text-slate-900 dark:text-slate-100">
                                      {trip.filial || "—"}
                                    </div>
                                    <div className="text-[10px] text-slate-400 truncate max-w-[200px]" title={`${trip.coleta || ""} → ${trip.destino || ""}`}>
                                      {trip.coleta || "..."} ➔ {trip.destino || "..."}
                                    </div>
                                  </td>
                                  <td className="p-3 text-right font-bold text-emerald-600">
                                    {new Intl.NumberFormat("pt-BR", {
                                      style: "currency",
                                      currency: "BRL",
                                    }).format(trip.total || 0)}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} className="p-4 text-center text-slate-400">Nenhuma viagem registrada para este período.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedMotoristaForDetails(null)}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-5 py-2 text-xs font-bold transition-colors cursor-pointer border-0"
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

function DashboardCard({
  title,
  value,
  icon: Icon,
  trend,
  color,
  subValue,
}: {
  title: string;
  value: string | number;
  icon: any;
  trend?: string;
  color: "indigo" | "green" | "orange" | "emerald" | "red";
  subValue?: string;
}) {
  const colors = {
    indigo: "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400",
    green: "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400",
    orange: "bg-orange-50 dark:bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400",
    emerald: "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400",
    red: "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400",
  };

  // Dynamically calculate the font size based on the length of the string to avoid cutoff across resolutions
  const getValueFontSizeClass = (val: string | number) => {
    const str = String(val);
    if (str.length > 14) {
      return "text-sm min-[360px]:text-base sm:text-sm md:text-base lg:text-sm xl:text-base 2xl:text-sm min-[1480px]:text-xs min-[1700px]:text-sm min-[1850px]:text-base font-extrabold";
    }
    if (str.length > 10) {
      return "text-base min-[360px]:text-lg sm:text-base md:text-base lg:text-base xl:text-lg 2xl:text-base min-[1480px]:text-sm min-[1700px]:text-base min-[1850px]:text-lg font-extrabold";
    }
    return "text-lg min-[360px]:text-xl sm:text-lg md:text-xl lg:text-lg xl:text-xl 2xl:text-lg min-[1480px]:text-base min-[1700px]:text-lg min-[1850px]:text-2xl font-extrabold";
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-700 box-border flex flex-col justify-between min-w-0 min-h-[160px] transition-all">
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-10 h-10 md:w-12 md:h-12 rounded-xl ${colors[color]} flex items-center justify-center shrink-0 transition-all`}
        >
          <Icon className="h-5 w-5 md:h-6 md:w-6" />
        </div>
        {trend && (
          <span className="text-[10px] md:text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-1 rounded-md shrink-0">
            {trend}
          </span>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-1 min-w-0">
        <p 
          className="text-[9px] min-[1700px]:text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-snug whitespace-normal break-words" 
          title={title}
        >
          {title}
        </p>
        <p
          className={`${getValueFontSizeClass(value)} tracking-tight text-slate-900 dark:text-slate-100 break-words whitespace-normal leading-tight select-all`}
        >
          {value}
        </p>
        {subValue && (
          <p 
            className="text-[10px] min-[1700px]:text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 whitespace-normal break-words leading-relaxed" 
            title={subValue}
          >
            {subValue}
          </p>
        )}
      </div>
    </div>
  );
}
