import React, { createContext, useContext, useState, useEffect } from "react";

export interface UserPermissions {
  id: number;
  username: string;
  nome: string;
  role: string;
  visualizar_dashboard: number;
  visualizar_calendario: number;
  gerenciar_viagens: number;
  gerenciar_clientes: number;
  gerenciar_motoristas: number;
  gerenciar_tarifas: number;
  gerenciar_faturas: number;
  ver_exclusoes: number;
  gerenciar_configuracoes: number;
  ativo: number;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: UserPermissions | null;
  login: (userData: UserPermissions) => void;
  logout: () => void;
  hasPermission: (permissionKey: keyof Omit<UserPermissions, 'id' | 'username' | 'nome' | 'role' | 'ativo'>) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem("isAuthenticated") === "true";
  });
  const [user, setUser] = useState<UserPermissions | null>(() => {
    const raw = localStorage.getItem("authUserData");
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return null;
  });

  const login = (userData: UserPermissions) => {
    localStorage.setItem("isAuthenticated", "true");
    localStorage.setItem("authUser", userData.username);
    localStorage.setItem("authUserData", JSON.stringify(userData));
    setIsAuthenticated(true);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("authUser");
    localStorage.removeItem("authUserData");
    setIsAuthenticated(false);
    setUser(null);
  };

  const hasPermission = (permissionKey: keyof Omit<UserPermissions, 'id' | 'username' | 'nome' | 'role' | 'ativo'>): boolean => {
    if (!user) return false;
    // Admin has superuser status
    if (user.role === 'ADMIN' || user.username === 'admin') return true;
    return user[permissionKey] === 1;
  };

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "isAuthenticated") {
        const isAuth = e.newValue === "true";
        setIsAuthenticated(isAuth);
        if (!isAuth) {
          setUser(null);
        }
      }
      if (e.key === "authUserData") {
        if (e.newValue) {
          try {
            setUser(JSON.parse(e.newValue));
          } catch {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
