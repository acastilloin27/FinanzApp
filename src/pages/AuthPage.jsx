import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck, Wallet } from 'lucide-react'
import { api, json } from '../lib/api.js'
import { useAuth } from '../contexts/AuthContext.jsx'

const copy = {
  login: { title: 'Qué bueno verte', subtitle: 'Inicia sesión para continuar cuidando tus finanzas.' },
  register: { title: 'Empieza con claridad', subtitle: 'Crea tu espacio personal. Tus datos siempre son privados.' },
  forgot: { title: 'Recupera tu acceso', subtitle: 'Te enviaremos un enlace seguro para restablecer tu contraseña.' },
  reset: { title: 'Elige una nueva clave', subtitle: 'Usa una contraseña de al menos 8 caracteres.' },
}

export default function AuthPage({ mode }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [searchParams] = useSearchParams()
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const isFormMode = mode === 'login' || mode === 'register'

  function update(event) {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password })
        navigate('/')
      } else if (mode === 'register') {
        if (form.password !== form.confirmPassword) throw new Error('Las contraseñas no coinciden.')
        await register({ name: form.name, email: form.email, password: form.password })
        navigate('/')
      } else if (mode === 'forgot') {
        const result = await api('/auth/forgot-password', json('POST', { email: form.email }))
        setNotice(result.message)
      } else {
        if (form.password !== form.confirmPassword) throw new Error('Las contraseñas no coinciden.')
        const result = await api('/auth/reset-password', json('POST', { token: searchParams.get('token') || '', password: form.password }))
        setNotice(result.message)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const { title, subtitle } = copy[mode]
  return (
    <main className="auth-shell">
      <section className="auth-visual">
        <div className="auth-brand"><span className="brand-mark"><Wallet size={21} /></span><span className="brand-name">finanz<span>app</span></span></div>
        <div className="auth-visual-content">
          <span className="auth-kicker"><ShieldCheck size={15} /> FINANZAS CON INTENCIÓN</span>
          <h1>Tu dinero,<br />con <em>dirección.</em></h1>
          <p>Una mirada clara a tus finanzas te ayuda a tomar decisiones con confianza. Empieza hoy, a tu ritmo.</p>
          <div className="auth-visual-footer"><span className="visual-line" /><span>Simple, privado y siempre tuyo.</span></div>
        </div>
        <div className="auth-decoration auth-decoration-one" /><div className="auth-decoration auth-decoration-two" />
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><span className="brand-mark"><Wallet size={20} /></span><span className="brand-name">finanz<span>app</span></span></div>
          <p className="eyebrow">TU BIENESTAR FINANCIERO</p>
          <h2>{title}</h2><p className="auth-subtitle">{subtitle}</p>
          {error && <div className="form-alert form-alert-error" role="alert">{error}</div>}
          {notice && <div className="form-alert form-alert-success" role="status">{notice}</div>}
          {!notice || isFormMode ? (
            <form className="form-stack auth-form" onSubmit={submit}>
              {mode === 'register' && <label>Nombre completo<input name="name" autoComplete="name" value={form.name} onChange={update} minLength="2" maxLength="80" placeholder="¿Cómo te llamas?" required /></label>}
              {(isFormMode || mode === 'forgot') && <label>Correo electrónico<input name="email" type="email" autoComplete="email" value={form.email} onChange={update} placeholder="tu@correo.com" required /></label>}
              {(isFormMode || mode === 'reset') && (
                <>
                  <label>Contraseña<div className="password-input"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={update} minLength="8" maxLength="72" placeholder="Mínimo 8 caracteres" required /><button type="button" className="icon-button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
                  {mode !== 'login' && <label>Repite tu contraseña<input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.confirmPassword} onChange={update} minLength="8" maxLength="72" placeholder="Vuelve a escribirla" required /></label>}
                </>
              )}
              {mode === 'login' && <div className="forgot-row"><span>Tu información está protegida</span><Link to="/forgot-password">¿Olvidaste tu clave?</Link></div>}
              <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Un momento...' : mode === 'login' ? 'Iniciar sesión' : mode === 'register' ? 'Crear mi cuenta' : mode === 'forgot' ? 'Enviar instrucciones' : 'Actualizar contraseña'}<ArrowRight size={17} /></button>
            </form>
          ) : null}
          {mode === 'login' && <p className="auth-switch">¿Aún no tienes cuenta? <Link to="/register">Crea una gratis</Link></p>}
          {mode === 'register' && <p className="auth-switch">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>}
          {(mode === 'forgot' || mode === 'reset') && <Link className="back-link" to="/login"><ArrowLeft size={16} /> Volver a iniciar sesión</Link>}
          <p className="auth-privacy"><ShieldCheck size={14} /> Tus datos financieros son privados y personales.</p>
        </div>
      </section>
    </main>
  )
}
