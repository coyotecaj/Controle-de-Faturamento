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
} from "lucide-react";
import { formatCurrency } from "../lib/utils";

interface CalendarioViagem {
  id: number;
  date: string;
  nota_fiscal: string;
  cte: string;
  cliente_id: number;
  cliente_nome?: string;
  value: number;
  status: string;
  situacao: "Pago" | "Pendente" | "Atrasado";
}

export function Calendario() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [recebimentos, setRecebimentos] = useState<CalendarioViagem[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [loading, setLoading] = useState(true);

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

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const startDate = monthStart;
  const endDate = monthEnd;

  const dateFormat = "MMMM yyyy";

  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const startDay = getDay(startDate);

  // Group by date string (YYYY-MM-DD)
  const groupedRecebimentos = recebimentos.reduce(
    (acc, current) => {
      if (!acc[current.date]) acc[current.date] = [];
      acc[current.date].push(current);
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
  };

  const situacaoIcons = {
    Pago: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
    Pendente: <Clock className="w-4 h-4 text-amber-600" />,
    Atrasado: <AlertCircle className="w-4 h-4 text-red-600" />,
  };

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)] min-h-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 shrink-0">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-indigo-600" />
            Calendário de Recebimentos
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

      <div className="flex flex-col lg:flex-row bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden flex-1 min-h-0">
        {/* Calendar Grid */}
        <div className="flex-1 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-700 min-h-[400px] lg:min-h-0">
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
          <div className="flex-1 grid grid-cols-7 grid-rows-5 lg:grid-rows-6">
            {Array.from({ length: startDay }).map((_, i) => (
              <div
                key={`empty-${i}`}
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
              const hasPendente =
                hasItems &&
                groupedRecebimentos[dateKey].some(
                  (i) => i.situacao === "Pendente",
                );
              const statusDotClass = hasAtrasado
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
          </div>
        </div>

        {/* Sidebar details */}
        <div className="w-full lg:w-96 flex flex-col bg-slate-50 dark:bg-slate-800/50 shrink-0 border-t lg:border-t-0 border-slate-200 dark:border-slate-700">
          <div className="p-5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 capitalize">
              {selectedDate
                ? format(selectedDate, "dd 'de' MMMM", { locale: ptBR })
                : "Selecione um dia"}
            </h3>
            {selectedDateStr && groupedRecebimentos[selectedDateStr] && (
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                Total:{" "}
                <span className="text-indigo-600 font-bold">
                  {formatCurrency(
                    groupedRecebimentos[selectedDateStr].reduce(
                      (a, b) => a + b.value,
                      0,
                    ),
                  )}
                </span>
              </p>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5">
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
                      <div
                        className={`px-2 py-1 flex items-center gap-1.5 rounded-md border text-xs font-bold ${situacaoColors[item.situacao]}`}
                      >
                        {situacaoIcons[item.situacao]}
                        {item.situacao}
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
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-700/50 text-xs font-semibold text-slate-600 dark:text-slate-300 flex justify-between">
                        <span>CT-e</span>
                        <span>{item.cte}</span>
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
