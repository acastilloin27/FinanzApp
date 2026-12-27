import { useCallback, useEffect, useState } from 'react'
import { Eye, Filter, Pencil, Plus, Search, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react'
import { api, json } from '../lib/api.js'
import { money, shortDate } from '../lib/format.js'
import { AddButton, Button, EmptyState, Modal, PageHeader, Spinner } from '../components/common.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'

const today = () => new Date().toISOString().slice(0, 10)
const blankForm = () => ({ type: 'EXPENSE', amount: '', categoryId: '', date: today(), description: '' })

export default function TransactionsPage() {
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [filters, setFilters] = useState({ type: '', categoryId: '', from: '', to: '', search: '' })
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(blankForm)
  const [saving, setSaving] = useState(false)
  const { user } = useAuth()
  const { notify } = useToast()
  const pageSize = 15
  const visibleCategories = categories.filter((category) => category.type === form.type)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value))
    try {
      const [result, categoryResult] = await Promise.all([
        api(`/transactions?${params}`),
        categories.length ? Promise.resolve({ categories }) : api('/categories'),
      ])
      setItems(result.transactions)
      setTotal(result.total)
      setCategories(categoryResult.categories)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [categories, filters, notify, page])

  useEffect(() => { load() }, [load])

  function startNew() {
    const initial = blankForm()
    const first = categories.find((category) => category.type === initial.type)
    setForm({ ...initial, categoryId: first?.id || '' })
    setModal({ mode: 'create' })
  }

  function startEdit(item) {
    setForm({
      type: item.type,
      amount: String(item.amount),
      categoryId: item.categoryId,
      date: item.date,
      description: item.description || '',
    })
    setModal({ mode: 'edit', item })
  }

  async function showDetail(item) {
    try {
      const result = await api(`/transactions/${item.id}`)
      setModal({ mode: 'detail', item: result.transaction })
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = { ...form, amount: Number(form.amount), description: form.description.trim() || null }
      const isEdit = modal.mode === 'edit'
      await api(isEdit ? `/transactions/${modal.item.id}` : '/transactions', json(isEdit ? 'PUT' : 'POST', payload))
      notify(isEdit ? 'Movimiento actualizado.' : 'Movimiento registrado.')
      setModal(null)
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function remove(item) {
    if (!window.confirm(`¿Eliminar "${item.description || item.category.name}"? Esta acción no se puede deshacer.`)) return
    try {
      await api(`/transactions/${item.id}`, { method: 'DELETE' })
      notify('Movimiento eliminado.')
      await load()
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  function changeType(type) {
    setForm((previous) => ({
      ...previous,
      type,
      categoryId: categories.find((category) => category.type === type)?.id || '',
    }))
  }

  return (
    <>
      <PageHeader eyebrow="ACTIVIDAD FINANCIERA" title="Tus movimientos" subtitle="Registra y organiza cada ingreso y gasto." action={<AddButton onClick={startNew}>Nuevo movimiento</AddButton>} />
      <section className="panel transactions-page-panel">
        <div className="filter-toolbar">
          <label className="search-field"><Search size={17} /><input aria-label="Buscar movimiento" placeholder="Buscar descripción..." value={filters.search} onChange={(event) => { setPage(1); setFilters((previous) => ({ ...previous, search: event.target.value })) }} /><Filter size={15} className="filter-indicator" /></label>
          <select aria-label="Tipo de movimiento" value={filters.type} onChange={(event) => { setPage(1); setFilters((previous) => ({ ...previous, type: event.target.value })) }}><option value="">Todos los tipos</option><option value="INCOME">Ingresos</option><option value="EXPENSE">Gastos</option></select>
          <select aria-label="Categoría" value={filters.categoryId} onChange={(event) => { setPage(1); setFilters((previous) => ({ ...previous, categoryId: event.target.value })) }}><option value="">Todas las categorías</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.type === 'INCOME' ? 'Ingreso' : 'Gasto'}</option>)}</select>
          <label className="date-filter"><span>Desde</span><input aria-label="Fecha desde" type="date" value={filters.from} onChange={(event) => { setPage(1); setFilters((previous) => ({ ...previous, from: event.target.value })) }} /></label>
          <label className="date-filter"><span>Hasta</span><input aria-label="Fecha hasta" type="date" value={filters.to} onChange={(event) => { setPage(1); setFilters((previous) => ({ ...previous, to: event.target.value })) }} /></label>
          {(filters.type || filters.categoryId || filters.from || filters.to || filters.search) && <button className="icon-button clear-filters" aria-label="Limpiar filtros" onClick={() => { setPage(1); setFilters({ type: '', categoryId: '', from: '', to: '', search: '' }) }}><X size={16} /></button>}
        </div>
        {loading ? <div className="table-loading"><Spinner label="Cargando movimientos..." /></div> : items.length ? (
          <>
            <div className="table-scroll"><table className="data-table"><thead><tr><th>Movimiento</th><th>Tipo</th><th>Categoría</th><th>Fecha</th><th className="align-right">Monto</th><th className="actions-heading">Acciones</th></tr></thead>
              <tbody>{items.map((item) => <tr key={item.id}>
                <td><span className={`transaction-symbol ${item.type === 'INCOME' ? 'symbol-income' : 'symbol-expense'}`}>{item.type === 'INCOME' ? <TrendingDown size={16} /> : <TrendingUp size={16} />}</span><span className="transaction-name">{item.description || item.category.name}</span></td>
                <td><span className={`type-pill ${item.type === 'INCOME' ? 'pill-income' : 'pill-expense'}`}>{item.type === 'INCOME' ? 'Ingreso' : 'Gasto'}</span></td>
                <td><span className="category-tag">{item.category.name}</span></td><td>{shortDate(item.date)}</td>
                <td className={`align-right amount-cell ${item.type === 'INCOME' ? 'text-income' : ''}`}>{item.type === 'INCOME' ? '+' : '−'}{money(item.amount, user?.currency)}</td>
                <td className="row-actions"><button className="icon-button" aria-label="Ver detalles" title="Ver detalles" onClick={() => showDetail(item)}><Eye size={16} /></button><button className="icon-button" aria-label="Editar movimiento" title="Editar" onClick={() => startEdit(item)}><Pencil size={16} /></button><button className="icon-button danger-icon" aria-label="Eliminar movimiento" title="Eliminar" onClick={() => remove(item)}><Trash2 size={16} /></button></td>
              </tr>)}</tbody>
            </table></div>
            <div className="pagination"><span>{total} {total === 1 ? 'movimiento' : 'movimientos'}</span><div><Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Anterior</Button><span>Página {page} de {Math.max(1, Math.ceil(total / pageSize))}</span><Button variant="secondary" disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></div></div>
          </>
        ) : <EmptyState icon={Plus} title="Aún no hay movimientos" description="Prueba cambiar los filtros o registra tu primer ingreso o gasto." action={<AddButton onClick={startNew}>Registrar movimiento</AddButton>} />}
      </section>
      {modal?.mode === 'detail' && <Modal title="Detalle del movimiento" onClose={() => setModal(null)}><div className="detail-card"><span className={`detail-amount ${modal.item.type === 'INCOME' ? 'text-income' : 'text-expense'}`}>{modal.item.type === 'INCOME' ? '+' : '−'}{money(modal.item.amount, user?.currency)}</span><span className={`type-pill ${modal.item.type === 'INCOME' ? 'pill-income' : 'pill-expense'}`}>{modal.item.type === 'INCOME' ? 'Ingreso' : 'Gasto'}</span></div><dl className="detail-list"><div><dt>Descripción</dt><dd>{modal.item.description || 'Sin descripción'}</dd></div><div><dt>Categoría</dt><dd>{modal.item.category.name}</dd></div><div><dt>Fecha</dt><dd>{shortDate(modal.item.date)}</dd></div></dl><div className="modal-actions"><Button variant="secondary" onClick={() => setModal(null)}>Cerrar</Button><Button onClick={() => startEdit(modal.item)}><Pencil size={15} />Editar</Button></div></Modal>}
      {(modal?.mode === 'create' || modal?.mode === 'edit') && <Modal title={modal.mode === 'edit' ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={() => setModal(null)}>
        <form className="form-stack" onSubmit={submit}>
          <label>Tipo de movimiento<select value={form.type} onChange={(event) => changeType(event.target.value)}><option value="EXPENSE">Gasto</option><option value="INCOME">Ingreso</option></select></label>
          <label>Monto ({user?.currency || 'CLP'})<input type="number" min="0.01" max="999999999999" step={user?.currency === 'CLP' ? '1' : '0.01'} placeholder="0" value={form.amount} onChange={(event) => setForm((previous) => ({ ...previous, amount: event.target.value }))} required /></label>
          <label>Categoría<select value={form.categoryId} onChange={(event) => setForm((previous) => ({ ...previous, categoryId: event.target.value }))} required><option value="">Selecciona una categoría</option>{visibleCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Fecha<input type="date" value={form.date} onChange={(event) => setForm((previous) => ({ ...previous, date: event.target.value }))} required /></label>
          <label>Descripción <span className="optional-label">opcional</span><input maxLength="240" placeholder="¿En qué consistió?" value={form.description} onChange={(event) => setForm((previous) => ({ ...previous, description: event.target.value }))} /></label>
          <div className="modal-actions"><Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button disabled={saving || !form.categoryId}>{saving ? 'Guardando...' : 'Guardar movimiento'}</Button></div>
        </form>
      </Modal>}
    </>
  )
}
