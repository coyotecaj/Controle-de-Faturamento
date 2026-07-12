import { useState, useEffect } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { Outlet } from "react-router-dom";

export function Layout() {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = localStorage.getItem("sidebar_collapsed");
    return saved === "true";
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState({ quotaExceeded: false, pendingCount: 0 });

  useEffect(() => {
    const checkSync = () => {
      fetch("/api/sync-status")
        .then(res => res.json())
        .then(data => {
          if (data && typeof data.quotaExceeded === "boolean") {
            setSyncStatus(data);
          }
        })
        .catch(console.error);
    };
    checkSync();
    const interval = setInterval(checkSync, 15000);
    return () => clearInterval(interval);
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar_collapsed", String(next));
      return next;
    });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-50 transition-colors">
      <Sidebar
        isCollapsed={isCollapsed}
        onToggle={toggleSidebar}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />
      <div className="flex w-0 flex-1 flex-col overflow-hidden">
        {syncStatus.quotaExceeded && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/50 px-4 py-2 sm:px-8 text-amber-800 dark:text-amber-300 text-xs sm:text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 transition-colors z-50">
            <div className="flex items-center gap-2">
              <span className="text-base select-none">⚠️</span>
              <div>
                <span className="font-bold">Limite de Cota Diária Excedido (Firestore):</span> A cota gratuita de gravação do banco de dados na nuvem foi atingida hoje. Suas alterações permanecem salvas localmente neste servidor container temporariamente, mas a sincronização em tempo real entre múltiplos dispositivos estará suspensa até a redefinição automática da cota pelo Google ou contratação de plano no painel Firebase.
              </div>
            </div>
            <div className="text-xs shrink-0 font-medium bg-amber-100 dark:bg-amber-900/40 px-2 py-1 rounded text-amber-800 dark:text-amber-400">
              {syncStatus.pendingCount} pendentes
            </div>
          </div>
        )}
        <Header onOpenMobileMenu={() => setIsMobileOpen(true)} syncStatus={syncStatus} />
        <main className="relative flex-1 overflow-y-auto focus:outline-none">
          <div className="py-6 px-4 sm:px-8 max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

