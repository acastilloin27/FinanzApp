import { useEffect, useState } from 'react'
import { Check, KeyRound, Moon, Save, Sun, UserRound, Wallet } from 'lucide-react'
import { api, json } from '../lib/api.js'
import { Button, PageHeader } from '../components/common.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'

const defaults = { name: '', email: '', currency: 'CLP', theme: 'light', avatarUrl: '', currentPassword: '' }

export default function SettingsPage() {
  const { user, updateUser } = useAuth()
  const { notify } = useToast()
  const [form, setForm] = useState(defaults)
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [saving, setSaving] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    if (user) setForm({ ...defaults, name: user.name, email: user.email, currency: user.currency, theme: user.theme, avatarUrl: user.avatarUrl || '' })
  }, [user])

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const { currentPassword, ...profile } = form
      const result = await api('/profile', json('PATCH', {
        ...profile,
        avatarUrl: form.avatarUrl || null,
        ...(currentPassword ? { currentPassword } : {}),
      }))
      updateUser(result.user)
      setForm((previous) => ({ ...previous, currentPassword: '' }))
      notify('Tu perfil se actualizó.')
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    if (password.newPassword !== password.confirmPassword) {
      notify('Las contraseñas nuevas no coinciden.', 'error')
      return
    }
    setSavingPassword(true)
    try {
      const result = await api('/auth/password', json('PATCH', { currentPassword: password.currentPassword, newPassword: password.newPassword }))
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' })
      await api('/auth/logout', { method: 'POST' })
      updateUser(null)
      notify(result.message)
      window.location.assign('/login')
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="TU CUENTA, A TU MANERA" title="Configuración" subtitle="Administra tu perfil, seguridad y preferencias." />
      <div className="settings-grid">
        <div className="settings-main">
          <section className="panel settings-panel">
            <div className="settings-section-title"><span className="settings-icon"><UserRound size={18} /></span><div><h2>Información personal</h2><p>Actualiza los datos asociados a tu cuenta.</p></div></div>
            <form className="form-stack settings-form" onSubmit={saveProfile}>
              <div className="profile-preview"><div className="avatar profile-avatar">{form.avatarUrl ? <img src={form.avatarUrl} alt="Foto de perfil" /> : form.name.charAt(0).toUpperCase()}</div><div><strong>Tu perfil</strong><p>Una imagen externa puede tardar en cargar.</p></div></div>
              <label>Nombre completo<input maxLength="80" value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} required /></label>
              <label>Correo electrónico<input type="email" maxLength="254" value={form.email} onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))} required /></label>
              {form.email !== user?.email && <label>Contraseña actual <span className="optional-label">para confirmar el cambio de correo</span><input type="password" autoComplete="current-password" value={form.currentPassword} onChange={(event) => setForm((previous) => ({ ...previous, currentPassword: event.target.value }))} required /></label>}
              <label>Foto de perfil <span className="optional-label">URL opcional</span><input type="url" maxLength="2048" placeholder="https://..." value={form.avatarUrl} onChange={(event) => setForm((previous) => ({ ...previous, avatarUrl: event.target.value }))} /></label>
              <label>Moneda principal<select value={form.currency} onChange={(event) => setForm((previous) => ({ ...previous, currency: event.target.value }))}><option value="CLP">Peso chileno (CLP)</option><option value="USD">Dólar estadounidense (USD)</option><option value="EUR">Euro (EUR)</option><option value="ARS">Peso argentino (ARS)</option><option value="MXN">Peso mexicano (MXN)</option><option value="COP">Peso colombiano (COP)</option><option value="PEN">Sol peruano (PEN)</option></select></label>
                <p className="theme-save-note">Cambiar la moneda modifica el formato mostrado; no convierte importes históricos.</p>
              <div className="settings-actions"><Button disabled={saving}><Save size={16} />{saving ? 'Guardando...' : 'Guardar cambios'}</Button></div>
            </form>
          </section>
          <section className="panel settings-panel">
            <div className="settings-section-title"><span className="settings-icon"><KeyRound size={18} /></span><div><h2>Seguridad</h2><p>Elige una contraseña única para proteger tu cuenta.</p></div></div>
            <form className="form-stack settings-form" onSubmit={savePassword}>
              <label>Contraseña actual<input type="password" autoComplete="current-password" minLength="1" maxLength="72" value={password.currentPassword} onChange={(event) => setPassword((previous) => ({ ...previous, currentPassword: event.target.value }))} required /></label>
              <label>Nueva contraseña<input type="password" autoComplete="new-password" minLength="8" maxLength="72" placeholder="Al menos 8 caracteres" value={password.newPassword} onChange={(event) => setPassword((previous) => ({ ...previous, newPassword: event.target.value }))} required /></label>
              <label>Confirmar nueva contraseña<input type="password" autoComplete="new-password" minLength="8" maxLength="72" value={password.confirmPassword} onChange={(event) => setPassword((previous) => ({ ...previous, confirmPassword: event.target.value }))} required /></label>
              <div className="settings-actions"><Button variant="secondary" disabled={savingPassword}><Check size={16} />{savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}</Button></div>
            </form>
          </section>
        </div>
        <aside className="settings-aside">
          <section className="panel settings-panel">
            <div className="settings-section-title"><span className="settings-icon"><Sun size={18} /></span><div><h2>Apariencia</h2><p>Adapta tu espacio a tu estilo.</p></div></div>
            <div className="theme-options">
              <button className={`theme-option ${form.theme === 'light' ? 'theme-selected' : ''}`} onClick={() => setForm((previous) => ({ ...previous, theme: 'light' }))}><span className="theme-preview theme-preview-light"><Sun size={18} /></span><span>Claro</span>{form.theme === 'light' && <Check size={16} />}</button>
              <button className={`theme-option ${form.theme === 'dark' ? 'theme-selected' : ''}`} onClick={() => setForm((previous) => ({ ...previous, theme: 'dark' }))}><span className="theme-preview theme-preview-dark"><Moon size={18} /></span><span>Oscuro</span>{form.theme === 'dark' && <Check size={16} />}</button>
            </div>
            <p className="theme-save-note">Guarda los cambios para aplicar el tema a todos tus dispositivos.</p>
          </section>
          <section className="settings-security-card"><span><Wallet size={19} /></span><h3>Tu tranquilidad primero</h3><p>Tu contraseña se cifra y tus datos financieros solo están disponibles para ti.</p><div><KeyRound size={14} /> Conexión segura con cookies protegidas</div></section>
        </aside>
      </div>
    </>
  )
}
