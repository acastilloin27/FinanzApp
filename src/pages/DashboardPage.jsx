import { useEffect, useState } from 'react'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, CircleDollarSign,
  PiggyBank, Plus, TrendingDown, TrendingUp, Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../lib/api.js'
import { currentMonth, money, shortDate } from '../lib/format.js'
import { PageHeader, Spinner } from '../components/common.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useToast } from '../contexts/ToastContext.jsx'

const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#06b6d4', '#f97316', '#ec4899', '#64748b']
const monthTitle = (value) => {
  const [year, month] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)))
}

function MetricCard({ label, value, icon: Icon, tone, note, comparison }) {
  const positive = comparison >= 0
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><span className={`metric-icon metric-${tone}`}><Icon size={18} /></span></div>
      <strong className="metric-value">{value}</strong>
      <div className="metric-bottom"><span className={comparison === null ? '' : positive ? 'change-positive' : 'change-negative'}>{comparison === null ? note : `${positive ? '+' : ''}${comparison.toFixed(0)}%`}</span><span>{comparison === null ? '' : 'vs. mes anterior'}</span></div>
    </article>
  )
}

function CurrencyTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tooltip"><span>{payload[0].payload.label}</span>{payload.map((entry) => <strong key={entry.dataKey} style={{ color: entry.color }}>{entry.name}: {money(entry.value, currency)}</strong>)}</div>
}

export default function DashboardPage() {
  const [month, setMonth] = useState(currentMonth())
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const { notify } = useToast()
  const currency = user?.currency || 'CLP'

  useEffect(() => {
    let active = true
    setLoading(true)
    api(`/dashboard?month=${month}`)
      .then((result) => active && setData(result))
      .catch((error) => active && notify(error.message, 'error'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [month, notify])

  const monthValue = monthTitle(month)
  return (
    <>
      <PageHeader
        eyebrow="RESUMEN FINANCIERO"
        title="Hola, qué bueno verte."
        subtitle="Así se están moviendo tus finanzas."
        action={<label className="month-select"><CalendarDays size={17} /><input aria-label="Seleccionar mes" type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>}
      />
      {loading && !data ? <div className="panel loading-panel"><Spinner label="Actualizando tu resumen..." /></div> : data && (
        <>
          <div className="welcome-strip"><span className="welcome-dot" /><span>Resumen de <strong>{monthValue}</strong></span><span className="welcome-separator">·</span><span>Los datos reflejan tus movimientos registrados</span><Link to="/transactions">Ver movimientos <ArrowRight size={14} /></Link></div>
          <section className="metrics-grid">
            <MetricCard label="Saldo disponible" value={money(data.balance, currency)} icon={Wallet} tone="blue" note="Balance acumulado" />
            <MetricCard label="Ingresos del mes" value={money(data.income, currency)} icon={ArrowDownRight} tone="green" comparison={data.comparison.incomeChange} />
            <MetricCard label="Gastos del mes" value={money(data.expenses, currency)} icon={ArrowUpRight} tone="red" comparison={data.comparison.expensesChange === null ? null : -data.comparison.expensesChange} />
            <MetricCard label="Ahorro este mes" value={`${data.savingsRate}%`} icon={PiggyBank} tone="purple" note={money(data.monthlyBalance, currency)} />
          </section>
          <section className="dashboard-chart-grid">
            <article className="panel chart-panel">
              <div className="panel-heading"><div><h2>Ingresos y gastos</h2><p>Tu evolución en los últimos seis meses</p></div><span className="panel-menu"><TrendingUp size={18} /></span></div>
              <div className="chart-legend"><span><i className="legend-income" />Ingresos</span><span><i className="legend-expense" />Gastos</span></div>
              <div className="line-chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.monthlyHistory} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                    <defs><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.16} /><stop offset="100%" stopColor="#2563eb" stopOpacity={0} /></linearGradient><linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f87171" stopOpacity={0.14} /><stop offset="100%" stopColor="#f87171" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 5" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(value) => value >= 1000000 ? `$${(value / 1000000).toFixed(1)}m` : value >= 1000 ? `$${(value / 1000).toFixed(0)}k` : `$${value}`} />
                    <Tooltip content={<CurrencyTooltip currency={currency} />} />
                    <Area type="monotone" dataKey="income" name="Ingresos" stroke="#2563eb" strokeWidth={2.5} fill="url(#incomeFill)" activeDot={{ r: 5 }} />
                    <Area type="monotone" dataKey="expenses" name="Gastos" stroke="#f87171" strokeWidth={2.5} fill="url(#expenseFill)" activeDot={{ r: 5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-footnote"><span>Balance de este mes</span><strong className={data.monthlyBalance >= 0 ? 'text-income' : 'text-expense'}>{money(data.monthlyBalance, currency)}</strong></div>
            </article>
            <article className="panel category-panel">
              <div className="panel-heading"><div><h2>Gastos por categoría</h2><p>Distribución de este mes</p></div><CircleDollarSign size={19} className="muted-icon" /></div>
              {data.categoryExpenses.length ? (
                <>
                  <div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.categoryExpenses} dataKey="amount" nameKey="category" innerRadius={61} outerRadius={86} paddingAngle={3} stroke="none">{data.categoryExpenses.map((item, index) => <Cell key={item.category} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip formatter={(value) => money(value, currency)} /></PieChart></ResponsiveContainer><div className="donut-center"><span>Total gastado</span><strong>{money(data.expenses, currency)}</strong></div></div>
                  <div className="category-legend">{data.categoryExpenses.slice(0, 5).map((item, index) => <div key={item.category}><span><i style={{ background: COLORS[index % COLORS.length] }} />{item.category}</span><strong>{money(item.amount, currency)}</strong></div>)}</div>
                </>
              ) : <div className="chart-empty"><CircleDollarSign size={25} /><span>Agrega gastos para ver tu distribución</span><Link to="/transactions">Registrar movimiento</Link></div>}
            </article>
          </section>
          <section className="panel transactions-panel">
            <div className="panel-heading"><div><h2>Movimientos recientes</h2><p>Una mirada rápida a tu actividad</p></div><Link className="subtle-link" to="/transactions">Ver todos <ArrowRight size={15} /></Link></div>
            {data.recentTransactions.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Movimiento</th><th>Categoría</th><th>Fecha</th><th className="align-right">Monto</th></tr></thead><tbody>
              {data.recentTransactions.map((item) => <tr key={item.id}><td><span className={`transaction-symbol ${item.type === 'INCOME' ? 'symbol-income' : 'symbol-expense'}`}>{item.type === 'INCOME' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}</span><span className="transaction-name">{item.description || item.category.name}</span></td><td><span className="category-tag">{item.category.name}</span></td><td>{shortDate(item.date)}</td><td className={`align-right amount-cell ${item.type === 'INCOME' ? 'text-income' : ''}`}>{item.type === 'INCOME' ? '+' : '−'}{money(item.amount, currency)}</td></tr>)}
            </tbody></table></div> : <div className="recent-empty"><span>Aún no tienes movimientos.</span><Link to="/transactions"><Plus size={15} /> Agregar el primero</Link></div>}
          </section>
        </>
      )}
    </>
  )
}
