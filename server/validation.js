import { z } from 'zod'
import { HttpError } from './errors.js'

const email = z.string().trim().pipe(z.email().max(254)).transform((value) => value.toLowerCase())
const password = z.string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .max(72)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'La contraseña no puede exceder 72 bytes.')
const amount = z.coerce.number()
  .positive()
  .finite()
  .max(999999999999)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, 'El monto admite hasta 2 decimales.')
const date = z.iso.date()

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password,
})

export const loginSchema = z.object({ email, password: z.string().min(1).max(72) })
export const forgotSchema = z.object({ email })
export const resetSchema = z.object({ token: z.string().min(32).max(256), password })
export const dateSchema = z.iso.date()

export const transactionSchema = z.object({
  amount,
  type: z.enum(['INCOME', 'EXPENSE']),
  categoryId: z.cuid(),
  date,
  description: z.string().trim().max(240).optional().nullable(),
})

export const budgetSchema = z.object({
  categoryId: z.cuid(),
  limit: amount,
  periodStart: z.iso.date(),
})

export const goalSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240).optional().nullable(),
  targetAmount: amount,
  currentAmount: z.coerce.number().min(0).finite().max(999999999999),
  deadline: date.optional().nullable(),
})

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  currency: z.enum(['CLP', 'USD', 'EUR', 'ARS', 'MXN', 'COP', 'PEN']),
  theme: z.enum(['light', 'dark']),
  avatarUrl: z.union([
    z.url().max(2048).refine((value) => /^https?:\/\//i.test(value), 'La URL debe usar HTTP o HTTPS.'),
    z.literal(''),
  ]).optional().nullable(),
  currentPassword: z.string().min(1).max(72).optional(),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
})

export function parse(schema, value) {
  return schema.parse(value)
}

export function parsePeriod(value = new Date().toISOString().slice(0, 7)) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) {
    throw new HttpError(400, 'El período debe tener formato AAAA-MM.')
  }
  const [year, month] = value.split('-').map(Number)
  if (month < 1 || month > 12 || year < 2000 || year > 2200) {
    throw new HttpError(400, 'El período indicado no es válido.')
  }
  return { year, month, periodStart: new Date(Date.UTC(year, month - 1, 1)) }
}
