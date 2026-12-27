import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Flag, MoreHorizontal, Pencil, PiggyBank, Plus, Target, Trash2 } from 'lucide-react'
import { api, json } from '../lib/api.js'
import { money, shortDate } from '../lib/format.js'
import { AddButton, Button, EmptyState, Modal, PageHeader, Spinner } from '../components/common.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'

const emptyForm = { name: '', description: '', targetAmount: '', currentAmount: '0', deadline: '' }

export default function GoalsPage() {
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const { user } = useAuth()
  const { notify } = useToast()
  const currency = user?.currency || 'CLP'

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api('/goals')
      setGoals(result.goals)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])
  useEffect(() => { load() }, [load])

  function openForm(goal) {
    setEditing(goal || null)
    setForm(goal ? {
      name: goal.name,
      description: goal.description || '',
      targetAmount: String(goal.targetAmount),
      currentAmount: String(goal.currentAmount),
      deadline: goal.deadline || '',
    } : emptyForm)
    setModal(true)
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...form,
        targetAmount: Number(form.targetAmount),
        currentAmount: Number(form.currentAmount),
        deadline: form.deadline || null,
      }
      const isEdit = Boolean(editing)
      await api(isEdit ? `/goals/${editing.id}` : '/goals', json(isEdit ? 'PUT' : 'POST', payload))
      notify(isEdit ? 'Meta actualizada.' : 'Meta creada.')
      setModal(false)
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function remove(goal) {
    if (!window.confirm(`¿Eliminar la meta "${goal.name}"?`)) return
    try {
      await api(`/goals/${goal.id}`, { method: 'DELETE' })
      notify('Meta eliminada.')
      await load()
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  return (
    <>
      <PageHeader eyebrow="FUTURO CON INTENCIÓN" title="Metas de ahorro" subtitle="Convierte tus planes en objetivos alcanzables." action={<AddButton onClick={() => openForm()}>Nueva meta</AddButton>} />
      <div className="goals-intro panel"><span className="goal-intro-icon"><Target size={23} /></span><div><strong>Cada avance cuenta.</strong><p>Actualiza tu ahorro acumulado para ver cuánto te falta para llegar a tu meta.</p></div><span className="goals-count">{goals.length} {goals.length === 1 ? 'meta' : 'metas'}</span></div>
      {loading ? <div className="panel loading-panel"><Spinner label="Cargando tus metas..." /></div> : goals.length ? (
        <section className="goals-grid">{goals.map((goal, index) => {
          const percent = goal.targetAmount ? Math.min(100, Math.round(goal.currentAmount / goal.targetAmount * 100)) : 0
          const complete = percent >= 100
          return <article className="panel goal-card" key={goal.id}>
            <div className="goal-card-header"><span className={`goal-icon goal-icon-${index % 4}`}>{index % 4 === 0 ? <PiggyBank size={20} /> : index % 4 === 1 ? <Flag size={20} /> : <Target size={20} />}</span><div className="goal-menu"><button className="icon-button" aria-label={`Editar meta ${goal.name}`} onClick={() => openForm(goal)}><Pencil size={16} /></button><button className="icon-button danger-icon" aria-label={`Eliminar meta ${goal.name}`} onClick={() => remove(goal)}><Trash2 size={16} /></button></div></div>
            <h3>{goal.name}</h3><p className="goal-description">{goal.description || 'Un objetivo personal, paso a paso.'}</p>
            <div className="goal-amounts"><strong>{money(goal.currentAmount, currency)}</strong><span>de {money(goal.targetAmount, currency)}</span></div>
            <div className="progress-track goal-progress"><div className="progress-fill" style={{ width: `${percent}%` }} /></div>
            <div className="goal-card-bottom"><span className={complete ? 'goal-complete' : ''}>{complete ? '¡Meta alcanzada!' : `${percent}% completado`}</span><span>{money(Math.max(0, goal.targetAmount - goal.currentAmount), currency)} por ahorrar</span></div>
            <div className="goal-deadline"><CalendarDays size={15} /><span>{goal.deadline ? `Fecha objetivo: ${shortDate(goal.deadline)}` : 'Sin fecha límite'}</span><button className="icon-button goal-edit-shortcut" aria-label="Actualizar progreso" title="Actualizar progreso" onClick={() => openForm(goal)}><MoreHorizontal size={18} /></button></div>
          </article>
        })}</section>
      ) : <section className="panel"><EmptyState icon={Target} title="¿Qué te gustaría lograr?" description="Ahorro para un viaje, un fondo de emergencia o cualquier plan que te ilusione." action={<AddButton onClick={() => openForm()}>Crear mi primera meta</AddButton>} /></section>}
      {modal && <Modal title={editing ? 'Editar meta de ahorro' : 'Crear meta de ahorro'} onClose={() => setModal(false)}>
        <form className="form-stack" onSubmit={submit}>
          <label>Nombre de la meta<input maxLength="80" placeholder="Ej. Viaje al sur" value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} required /></label>
          <label>Descripción <span className="optional-label">opcional</span><input maxLength="240" placeholder="¿Por qué es importante para ti?" value={form.description} onChange={(event) => setForm((previous) => ({ ...previous, description: event.target.value }))} /></label>
          <label>Monto objetivo ({currency})<input type="number" min="0.01" max="999999999999" step={currency === 'CLP' ? '1' : '0.01'} value={form.targetAmount} onChange={(event) => setForm((previous) => ({ ...previous, targetAmount: event.target.value }))} required /></label>
          <label>Ya tengo ahorrado ({currency})<input type="number" min="0" max="999999999999" step={currency === 'CLP' ? '1' : '0.01'} value={form.currentAmount} onChange={(event) => setForm((previous) => ({ ...previous, currentAmount: event.target.value }))} required /></label>
          <label>Fecha objetivo <span className="optional-label">opcional</span><input type="date" value={form.deadline} onChange={(event) => setForm((previous) => ({ ...previous, deadline: event.target.value }))} /></label>
          <div className="modal-actions"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button disabled={saving}>{saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear meta'}</Button></div>
        </form>
      </Modal>}
    </>
  )
}
