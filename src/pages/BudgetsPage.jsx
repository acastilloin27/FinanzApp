import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, CircleDollarSign, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react'
import { api, json } from '../lib/api.js'
import { currentMonth, money } from '../lib/format.js'
import { AddButton, Button, EmptyState, Modal, PageHeader, Spinner } from '../components/common.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'

export default function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth())
  const [budgets, setBudgets] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ categoryId: '', limit: '' })
  const [saving, setSaving] = useState(false)
  const { user } = useAuth()
  const { notify } = useToast()
  const currency = user?.currency || 'CLP'

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [budgetResult, categoryResult] = await Promise.all([
        api(`/budgets?month=${month}`),
        categories.length ? Promise.resolve({ categories }) : api('/categories'),
      ])
      setBudgets(budgetResult.budgets)
      setCategories(categoryResult.categories)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [categories, month, notify])

  useEffect(() => { load() }, [load])

  function openForm(budget = null) {
    setEditing(budget)
    setForm(budget ? { categoryId: budget.categoryId, limit: String(budget.limit) } : {
      categoryId: categories.find((category) => category.type === 'EXPENSE' && !budgets.some((budget) => budget.categoryId === category.id))?.id || '',
      limit: '',
    })
    setModal(true)
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await api('/budgets', json('POST', { categoryId: form.categoryId, limit: Number(form.limit), periodStart: `${month}-01` }))
      notify(editing ? 'Presupuesto actualizado.' : 'Presupuesto creado.')
      setModal(false)
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function remove(budget) {
    if (!window.confirm(`¿Eliminar el presupuesto de ${budget.category.name}?`)) return
    try {
      await api(`/budgets/${budget.id}`, { method: 'DELETE' })
      notify('Presupuesto eliminado.')
      await load()
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  const budgeted = budgets.reduce((sum, item) => sum + item.limit, 0)
  const spent = budgets.reduce((sum, item) => sum + item.spent, 0)
  const available = budgeted - spent
  const availableCategories = categories.filter((category) => category.type === 'EXPENSE' && (editing?.categoryId === category.id || !budgets.some((budget) => budget.categoryId === category.id)))

  return (
    <>
      <PageHeader eyebrow="PLANIFICACIÓN MENSUAL" title="Presupuestos" subtitle="Dale intención a tus gastos y mantén el control." action={<AddButton disabled={!categories.length || availableCategories.length === 0} onClick={() => openForm()}>Nuevo presupuesto</AddButton>} />
      <div className="month-toolbar"><label className="month-select"><span>Mes de planificación</span><input aria-label="Mes de presupuesto" type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label><span className="period-hint">Los gastos se calculan automáticamente desde tus movimientos.</span></div>
      {loading ? <div className="panel loading-panel"><Spinner label="Calculando tus presupuestos..." /></div> : (
        <>
          <section className="budget-summary-grid">
            <article className="panel budget-summary-card"><span className="summary-icon summary-blue"><CircleDollarSign size={19} /></span><span className="summary-label">Total presupuestado</span><strong>{money(budgeted, currency)}</strong><span className="summary-note">En {budgets.length} {budgets.length === 1 ? 'categoría' : 'categorías'}</span></article>
            <article className="panel budget-summary-card"><span className="summary-icon summary-orange"><AlertTriangle size={19} /></span><span className="summary-label">Total gastado</span><strong>{money(spent, currency)}</strong><span className="summary-note">{budgeted ? `${Math.round(spent / budgeted * 100)}% del total` : 'Aún sin actividad'}</span></article>
            <article className="panel budget-summary-card"><span className={`summary-icon ${available < 0 ? 'summary-red' : 'summary-green'}`}><Check size={19} /></span><span className="summary-label">Disponible</span><strong className={available < 0 ? 'text-expense' : ''}>{money(available, currency)}</strong><span className="summary-note">De tu presupuesto mensual</span></article>
          </section>
          {budgets.length ? <section className="budget-list">{budgets.map((budget, index) => (
            <article className="panel budget-card" key={budget.id}>
              <div className="budget-card-top"><span className={`budget-category-icon budget-icon-${index % 5}`}><CircleDollarSign size={19} /></span><div className="budget-category-title"><h3>{budget.category.name}</h3><span>{budget.status === 'exceeded' ? <><ShieldAlert size={14} /> Límite superado</> : budget.status === 'warning' ? <><AlertTriangle size={14} /> Cerca del límite</> : <><Check size={14} /> En buen camino</>}</span></div><div className="budget-actions"><button className="icon-button" aria-label={`Editar ${budget.category.name}`} onClick={() => openForm(budget)}><Pencil size={16} /></button><button className="icon-button danger-icon" aria-label={`Eliminar ${budget.category.name}`} onClick={() => remove(budget)}><Trash2 size={16} /></button></div></div>
              <div className="budget-figures"><span><strong>{money(budget.spent, currency)}</strong> gastados</span><span>de <strong>{money(budget.limit, currency)}</strong></span></div>
              <div className="progress-track"><div className={`progress-fill ${budget.status === 'exceeded' ? 'progress-danger' : budget.status === 'warning' ? 'progress-warning' : ''}`} style={{ width: `${Math.min(100, budget.progress)}%` }} /></div>
              <div className="budget-bottom"><span>{budget.status === 'exceeded' ? `Excedido por ${money(Math.abs(budget.remaining), currency)}` : `${money(budget.remaining, currency)} disponibles`}</span><strong className={budget.progress >= 80 ? 'text-expense' : ''}>{budget.progress}%</strong></div>
            </article>
          ))}</section> : <section className="panel"><EmptyState icon={CircleDollarSign} title="Tu plan comienza aquí" description="Define límites para las categorías en las que quieres llevar un control mensual." action={<AddButton onClick={() => openForm()}>Crear primer presupuesto</AddButton>} /></section>}
          <div className="budget-notice"><AlertTriangle size={17} /><p>Te avisaremos cuando alcances el <strong>80%</strong> de un presupuesto o superes su límite.</p></div>
        </>
      )}
      {modal && <Modal title={editing ? `Editar ${editing.category.name}` : 'Nuevo presupuesto'} onClose={() => setModal(false)}>
        <form className="form-stack" onSubmit={submit}>
          <label>Categoría<select value={form.categoryId} onChange={(event) => setForm((previous) => ({ ...previous, categoryId: event.target.value }))} required><option value="">Selecciona una categoría</option>{availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Límite mensual ({currency})<input type="number" min="0.01" max="999999999999" step={currency === 'CLP' ? '1' : '0.01'} placeholder="Ej. 150000" value={form.limit} onChange={(event) => setForm((previous) => ({ ...previous, limit: event.target.value }))} required /></label>
          <div className="budget-period-note">Este presupuesto corresponde a <strong>{month}</strong>. El gasto se obtiene de tus movimientos de la categoría.</div>
          <div className="modal-actions"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button disabled={saving || !form.categoryId}>{saving ? 'Guardando...' : 'Guardar presupuesto'}</Button></div>
        </form>
      </Modal>}
    </>
  )
}
