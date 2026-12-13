import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './components/auth/RequireAuth'
import { FinanceLayout } from './components/financeiro/FinanceLayout'
import { AppShell } from './components/layout/AppShell'
import { AuthProvider } from './context/AuthContext'
import { SidebarProvider } from './context/SidebarContext'
import { ThemeProvider } from './context/ThemeContext'
import { AppSettingsPage } from './pages/AppSettingsPage'
import { AuthPage } from './pages/AuthPage'
import { DecimoTerceiroPage } from './pages/calculadora/DecimoTerceiroPage'
import { PrivacyPage } from './pages/legal/PrivacyPage'
import { TermsPage } from './pages/legal/TermsPage'
import { CalendarioPage } from './pages/financeiro/CalendarioPage'
import { CartoesPage } from './pages/financeiro/CartoesPage'
import { CategoriasPage } from './pages/financeiro/CategoriasPage'
import { ConfiguracoesPage } from './pages/financeiro/ConfiguracoesPage'
import { ContasPage } from './pages/financeiro/ContasPage'
import { FinanceiroDashboardPage } from './pages/financeiro/DashboardPage'
import { TransacoesPage } from './pages/financeiro/TransacoesPage'
import { HomePage } from './pages/HomePage'
import { ObjetivoDetailPage } from './pages/planejamento/ObjetivoDetailPage'
import { ObjetivosPage } from './pages/planejamento/ObjetivosPage'
import { MetasPage } from './pages/planejamento/MetasPage'
import { AssetDetailPage } from './pages/patrimonio/AssetDetailPage'
import { AssetListPage } from './pages/patrimonio/AssetListPage'
import { PatrimonioDashboardPage } from './pages/patrimonio/PatrimonioDashboardPage'

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SidebarProvider>
            <Routes>
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/termos" element={<TermsPage />} />
              <Route path="/privacidade" element={<PrivacyPage />} />

              <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                  <Route index element={<Navigate to="/financeiro/visao-geral" replace />} />
                  <Route path="inicio" element={<HomePage />} />
                  <Route path="configuracoes" element={<AppSettingsPage />} />

                  <Route path="financeiro" element={<FinanceLayout />}>
                    <Route index element={<Navigate to="visao-geral" replace />} />
                    <Route path="visao-geral" element={<FinanceiroDashboardPage />} />
                    <Route path="dashboard" element={<Navigate to="/financeiro/visao-geral" replace />} />
                    <Route path="contas" element={<ContasPage />} />
                    <Route path="categorias" element={<CategoriasPage />} />
                    <Route path="transacoes" element={<TransacoesPage />} />
                    <Route path="calendario" element={<CalendarioPage />} />
                    <Route path="cartoes" element={<CartoesPage />} />
                    <Route path="planejamento" element={<Navigate to="/planejamento/objetivos" replace />} />
                    <Route path="configuracoes" element={<ConfiguracoesPage />} />
                  </Route>

                  <Route path="planejamento" element={<FinanceLayout />}>
                    <Route index element={<Navigate to="objetivos" replace />} />
                    <Route path="objetivos" element={<ObjetivosPage />} />
                    <Route path="objetivos/:id" element={<ObjetivoDetailPage />} />
                    <Route path="metas" element={<MetasPage />} />
                  </Route>

                  <Route path="patrimonio">
                    <Route index element={<PatrimonioDashboardPage />} />
                    <Route path="imoveis" element={<AssetListPage kind="property" />} />
                    <Route path="imoveis/:id" element={<AssetDetailPage kind="property" />} />
                    <Route path="veiculos" element={<AssetListPage kind="vehicle" />} />
                    <Route path="veiculos/:id" element={<AssetDetailPage kind="vehicle" />} />
                    <Route path="moveis" element={<AssetListPage kind="household" />} />
                    <Route path="moveis/:id" element={<AssetDetailPage kind="household" />} />
                    <Route path="outros" element={<AssetListPage kind="other" />} />
                    <Route path="outros/:id" element={<AssetDetailPage kind="other" />} />
                  </Route>

                  <Route path="calculadora" element={<Navigate to="/calculadora/decimo-terceiro" replace />} />
                  <Route path="calculadora/decimo-terceiro" element={<DecimoTerceiroPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/financeiro/visao-geral" replace />} />
            </Routes>
          </SidebarProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
