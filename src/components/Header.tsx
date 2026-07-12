import { Bell, Search, AlertCircle, AlertTriangle, Info, Clock, Moon, Sun, Menu } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";

type Notification = {
  id: string;
  tipo: "alert" | "warning" | "info" | "success";
  titulo: string;
  mensagem: string;
  link: string;
};

export interface HeaderProps {
  onOpenMobileMenu: () => void;
  syncStatus?: { quotaExceeded: boolean; pendingCount: number };
}

export function Header({ onOpenMobileMenu, syncStatus }: HeaderProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize dark mode from localStorage or system preference
    const storedTheme = localStorage.getItem('theme');
    if (storedTheme === 'dark' || (!storedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  useEffect(() => {
    fetch("/api/notificacoes")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setNotifications(data);
      })
      .catch(console.error);
      
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalNotifs = notifications.length;

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 px-4 sm:px-8 shrink-0 shadow-sm z-40 transition-colors">
      <div className="flex flex-1 items-center gap-3">
        {/* Botão de Menu (Hambúrguer) no Mobile */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-xl text-slate-500 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-0 bg-transparent cursor-pointer outline-none focus:outline-none shrink-0"
          title="Abrir Menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form className="flex w-full max-w-lg" action="#" method="GET" onSubmit={(e) => e.preventDefault()}>
          <div className="relative w-full text-slate-400 focus-within:text-slate-600 dark:text-slate-300 dark:focus-within:text-slate-300">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center">
              <Search className="h-5 w-5 text-slate-400" aria-hidden="true" />
            </div>
            <input
              id="search-field"
              className="block h-full w-full border-0 py-0 pl-10 pr-3 text-slate-900 dark:text-slate-100 dark:text-white placeholder:text-slate-400 focus:ring-0 sm:text-sm bg-transparent outline-none font-medium"
              placeholder="Buscar viagens, NF, CT-e..."
              type="search"
              name="search"
            />
          </div>
        </form>
      </div>
      <div className="flex items-center space-x-6 relative">
        {syncStatus?.quotaExceeded ? (
          <div className="flex items-center bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 rounded-full border border-amber-200 dark:border-amber-900/50 hidden sm:flex transition-colors" title="A cota de gravação em nuvem gratuita diária foi excedida para hoje">
            <div className="w-2.5 h-2.5 bg-amber-500 rounded-full mr-2 animate-pulse"></div>
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Sincronização em Espera</span>
          </div>
        ) : (
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 hidden sm:flex transition-colors">
            <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Sincronização Ativa</span>
          </div>
        )}
        
        <button
          onClick={toggleDarkMode}
          className="text-slate-400 hover:text-slate-600 dark:text-slate-300 dark:hover:text-slate-300 relative transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 rounded-full p-1"
          title="Alternar tema"
        >
          {isDarkMode ? <Sun className="h-6 w-6" aria-hidden="true" /> : <Moon className="h-6 w-6" aria-hidden="true" />}
        </button>
        
        <div ref={dropdownRef} className="relative">
          <button 
            type="button" 
            className="text-slate-400 hover:text-slate-600 dark:text-slate-300 dark:hover:text-slate-300 relative transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 rounded-full p-1"
            onClick={() => setShowDropdown(!showDropdown)}
          >
            <span className="sr-only">Notificações</span>
            <Bell className="h-6 w-6" aria-hidden="true" />
            {totalNotifs > 0 && (
              <span className="absolute top-0 right-0 block h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900 animate-pulse" />
            )}
          </button>

          <AnimatePresence>
            {showDropdown && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/50 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center transition-colors">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 dark:text-slate-100">Notificações</h3>
                  {totalNotifs > 0 && (
                    <span className="bg-indigo-100 dark:bg-indigo-500/20 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-400 text-xs font-bold px-2 py-0.5 rounded-full transition-colors">
                      {totalNotifs} novas
                    </span>
                  )}
                </div>
                <div className="max-h-[350px] overflow-y-auto">
                  {totalNotifs === 0 ? (
                    <div className="px-4 py-8 text-center text-slate-500 dark:text-slate-400 text-sm transition-colors">
                      Nenhuma notificação no momento.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-700 transition-colors">
                      {notifications.map((notif) => (
                        <Link target="_self"
                          key={notif.id}
                          to={notif.link}
                          onClick={() => setShowDropdown(false)}
                          className="flex items-start px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-700/50 transition-colors"
                        >
                          <div className={`mt-0.5 mr-3 flex-shrink-0 ${
                            notif.tipo === 'alert' ? 'text-red-500' :
                            notif.tipo === 'warning' ? 'text-amber-500' :
                            'text-blue-500'
                          }`}>
                            {notif.tipo === 'alert' ? <AlertCircle className="w-5 h-5" /> :
                             notif.tipo === 'warning' ? <AlertTriangle className="w-5 h-5" /> :
                             <Info className="w-5 h-5" />}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 transition-colors">{notif.titulo}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 transition-colors">{notif.mensagem}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 border-2 border-white dark:border-slate-800 shadow-sm overflow-hidden flex items-center justify-center shrink-0 transition-colors">
          <span className="text-slate-500 dark:text-slate-400 dark:text-slate-300 font-bold text-sm">W</span>
        </div>
      </div>
    </header>
  );
}
