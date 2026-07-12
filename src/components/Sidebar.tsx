import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Truck,
  FileText,
  Users,
  Map,
  Calendar,
  Settings,
  LogOut,
  Package,
  CarFront,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  AlertCircle,
  Building2,
} from "lucide-react";
import { cn } from "../lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "./AuthContext";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard, permission: "visualizar_dashboard" as const },
  { name: "Cronograma de Recebimentos", href: "/calendario", icon: Calendar, permission: "visualizar_calendario" as const },
  { name: "Viagens (CT-e)", href: "/viagens", icon: Truck, permission: "gerenciar_viagens" as const },
  { name: "Alertas", href: "/alertas", icon: AlertCircle, permission: "gerenciar_viagens" as const },
  { name: "Faturas a Receber", href: "/faturas", icon: FileText, permission: "gerenciar_faturas" as const },
  { name: "Clientes", href: "/clientes", icon: Users, permission: "gerenciar_clientes" as const },
  { name: "Motoristas", href: "/motoristas", icon: CarFront, permission: "gerenciar_motoristas" as const },
  { name: "Produtos", href: "/produtos", icon: Package, permission: "gerenciar_viagens" as const },
  { name: "Tarifas BR", href: "/tarifas", icon: Map, permission: "gerenciar_tarifas" as const },
  { name: "CT-es Cancelados", href: "/viagens/exclusoes", icon: Trash2, permission: "ver_exclusoes" as const },
];

export interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ isCollapsed, onToggle, isMobileOpen, onCloseMobile }: SidebarProps) {
  const location = useLocation();
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [overdueAlertsCount, setOverdueAlertsCount] = useState(0);
  const [isMotoristasHovered, setIsMotoristasHovered] = useState(false);
  const { logout, hasPermission } = useAuth();

  useEffect(() => {
    const fetchCounts = async () => {
      // Only fetch duplicate count if user is permitted to manage trips
      if (!hasPermission("gerenciar_viagens")) return;
      try {
        const [nfRes, cteRes, compRes, alertsRes] = await Promise.all([
          fetch("/api/viagens/duplicadas-nf/count"),
          fetch("/api/viagens/duplicadas-cte/count"),
          fetch("/api/viagens/diag-duplicate-complements/count").catch(() => null),
          fetch("/api/alertas/atrasados/count").catch(() => null)
        ]);
        const nfData = await nfRes.json();
        const cteData = await cteRes.json();
        const compData = compRes ? await compRes.json().catch(() => ({ count: 0 })) : { count: 0 };
        const alertsData = alertsRes ? await alertsRes.json().catch(() => ({ count: 0 })) : { count: 0 };

        setDuplicateCount((nfData.count || 0) + (cteData.count || 0) + (compData.count || 0));
        setOverdueAlertsCount(alertsData.count || 0);
      } catch (e) {
        console.error(e);
      }
    };
    
    fetchCounts();

    const handleUpdate = () => {
      fetchCounts();
    };

    window.addEventListener("duplicates-updated", handleUpdate);
    window.addEventListener("alertas-updated", handleUpdate);
    return () => {
      window.removeEventListener("duplicates-updated", handleUpdate);
      window.removeEventListener("alertas-updated", handleUpdate);
    };
  }, [location.pathname, hasPermission]);

  const filteredNavigation = navigation.filter((item) => {
    if (item.permission) {
      return hasPermission(item.permission);
    }
    return true;
  });

  return (
    <>
      {/* Desktop Sidebar */}
      <div
        className={cn(
          "hidden lg:flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ease-in-out shrink-0",
          isCollapsed ? "w-20" : "w-64"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-slate-200 dark:border-slate-800 shrink-0 shadow-sm transition-all duration-300",
            isCollapsed ? "justify-center px-2" : "justify-between px-6"
          )}
        >
          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggle}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all border-0 cursor-pointer shadow-sm outline-none"
              title="Expandir Menu"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          ) : (
            <>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                Work <span className="text-indigo-600 dark:text-[#5c54f4] font-extrabold">Transportes</span>
              </h1>
              <button
                type="button"
                onClick={onToggle}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-250 transition-all border-0 cursor-pointer outline-none"
                title="Recolher Menu"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
        <div className={cn("flex-1 overflow-visible py-6", isCollapsed ? "px-2" : "px-4")}>
          <nav className="flex flex-col space-y-2">
            {filteredNavigation.map((item) => {
              const isActive =
                location.pathname === item.href ||
                (item.href !== "/" && location.pathname.startsWith(item.href));
              const isMotoristas = item.href === "/motoristas";
              const showSubmenu = isMotoristas && isMotoristasHovered;
              const badgeCount = item.href === "/alertas" ? overdueAlertsCount : 0;

              const itemContent = (
                <React.Fragment>
                  {isMotoristas ? (
                    <div
                      title={isCollapsed ? item.name : undefined}
                      className={cn(
                        isActive
                          ? "bg-indigo-50 dark:bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold"
                          : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100",
                        "group flex items-center rounded-xl transition-all duration-200 tracking-tight cursor-default select-none",
                        isCollapsed ? "justify-center p-3 h-12 w-12 mx-auto" : "px-4 py-3 text-sm font-bold"
                      )}
                    >
                      <item.icon
                        className={cn(
                          isActive
                            ? "text-indigo-600 dark:text-indigo-400"
                            : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                          "flex-shrink-0 h-5 w-5 transition-colors duration-200",
                          isCollapsed ? "mr-0" : "mr-3"
                        )}
                        aria-hidden="true"
                      />
                      {!isCollapsed && <span>{item.name}</span>}
                    </div>
                  ) : (
                    <Link
                      target="_self"
                      to={item.href}
                      title={isCollapsed ? item.name : undefined}
                      className={cn(
                        isActive
                          ? "bg-indigo-50 dark:bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold"
                          : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100",
                        "group flex items-center rounded-xl transition-all duration-200 tracking-tight",
                        isCollapsed 
                          ? "justify-center p-3 h-12 w-12 mx-auto" 
                          : (badgeCount > 0 ? "justify-between px-4 py-3 text-sm font-bold w-full" : "px-4 py-3 text-sm font-bold")
                      )}
                    >
                      {isCollapsed ? (
                        <div className="relative">
                          <item.icon
                            className={cn(
                              isActive
                                ? "text-indigo-600 dark:text-indigo-400"
                                : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                              "flex-shrink-0 h-5 w-5 transition-colors duration-200 mr-0"
                            )}
                            aria-hidden="true"
                          />
                          {badgeCount > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[9px] font-extrabold w-4 h-4 flex items-center justify-center rounded-full">
                              {badgeCount}
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center">
                            <item.icon
                              className={cn(
                                isActive
                                  ? "text-indigo-600 dark:text-indigo-400"
                                  : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                                "flex-shrink-0 h-5 w-5 transition-colors duration-200 mr-3"
                              )}
                              aria-hidden="true"
                            />
                            <span>{item.name}</span>
                          </div>
                          {badgeCount > 0 && (
                            <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0">
                              {badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  )}
                  {showSubmenu && (
                    <div
                      className="absolute left-full top-1/2 -translate-y-1/2 pl-3 z-50 select-none animate-in fade-in slide-in-from-left-2 duration-150"
                    >
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl rounded-2xl p-1.5 flex items-center gap-1 relative">
                        {/* Triangle Pointer pointing left */}
                        <div className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white dark:bg-slate-900 border-b border-l border-slate-200 dark:border-slate-800 rotate-45" />

                        <div className="relative flex items-center gap-1">
                          <Link
                            target="_self"
                            to="/motoristas"
                            className={cn(
                              location.pathname === "/motoristas"
                                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-extrabold"
                                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100",
                              "flex items-center px-3 py-2 text-xs rounded-xl transition-colors font-bold font-sans tracking-tight whitespace-nowrap"
                            )}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current mr-2 shrink-0" />
                            Lista
                          </Link>
                          <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-800 shrink-0 mx-0.5" />
                          <Link
                            target="_self"
                            to="/motoristas/infracoes"
                            className={cn(
                              location.pathname === "/motoristas/infracoes"
                                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-extrabold"
                                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100",
                              "flex items-center px-3 py-2 text-xs rounded-xl transition-colors font-bold font-sans tracking-tight whitespace-nowrap"
                            )}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current mr-2 shrink-0" />
                            Infrações
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );

              if (isMotoristas) {
                return (
                  <div
                    key={item.name}
                    onMouseEnter={() => setIsMotoristasHovered(true)}
                    onMouseLeave={() => setIsMotoristasHovered(false)}
                    className="relative flex flex-col"
                  >
                    {itemContent}
                  </div>
                );
              }

              return (
                <React.Fragment key={item.name}>
                  {itemContent}
                </React.Fragment>
              );
            })}

            {hasPermission("gerenciar_viagens") && (
              <Link
                target="_self"
                to="/viagens/duplicadas"
                title={isCollapsed ? "Duplicatas" : undefined}
                className={cn(
                  location.pathname === "/viagens/duplicadas"
                    ? "bg-indigo-50 dark:bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold"
                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100",
                  "group flex items-center rounded-xl transition-all duration-200 tracking-tight",
                  isCollapsed ? "justify-center p-3 h-12 w-12 mx-auto" : "justify-between px-4 py-3 text-sm font-bold"
                )}
              >
                {isCollapsed ? (
                  <div className="relative">
                    <Copy
                      className={cn(
                        location.pathname === "/viagens/duplicadas"
                          ? "text-indigo-600 dark:text-indigo-400"
                          : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                        "flex-shrink-0 h-5 w-5 transition-colors duration-200"
                      )}
                    />
                    {duplicateCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 bg-orange-500 text-white text-[9px] font-extrabold w-4 h-4 flex items-center justify-center rounded-full">
                        {duplicateCount}
                      </span>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center">
                      <Copy
                        className={cn(
                          location.pathname === "/viagens/duplicadas"
                            ? "text-indigo-600"
                            : "text-slate-400 group-hover:text-slate-600",
                          "mr-3 flex-shrink-0 h-5 w-5 transition-colors duration-200"
                        )}
                      />
                      Duplicatas
                    </div>
                    {duplicateCount > 0 && (
                      <span className="bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {duplicateCount}
                      </span>
                    )}
                  </>
                )}
              </Link>
            )}
          </nav>
        </div>

        <div
          className={cn(
            "border-t border-slate-200 dark:border-slate-800 transition-all duration-300",
            isCollapsed ? "p-2" : "p-4"
          )}
        >
          <div className="space-y-1">
            {hasPermission("gerenciar_configuracoes") && (
              <React.Fragment>
                <Link
                  target="_self"
                  to="/configuracoes/grupos-economicos"
                  title={isCollapsed ? "Grupos Econômicos" : undefined}
                  className={cn(
                    "flex items-center text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200",
                    isCollapsed ? "justify-center p-2.5 h-10 w-10 mx-auto" : "px-4 py-2 text-sm font-bold"
                  )}
                >
                  <Building2 className={cn("h-5 w-5 opacity-70 shrink-0", isCollapsed ? "mr-0" : "mr-3")} />
                  {!isCollapsed && <span>Grupos Econômicos</span>}
                </Link>

                <Link
                  target="_self"
                  to="/configuracoes"
                  title={isCollapsed ? "Configurações" : undefined}
                  className={cn(
                    "flex items-center text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200",
                    isCollapsed ? "justify-center p-2.5 h-10 w-10 mx-auto" : "px-4 py-2 text-sm font-bold"
                  )}
                >
                  <Settings className={cn("h-5 w-5 opacity-70 shrink-0", isCollapsed ? "mr-0" : "mr-3")} />
                  {!isCollapsed && <span>Configurações</span>}
                </Link>
              </React.Fragment>
            )}
            <button
              type="button"
              onClick={logout}
              title={isCollapsed ? "Sair" : undefined}
              className={cn(
                "flex items-center text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200 border-0 bg-transparent cursor-pointer w-full text-left outline-none",
                isCollapsed ? "justify-center p-2.5 h-10 w-10 mx-auto" : "px-4 py-2 text-sm font-bold"
              )}
            >
              <LogOut className={cn("h-5 w-5 opacity-70 shrink-0", isCollapsed ? "mr-0" : "mr-3")} />
              {!isCollapsed && <span>Sair</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Sidebar overlay & sliding drawer using motion */}
      <AnimatePresence>
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            {/* Drawer Body - Slides in from left */}
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="fixed inset-y-0 left-0 flex w-64 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl h-full z-50"
            >
              {/* Header with Title and Close Button */}
              <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200 dark:border-slate-800 shrink-0 shadow-sm">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Work <span className="text-indigo-600 dark:text-[#5c54f4] font-extrabold">Transportes</span>
                </h1>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-250 border-0 cursor-pointer outline-none shrink-0"
                  title="Fechar Menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Navigation Links inside Drawer */}
              <div className="flex-1 overflow-y-auto py-6 px-4">
                <nav className="flex flex-col space-y-2">
                  {filteredNavigation.map((item) => {
                    const isActive =
                      location.pathname === item.href ||
                      (item.href !== "/" && location.pathname.startsWith(item.href));
                    const showSubmenuMobile = item.href === "/motoristas";
                    const isMotoristasMobile = item.href === "/motoristas";
                    const badgeCountMobile = item.href === "/alertas" ? overdueAlertsCount : 0;
                    return (
                      <React.Fragment key={item.name}>
                        {isMotoristasMobile ? (
                          <div
                            className={cn(
                              isActive
                                ? "bg-indigo-50 dark:bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold"
                                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100",
                              "group flex items-center px-4 py-3 text-sm font-bold rounded-xl transition-all duration-200 tracking-tight cursor-default select-none"
                            )}
                          >
                            <item.icon
                              className={cn(
                                isActive
                                  ? "text-indigo-600 dark:text-indigo-400"
                                  : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                                "flex-shrink-0 h-5 w-5 mr-3 transition-colors duration-200"
                              )}
                              aria-hidden="true"
                            />
                            <span>{item.name}</span>
                          </div>
                        ) : (
                          <Link
                            target="_self"
                            to={item.href}
                            onClick={onCloseMobile}
                            className={cn(
                              isActive
                                ? "bg-indigo-50 dark:bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold"
                                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100",
                              "group flex items-center rounded-xl transition-all duration-200 tracking-tight",
                              badgeCountMobile > 0 ? "justify-between px-4 py-3 text-sm font-bold w-full" : "px-4 py-3 text-sm font-bold"
                            )}
                          >
                            <div className="flex items-center">
                              <item.icon
                                className={cn(
                                  isActive
                                    ? "text-indigo-600 dark:text-indigo-400"
                                    : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                                  "flex-shrink-0 h-5 w-5 mr-3 transition-colors duration-200"
                                )}
                                aria-hidden="true"
                              />
                              <span>{item.name}</span>
                            </div>
                            {badgeCountMobile > 0 && (
                              <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0">
                                {badgeCountMobile}
                              </span>
                            )}
                          </Link>
                        )}
                        {showSubmenuMobile && (
                          <div className="pl-12 pr-2 py-1 space-y-1 bg-slate-50/40 dark:bg-slate-800/20 rounded-xl mt-1 select-none">
                            <Link
                              target="_self"
                              to="/motoristas"
                              onClick={onCloseMobile}
                              className={cn(
                                location.pathname === "/motoristas"
                                  ? "text-indigo-600 dark:text-indigo-400 font-extrabold"
                                  : "text-slate-400 hover:text-slate-900 dark:hover:text-slate-100",
                                "flex items-center py-1.5 text-xs font-bold font-sans tracking-tight"
                              )}
                            >
                              <span className="w-1 h-1 rounded-full bg-current mr-2 shrink-0" />
                              Lista
                            </Link>
                            <Link
                              target="_self"
                              to="/motoristas/infracoes"
                              onClick={onCloseMobile}
                              className={cn(
                                location.pathname === "/motoristas/infracoes"
                                  ? "text-indigo-650 dark:text-indigo-400 font-extrabold"
                                  : "text-slate-400 hover:text-slate-900 dark:hover:text-slate-100",
                                "flex items-center py-1.5 text-xs font-bold font-sans tracking-tight"
                              )}
                            >
                              <span className="w-1 h-1 rounded-full bg-current mr-2 shrink-0" />
                              Infrações
                            </Link>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {hasPermission("gerenciar_viagens") && (
                    <Link
                      target="_self"
                      to="/viagens/duplicadas"
                      onClick={onCloseMobile}
                      className={cn(
                        location.pathname === "/viagens/duplicadas"
                          ? "bg-indigo-50 dark:bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold"
                          : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100",
                        "group flex items-center justify-between px-4 py-3 text-sm font-bold rounded-xl transition-all duration-200 tracking-tight"
                      )}
                    >
                      <div className="flex items-center">
                        <Copy
                          className={cn(
                            location.pathname === "/viagens/duplicadas"
                              ? "text-indigo-600"
                              : "text-slate-400 group-hover:text-slate-600",
                            "mr-3 flex-shrink-0 h-5 w-5 transition-colors duration-200"
                          )}
                        />
                        Duplicatas
                      </div>
                      {duplicateCount > 0 && (
                        <span className="bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                          {duplicateCount}
                        </span>
                      )}
                    </Link>
                  )}
                </nav>
              </div>

              {/* Profile / Agency Actions inside Drawer Footer */}
              <div className="border-t border-slate-200 dark:border-slate-800 p-4">
                <div className="space-y-1">
                  {hasPermission("gerenciar_configuracoes") && (
                    <React.Fragment>
                      <Link
                        target="_self"
                        to="/configuracoes/grupos-economicos"
                        onClick={onCloseMobile}
                        className="flex items-center px-4 py-2 text-sm font-bold text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200"
                      >
                        <Building2 className="h-5 w-5 opacity-70 shrink-0 mr-3" />
                        <span>Grupos Econômicos</span>
                      </Link>

                      <Link
                        target="_self"
                        to="/configuracoes"
                        onClick={onCloseMobile}
                        className="flex items-center px-4 py-2 text-sm font-bold text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200"
                      >
                        <Settings className="h-5 w-5 opacity-70 shrink-0 mr-3" />
                        <span>Configurações</span>
                      </Link>
                    </React.Fragment>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      onCloseMobile?.();
                    }}
                    className="flex items-center px-4 py-2 text-sm font-bold text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200 border-0 bg-transparent cursor-pointer w-full text-left outline-none"
                  >
                    <LogOut className="h-5 w-5 opacity-70 shrink-0 mr-3" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
