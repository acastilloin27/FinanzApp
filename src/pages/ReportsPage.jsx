import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, Download, FileSpreadsheet, TrendingDown, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../lib/api.js'
import { currentMonth, money } from '../lib/format.js'
import { PageHeader, Spinner } from '../components/common.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'

function escapeCsv(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`
}

export default function ReportsPage() {
  const now = currentMonth()
  const [period, setPeriod] = useState('month')
  const [month, setMonth] = useState(now)
  const [year, setYear] = useState(now.slice(0, 4))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const { notify } = useToast()
  const currency = user?.currency || 'CLP'

  const load = useCallback(async () => {
    setLoading(true)
    const selectedYear = period === 'month' ? month.slice(0, 4) : year
    const selectedMonth = period === 'month' ? month.slice(5, 7) : ''
    const params = new URLSearchParams({ period, year: selectedYear })
    if (selectedMonth) params.set('month', selectedMonth)
    try {
      setData(await api(`/reports?${params}`))
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [month, notify, period, year])

  useEffect(() => { load() }, [load])

  const chartData = useMemo(() => {
    if (!data) return []
    const monthMap = new Map()
    for (const transaction of data.transactions) {
      const key = transaction.date.slice(0, 7)
      if (!monthMap.has(key)) monthMap.set(key, { month: key, income: 0, expenses: 0 })
      const row = monthMap.get(key)
      row[transaction.type === 'INCOME' ? 'income' : 'expenses'] += transaction.amount
    }
    if (period === 'month') {
      const key = data.period.month
      const currentKey = `${data.period.year}-${String(key).padStart(2, '0')}`
      return [{ month: currentKey, label: new Intl.DateTimeFormat('es-CL', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(data.period.year, key - 1, 1))), income: data.totals.income, expenses: data.totals.expenses }]
    }
    return Array.from({ length: 12 }, (_, index) => {
      const key = `${data.period.year}-${String(index + 1).padStart(2, '0')}`
      const row = monthMap.get(key) || { income: 0, expenses: 0 }
      return { month: key, label: new Intl.DateTimeFormat('es-CL', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(data.period.year, index, 1))), ...row }
    })
  }, [data, period])

  const categoryTotals = useMemo(() => {
    if (!data) return []
    const totals = new Map()
    for (const transaction of data.transactions.filter((item) => item.type === 'EXPENSE')) {
      totals.set(transaction.category.name, (totals.get(transaction.category.name) || 0) + transaction.amount)
    }
    return [...totals.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)
  }, [data])

  function exportCsv() {
    if (!data?.transactions.length) {
      notify('No hay movimientos en este período para exportar.', 'error')
      return
    }
    const rows = [
      ['Fecha', 'Tipo', 'Categoría', 'Descripción', `Monto (${currency})`],
      ...data.transactions.map((item) => [
        item.date,
        item.type === 'INCOME' ? 'Ingreso' : 'Gasto',
        item.category.name,
        item.description || '',
        item.amount,
      ]),
    ]
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(';')).join('\r\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `finanzapp-reporte-${period === 'month' ? month : year}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <PageHeader eyebrow="TUS NÚMEROS, CON CONTEXTO" title="Reportes" subtitle="Entiende tus hábitos financieros y mira cómo evolucionan." action={<button className="button button-secondary" onClick={exportCsv}><Download size={17} />Exportar CSV</button>} />
      <section className="panel report-controls">
        <div className="segmented-control" role="group" aria-label="Período del reporte"><button className={period === 'month' ? 'segment-active' : ''} onClick={() => setPeriod('month')}>Mensual</button><button className={period === 'year' ? 'segment-active' : ''} onClick={() => setPeriod('year')}>Anual</button></div>
        {period === 'month' ? <label className="month-select"><span>Período</span><input type="month" aria-label="Mes del reporte" value={month} onChange={(event) => setMonth(event.target.value)} /></label> : <label className="month-select"><span>Año</span><select aria-label="Año del reporte" value={year} onChange={(event) => setYear(event.target.value)}>{Array.from({ length: 8 }, (_, index) => String(Number(now.slice(0, 4)) - index)).map((item) => <option key={item}>{item}</option>)}</select></label>}
      </section>
      {loading && !data ? <div className="panel loading-panel"><Spinner label="Preparando tu reporte..." /></div> : data && (
        <>
          <section className="report-totals">
            <article className="panel report-total-card"><span className="report-total-icon report-income-icon"><TrendingUp size={18} /></span><span>Ingresos</span><strong className="text-income">{money(data.totals.income, currency)}</strong><small>En el período seleccionado</small></article>
            <article className="panel report-total-card"><span className="report-total-icon report-expense-icon"><TrendingDown size={18} /></span><span>Gastos</span><strong className="text-expense">{money(data.totals.expenses, currency)}</strong><small>En el período seleccionado</small></article>
            <article className="panel report-total-card"><span className="report-total-icon report-balance-icon"><BarChart3 size={18} /></span><span>Balance neto</span><strong className={data.totals.balance >= 0 ? 'text-income' : 'text-expense'}>{money(data.totals.balance, currency)}</strong><small>Ingresos menos gastos</small></article>
          </section>
          <section className="reports-grid">
            <article className="panel report-chart-panel"><div className="panel-heading"><div><h2>Ingresos y gastos</h2><p>{period === 'year' ? `Comparación mensual · ${year}` : 'Comparación del mes seleccionado'}</p></div><FileSpreadsheet size={19} className="muted-icon" /></div><div className="report-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} barGap={6} margin={{ top: 8, right: 5, left: -12, bottom: 0 }}><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 5" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(value) => value >= 1000 ? `$${Math.round(value / 1000)}k` : `$${value}`} /><Tooltip formatter={(value) => money(value, currency)} /><Legend /><Bar dataKey="income" name="Ingresos" fill="#2563eb" radius={[5, 5, 0, 0]} maxBarSize={36} /><Bar dataKey="expenses" name="Gastos" fill="#f87171" radius={[5, 5, 0, 0]} maxBarSize={36} /></BarChart></ResponsiveContainer></div></article>
            <article className="panel report-categories-panel"><div className="panel-heading"><div><h2>Gastos por categoría</h2><p>Desglose del período</p></div></div>{categoryTotals.length ? <div className="report-category-list">{categoryTotals.map((item, index) => <div className="report-category-row" key={item.name}><div className="report-category-top"><span><i className={`report-dot report-dot-${index % 6}`} />{item.name}</span><strong>{money(item.amount, currency)}</strong></div><div className="progress-track"><div className={`progress-fill report-fill-${index % 6}`} style={{ width: `${data.totals.expenses ? Math.max(2, Math.round(item.amount / data.totals.expenses * 100)) : 0}%` }} /></div></div>)}</div> : <p className="report-empty">No se registraron gastos en este período.</p>}</article>
          </section>
          <section className="panel report-detail"><div className="panel-heading"><div><h2>Detalle de movimientos</h2><p>{data.transactions.length} registros incluidos en este reporte</p></div><button className="button button-quiet" onClick={exportCsv}><Download size={16} />Descargar</button></div>{data.transactions.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Fecha</th><th>Movimiento</th><th>Categoría</th><th className="align-right">Monto</th></tr></thead><tbody>{data.transactions.slice(0, 20).map((item) => <tr key={item.id}><td>{item.date}</td><td>{item.description || item.category.name}</td><td><span className="category-tag">{item.category.name}</span></td><td className={`align-right amount-cell ${item.type === 'INCOME' ? 'text-income' : ''}`}>{item.type === 'INCOME' ? '+' : '−'}{money(item.amount, currency)}</td></tr>)}</tbody></table>{data.transactions.length > 20 && <p className="report-more">Mostrando 20 de {data.transactions.length}. Exporta el CSV para obtener el detalle completo.</p>}</div> : <p className="report-empty">No hay movimientos para este período.</p>}</section>
        </>
      )}
    </>
  )
}
