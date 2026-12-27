import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from './database.js'
import { requireAuth } from './auth.js'
import { HttpError } from './errors.js'
import {
  budgetSchema,
  dateSchema,
  goalSchema,
  parse,
  parsePeriod,
  profileSchema,
  transactionSchema,
} from './validation.js'

export const apiRoutes = Router()
apiRoutes.use(requireAuth)

const toDate = (value) => new Date(`${value}T00:00:00.000Z`)
const dateOnly = (value) => value.toISOString().slice(0, 10)
const asNumber = (value) => Number(value || 0)
const monthBounds = (year, month) => ({
  start: new Date(Date.UTC(year, month - 1, 1)),
  end: new Date(Date.UTC(year, month, 1)),
})
const transactionInclude = { category: { select: { id: true, name: true, type: true } } }
const serializeTransaction = (transaction) => ({
  ...transaction,
  amount: asNumber(transaction.amount),
  date: dateOnly(transaction.date),
})

async function validateCategory(categoryId, type) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } })
  if (!category || category.type !== type) {
    throw new HttpError(400, 'La categoría no corresponde al tipo de movimiento seleccionado.')
  }
  return category
}

apiRoutes.get('/categories', async (_req, res) => {
  const categories = await prisma.category.findMany({ orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }] })
  res.json({ categories })
})

apiRoutes.get('/dashboard', async (req, res) => {
  const period = parsePeriod(req.query.month)
  const { start, end } = monthBounds(period.year, period.month)
  const previousStart = new Date(Date.UTC(period.year, period.month - 2, 1))
  const sixMonthsStart = new Date(Date.UTC(period.year, period.month - 6, 1))

  const [lifetime, current, previous, categoryTotals, recent, monthRows] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId: req.userId },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId: req.userId, date: { gte: start, lt: end } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId: req.userId, date: { gte: previousStart, lt: start } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId: req.userId, type: 'EXPENSE', date: { gte: start, lt: end } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
    }),
    prisma.transaction.findMany({
      where: { userId: req.userId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 6,
      include: transactionInclude,
    }),
    prisma.$queryRaw`
      SELECT date_trunc('month', "date") AS month, "type", SUM("amount")::text AS total
      FROM "Transaction"
      WHERE "userId" = ${req.userId} AND "date" >= ${sixMonthsStart} AND "date" < ${end}
      GROUP BY 1, 2
      ORDER BY 1
    `,
  ])

  const sumType = (rows, type) => asNumber(rows.find((row) => row.type === type)?._sum.amount)
  const income = sumType(current, 'INCOME')
  const expenses = sumType(current, 'EXPENSE')
  const previousIncome = sumType(previous, 'INCOME')
  const previousExpenses = sumType(previous, 'EXPENSE')
  const expenseCategories = await prisma.category.findMany({
    where: { id: { in: categoryTotals.map((row) => row.categoryId) } },
  })
  const categoryById = new Map(expenseCategories.map((category) => [category.id, category]))
  const chartMonths = []
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(period.year, period.month - 1 - offset, 1))
    chartMonths.push({
      month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('es-CL', { month: 'short', timeZone: 'UTC' }).format(date),
      income: 0,
      expenses: 0,
    })
  }
  for (const row of monthRows) {
    const month = chartMonths.find((item) => item.month === dateOnly(row.month).slice(0, 7))
    if (month) month[row.type === 'INCOME' ? 'income' : 'expenses'] = Number(row.total)
  }

  res.json({
    balance: asNumber(sumType(lifetime, 'INCOME')) - asNumber(sumType(lifetime, 'EXPENSE')),
    income,
    expenses,
    monthlyBalance: income - expenses,
    savingsRate: income ? Math.round(((income - expenses) / income) * 100) : 0,
    comparison: {
      income: previousIncome,
      expenses: previousExpenses,
      incomeChange: previousIncome ? ((income - previousIncome) / previousIncome) * 100 : null,
      expensesChange: previousExpenses ? ((expenses - previousExpenses) / previousExpenses) * 100 : null,
    },
    monthlyHistory: chartMonths,
    categoryExpenses: categoryTotals.map((row) => ({
      category: categoryById.get(row.categoryId)?.name || 'Otros',
      amount: asNumber(row._sum.amount),
    })),
    recentTransactions: recent.map(serializeTransaction),
  })
})

apiRoutes.get('/transactions', async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 20))
  const where = { userId: req.userId }
  if (req.query.type && ['INCOME', 'EXPENSE'].includes(req.query.type)) where.type = req.query.type
  if (req.query.categoryId) where.categoryId = String(req.query.categoryId)
  if (req.query.from || req.query.to) {
    where.date = {}
    if (req.query.from) where.date.gte = toDate(parse(dateSchema, req.query.from))
    if (req.query.to) where.date.lte = toDate(parse(dateSchema, req.query.to))
    if (where.date.gte && where.date.lte && where.date.gte > where.date.lte) {
      throw new HttpError(400, 'La fecha inicial debe ser anterior o igual a la fecha final.')
    }
  }
  if (req.query.search) {
    where.description = { contains: String(req.query.search).slice(0, 100), mode: 'insensitive' }
  }

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: transactionInclude,
    }),
    prisma.transaction.count({ where }),
  ])
  res.json({ transactions: transactions.map(serializeTransaction), total, page, pageSize })
})

apiRoutes.post('/transactions', async (req, res) => {
  const input = parse(transactionSchema, req.body)
  await validateCategory(input.categoryId, input.type)
  const transaction = await prisma.transaction.create({
    data: {
      ...input,
      amount: input.amount,
      date: toDate(input.date),
      userId: req.userId,
      description: input.description || null,
    },
    include: transactionInclude,
  })
  res.status(201).json({ transaction: serializeTransaction(transaction) })
})

apiRoutes.get('/transactions/:id', async (req, res) => {
  const transaction = await prisma.transaction.findFirst({
    where: { id: req.params.id, userId: req.userId },
    include: transactionInclude,
  })
  if (!transaction) throw new HttpError(404, 'No se encontró el movimiento solicitado.')
  res.json({ transaction: serializeTransaction(transaction) })
})

apiRoutes.put('/transactions/:id', async (req, res) => {
  const input = parse(transactionSchema, req.body)
  await validateCategory(input.categoryId, input.type)
  const result = await prisma.transaction.updateMany({
    where: { id: req.params.id, userId: req.userId },
    data: { ...input, amount: input.amount, date: toDate(input.date), description: input.description || null },
  })
  if (!result.count) throw new HttpError(404, 'No se encontró el movimiento solicitado.')
  const transaction = await prisma.transaction.findFirst({
    where: { id: req.params.id, userId: req.userId },
    include: transactionInclude,
  })
  res.json({ transaction: serializeTransaction(transaction) })
})

apiRoutes.delete('/transactions/:id', async (req, res) => {
  const result = await prisma.transaction.deleteMany({ where: { id: req.params.id, userId: req.userId } })
  if (!result.count) throw new HttpError(404, 'No se encontró el movimiento solicitado.')
  res.status(204).end()
})

apiRoutes.get('/budgets', async (req, res) => {
  const { periodStart, year, month } = parsePeriod(req.query.month)
  const { end } = monthBounds(year, month)
  const [budgets, spent] = await Promise.all([
    prisma.budget.findMany({
      where: { userId: req.userId, periodStart },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { category: { sortOrder: 'asc' } },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId: req.userId, type: 'EXPENSE', date: { gte: periodStart, lt: end } },
      _sum: { amount: true },
    }),
  ])
  const spentByCategory = new Map(spent.map((row) => [row.categoryId, asNumber(row._sum.amount)]))
  res.json({
    budgets: budgets.map((budget) => {
      const limit = asNumber(budget.limit)
      const amountSpent = spentByCategory.get(budget.categoryId) || 0
      return {
        ...budget,
        limit,
        periodStart: dateOnly(budget.periodStart),
        spent: amountSpent,
        remaining: limit - amountSpent,
        progress: limit ? Math.round((amountSpent / limit) * 100) : 0,
        status: amountSpent > limit ? 'exceeded' : amountSpent >= limit * 0.8 ? 'warning' : 'healthy',
      }
    }),
  })
})

apiRoutes.post('/budgets', async (req, res) => {
  const input = parse(budgetSchema, req.body)
  const { year, month, periodStart } = parsePeriod(input.periodStart.slice(0, 7))
  await validateCategory(input.categoryId, 'EXPENSE')
  const budget = await prisma.budget.upsert({
    where: { userId_categoryId_periodStart: { userId: req.userId, categoryId: input.categoryId, periodStart } },
    update: { limit: input.limit },
    create: { userId: req.userId, categoryId: input.categoryId, periodStart, limit: input.limit },
    include: { category: true },
  })
  res.status(201).json({ budget: { ...budget, limit: asNumber(budget.limit), periodStart: dateOnly(budget.periodStart), year, month } })
})

apiRoutes.delete('/budgets/:id', async (req, res) => {
  const result = await prisma.budget.deleteMany({ where: { id: req.params.id, userId: req.userId } })
  if (!result.count) throw new HttpError(404, 'No se encontró el presupuesto solicitado.')
  res.status(204).end()
})

apiRoutes.get('/goals', async (req, res) => {
  const goals = await prisma.savingsGoal.findMany({
    where: { userId: req.userId },
    orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
  })
  res.json({
    goals: goals.map((goal) => ({
      ...goal,
      targetAmount: asNumber(goal.targetAmount),
      currentAmount: asNumber(goal.currentAmount),
      deadline: goal.deadline ? dateOnly(goal.deadline) : null,
    })),
  })
})

apiRoutes.post('/goals', async (req, res) => {
  const input = parse(goalSchema, req.body)
  const goal = await prisma.savingsGoal.create({
    data: {
      ...input,
      targetAmount: input.targetAmount,
      currentAmount: input.currentAmount,
      deadline: input.deadline ? toDate(input.deadline) : null,
      userId: req.userId,
    },
  })
  res.status(201).json({
    goal: {
      ...goal,
      targetAmount: asNumber(goal.targetAmount),
      currentAmount: asNumber(goal.currentAmount),
      deadline: goal.deadline ? dateOnly(goal.deadline) : null,
    },
  })
})

apiRoutes.put('/goals/:id', async (req, res) => {
  const input = parse(goalSchema, req.body)
  const result = await prisma.savingsGoal.updateMany({
    where: { id: req.params.id, userId: req.userId },
    data: {
      ...input,
      deadline: input.deadline ? toDate(input.deadline) : null,
    },
  })
  if (!result.count) throw new HttpError(404, 'No se encontró el objetivo solicitado.')
  const goal = await prisma.savingsGoal.findFirst({ where: { id: req.params.id, userId: req.userId } })
  res.json({
    goal: {
      ...goal,
      targetAmount: asNumber(goal.targetAmount),
      currentAmount: asNumber(goal.currentAmount),
      deadline: goal.deadline ? dateOnly(goal.deadline) : null,
    },
  })
})

apiRoutes.delete('/goals/:id', async (req, res) => {
  const result = await prisma.savingsGoal.deleteMany({ where: { id: req.params.id, userId: req.userId } })
  if (!result.count) throw new HttpError(404, 'No se encontró el objetivo solicitado.')
  res.status(204).end()
})

apiRoutes.get('/reports', async (req, res) => {
  const period = req.query.period === 'year' ? 'year' : 'month'
  const year = Number(req.query.year) || new Date().getUTCFullYear()
  if (year < 2000 || year > 2200) throw new HttpError(400, 'El año indicado no es válido.')
  const month = Number(req.query.month) || new Date().getUTCMonth() + 1
  if (period === 'month' && (month < 1 || month > 12)) throw new HttpError(400, 'El mes indicado no es válido.')
  const start = new Date(Date.UTC(year, period === 'year' ? 0 : month - 1, 1))
  const end = new Date(Date.UTC(year, period === 'year' ? 12 : month, 1))
  const transactions = await prisma.transaction.findMany({
    where: { userId: req.userId, date: { gte: start, lt: end } },
    include: transactionInclude,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  })
  const income = transactions.filter((item) => item.type === 'INCOME').reduce((sum, item) => sum + asNumber(item.amount), 0)
  const expenses = transactions.filter((item) => item.type === 'EXPENSE').reduce((sum, item) => sum + asNumber(item.amount), 0)
  res.json({
    period: { type: period, year, month: period === 'month' ? month : null },
    totals: { income, expenses, balance: income - expenses },
    transactions: transactions.map(serializeTransaction),
  })
})

apiRoutes.get('/profile', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, name: true, email: true, currency: true, theme: true, avatarUrl: true },
  })
  if (!user) throw new HttpError(404, 'No se encontró el perfil.')
  res.json({ user })
})

apiRoutes.patch('/profile', async (req, res) => {
  const input = parse(profileSchema, req.body)
  const existing = await prisma.user.findUnique({ where: { id: req.userId } })
  if (!existing) throw new HttpError(404, 'No se encontró el perfil.')
  if (input.email !== existing.email) {
    if (!input.currentPassword || !(await bcrypt.compare(input.currentPassword, existing.passwordHash))) {
      throw new HttpError(400, 'Confirma el cambio de correo con tu contraseña actual.')
    }
  }
  const user = await prisma.user.update({
    where: { id: req.userId },
    data: {
      name: input.name,
      email: input.email,
      currency: input.currency,
      theme: input.theme,
      avatarUrl: input.avatarUrl || null,
    },
    select: { id: true, name: true, email: true, currency: true, theme: true, avatarUrl: true },
  })
  res.json({ user })
})
