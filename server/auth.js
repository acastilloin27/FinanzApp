import jwt from 'jsonwebtoken'
import { HttpError } from './errors.js'
import { prisma } from './database.js'

const cookieName = 'finanzapp_session'
export { cookieName }
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
})

export function setSessionCookie(res, userId, tokenVersion = 0) {
  const token = jwt.sign({ sub: userId, ver: tokenVersion }, process.env.JWT_SECRET, { expiresIn: '7d' })
  res.cookie(cookieName, token, cookieOptions())
}

export function clearSessionCookie(res) {
  res.clearCookie(cookieName, { ...cookieOptions(), maxAge: undefined })
}

export async function requireAuth(req, _res, next) {
  const token = req.cookies[cookieName]
  if (!token) return next(new HttpError(401, 'Inicia sesión para continuar.'))

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET)
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !Number.isInteger(payload.ver)) {
      throw new Error('Invalid token subject')
    }
  } catch {
    return next(new HttpError(401, 'Tu sesión expiró. Inicia sesión nuevamente.'))
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { tokenVersion: true },
  })
  if (!user || user.tokenVersion !== payload.ver) {
    return next(new HttpError(401, 'Tu sesión expiró. Inicia sesión nuevamente.'))
  }
  req.userId = payload.sub
  return next()
}
