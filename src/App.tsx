/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Viagens } from "./pages/Viagens";
import { NovaViagem } from "./pages/NovaViagem";
import { Exclusoes } from "./pages/Exclusoes";
import { Faturas } from "./pages/Faturas";
import { Tarifas } from "./pages/Tarifas";
import { Calendario } from "./pages/Calendario";
import { Clientes } from "./pages/Clientes";
import { Motoristas } from "./pages/Motoristas";
import { Infracoes } from "./pages/Infracoes";
import { Produtos } from "./pages/Produtos";
import { NfDuplicadas } from "./pages/NfDuplicadas";
import { Alertas } from "./pages/Alertas";
import { GruposEconomicos } from "./pages/GruposEconomicos";
import { Configuracoes } from "./pages/Configuracoes";
import { Login } from "./pages/Login";
import { AuthProvider, useAuth } from "./components/AuthContext";

function MainAppContent() {
  const { isAuthenticated, login } = useAuth();

  if (!isAuthenticated) {
    return <Login onLoginSuccess={login} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="viagens" element={<Viagens />} />
          <Route path="viagens/nova" element={<NovaViagem />} />
          <Route path="viagens/editar/:id" element={<NovaViagem />} />
          <Route path="viagens/duplicadas" element={<NfDuplicadas />} />
          <Route path="viagens/exclusoes" element={<Exclusoes />} />
          <Route path="alertas" element={<Alertas />} />
          <Route path="faturas" element={<Faturas />} />
          <Route path="calendario" element={<Calendario />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="motoristas" element={<Motoristas />} />
          <Route path="motoristas/infracoes" element={<Infracoes />} />
          <Route path="produtos" element={<Produtos />} />
          <Route path="tarifas" element={<Tarifas />} />
          <Route path="configuracoes" element={<Configuracoes />} />
          <Route path="configuracoes/grupos-economicos" element={<GruposEconomicos />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}
