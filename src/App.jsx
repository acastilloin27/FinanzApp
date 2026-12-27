import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from './components/common.jsx'
import Layout from './components/Layout.jsx'
import { useAuth } from './contexts/AuthContext.jsx'

const AuthPage = lazy(() => import('./pages/AuthPage.jsx'))
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'))
const TransactionsPage = lazy(() => import('./pages/TransactionsPage.jsx'))
const BudgetsPage = lazy(() => import('./pages/BudgetsPage.jsx'))
const GoalsPage = lazy(() => import('./pages/GoalsPage.jsx'))
const ReportsPage = lazy(() => import('./pages/ReportsPage.jsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'))

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="app-loading"><Spinner label="Preparando tu espacio..." /></div>
  return user ? children : <Navigate to="/login" replace />
}

function Public({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="app-loading"><Spinner /></div>
  return user ? <Navigate to="/" replace /> : children
}

export default function App() {
  return (
    <Suspense fallback={<div className="app-loading"><Spinner label="Cargando tu espacio..." /></div>}>
    <Routes>
      <Route path="/login" element={<Public><AuthPage mode="login" /></Public>} />
      <Route path="/register" element={<Public><AuthPage mode="register" /></Public>} />
      <Route path="/forgot-password" element={<Public><AuthPage mode="forgot" /></Public>} />
      <Route path="/reset-password" element={<Public><AuthPage mode="reset" /></Public>} />
      <Route path="/" element={<Protected><Layout /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="budgets" element={<BudgetsPage />} />
        <Route path="goals" element={<GoalsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
