import express from 'express'
import { resolve } from 'node:path'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import authRoutes from './auth-routes.js'
import { apiRoutes } from './routes.js'
import { errorHandler, notFound } from './errors.js'

export const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos e inténtalo nuevamente.' }),
})

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))
app.use('/api/auth', authLimiter, authRoutes)
app.use('/api', apiRoutes)
const frontendPath = resolve(process.cwd(), 'dist')
app.use(express.static(frontendPath, { index: false }))
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(resolve(frontendPath, 'index.html'), (error) => {
      if (error) next()
    })
  }
  return next()
})
app.use(notFound)
app.use(errorHandler)
