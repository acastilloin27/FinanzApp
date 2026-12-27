import { randomBytes, createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { Router } from 'express'
import nodemailer from 'nodemailer'
import { prisma } from './database.js'
import { clearSessionCookie, cookieName, requireAuth, setSessionCookie } from './auth.js'
import { HttpError } from './errors.js'
import { changePasswordSchema, forgotSchema, loginSchema, parse, registerSchema, resetSchema } from './validation.js'

const router = Router()

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    currency: user.currency,
    theme: user.theme,
    avatarUrl: user.avatarUrl,
  }
}

router.post('/register', async (req, res) => {
  const input = parse(registerSchema, req.body)
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash: await bcrypt.hash(input.password, 12) },
  })
  setSessionCookie(res, user.id, user.tokenVersion)
  res.status(201).json({ user: publicUser(user) })
})

router.post('/login', async (req, res) => {
  const input = parse(loginSchema, req.body)
  const user = await prisma.user.findUnique({ where: { email: input.email } })
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new HttpError(401, 'Correo o contraseña incorrectos.')
  }
  setSessionCookie(res, user.id, user.tokenVersion)
  res.json({ user: publicUser(user) })
})

router.post('/logout', async (req, res) => {
  const token = req.cookies[cookieName]
  let payload
  if (token) {
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
      payload = null
    }
  }
  if (payload && typeof payload !== 'string' && typeof payload.sub === 'string' && Number.isInteger(payload.ver)) {
    await prisma.user.updateMany({
      where: { id: payload.sub, tokenVersion: payload.ver },
      data: { tokenVersion: { increment: 1 } },
    })
  }
  clearSessionCookie(res)
  res.status(204).end()
})

router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } })
  if (!user) throw new HttpError(401, 'Tu sesión expiró. Inicia sesión nuevamente.')
  res.json({ user: publicUser(user) })
})

router.post('/forgot-password', async (req, res) => {
  const { email } = parse(forgotSchema, req.body)
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
    throw new HttpError(503, 'La recuperación de contraseña no está disponible temporalmente.')
  }
  const user = await prisma.user.findUnique({ where: { email } })
  if (user) {
    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const expires = new Date(Date.now() + 30 * 60 * 1000)
    await prisma.user.update({
      where: { id: user.id },
      data: { resetPasswordTokenHash: tokenHash, resetPasswordExpires: expires },
    })
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    })
    const url = new URL('/reset-password', process.env.APP_ORIGIN || 'http://localhost:5173')
    url.searchParams.set('token', token)
    try {
      await transport.sendMail({
        from: process.env.SMTP_FROM,
        to: user.email,
        subject: 'Recupera tu contraseña de FinanzApp',
        text: `Usa este enlace para cambiar tu contraseña. Expira en 30 minutos: ${url.toString()}`,
      })
    } catch (error) {
      await prisma.user.update({
        where: { id: user.id },
        data: { resetPasswordTokenHash: null, resetPasswordExpires: null },
      })
      throw error
    }
  }
  res.json({ message: 'Si el correo está registrado, recibirás instrucciones para restablecer la contraseña.' })
})

router.post('/reset-password', async (req, res) => {
  const { token, password } = parse(resetSchema, req.body)
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const user = await prisma.user.findFirst({
    where: { resetPasswordTokenHash: tokenHash, resetPasswordExpires: { gt: new Date() } },
  })
  if (!user) throw new HttpError(400, 'El enlace no es válido o ya expiró.')
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(password, 12),
      tokenVersion: { increment: 1 },
      resetPasswordTokenHash: null,
      resetPasswordExpires: null,
    },
  })
  clearSessionCookie(res)
  res.json({ message: 'Tu contraseña se actualizó. Ya puedes iniciar sesión.' })
})

router.patch('/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body)
  const user = await prisma.user.findUnique({ where: { id: req.userId } })
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(400, 'La contraseña actual no es correcta.')
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 12), tokenVersion: { increment: 1 } },
  })
  clearSessionCookie(res)
  res.json({ message: 'Contraseña actualizada. Inicia sesión nuevamente.' })
})

export default router
