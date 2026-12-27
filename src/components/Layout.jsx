import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight, BarChart3, Bell, ChevronDown, CircleHelp, CreditCard, LayoutDashboard,
  LogOut, Menu, PiggyBank, Settings, Wallet, X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'
import { money } from '../lib/format.js'

const navigation = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Movimientos', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Presupuestos', icon: CreditCard },
  { to: '/goals', label: 'Metas de ahorro', icon: PiggyBank },
  { to: '/reports', label: 'Reportes', icon: BarChart3 },
]

function UserAvatar({ user, small = false }) {
  return (
    <div className={`avatar ${small ? 'avatar-small' : ''}`}>
      {user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user?.name?.charAt(0)?.toUpperCase() || 'U'}
    </div>
  )
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const { user, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await logout()
      navigate('/login')
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  return (
    <div className="app-shell">
      {menuOpen && <button className="mobile-scrim" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <span className="brand-mark"><Wallet size={21} strokeWidth={2.4} /></span>
          <span className="brand-name">finanz<span>app</span></span>
          <button className="icon-button sidebar-close" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)}><X size={19} /></button>
        </div>
        <div className="workspace-label">TU ESPACIO</div>
        <nav className="side-nav" aria-label="Navegación principal">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-tip">
          <div className="tip-icon"><CircleHelp size={17} /></div>
          <strong>Un paso a la vez</strong>
          <p>Pequeños hábitos crean una vida financiera más tranquila.</p>
        </div>
        <NavLink to="/settings" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link settings-link ${isActive ? 'nav-active' : ''}`}>
          <Settings size={19} strokeWidth={1.8} /><span>Configuración</span>
        </NavLink>
        <div className="sidebar-footer">
          <UserAvatar user={user} />
          <div className="profile-info"><strong>{user?.name}</strong><span>{user?.email}</span></div>
          <button className="icon-button logout-button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={handleLogout}><LogOut size={17} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" aria-label="Abrir menú" onClick={() => setMenuOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Finanzas personales</span><span className="breadcrumb-dot">/</span><strong>Mi espacio</strong></div>
          <div className="topbar-actions">
            <span className="currency-chip">{user?.currency || 'CLP'} <ChevronDown size={13} /></span>
            <button className="icon-button notification-button" aria-label="Notificaciones"><Bell size={19} /><i /></button>
            <div className="topbar-user"><UserAvatar user={user} small /><span>{user?.name?.split(' ')[0]}</span></div>
          </div>
        </header>
        <div className="content-area"><Outlet /></div>
        <footer className="app-footer"><span>© {new Date().getFullYear()} FinanzApp</span><span>Tu tranquilidad financiera empieza hoy</span><span>{money(0, user?.currency)}</span></footer>
      </main>
    </div>
  )
}
