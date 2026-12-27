import assert from 'node:assert/strict'
import test from 'node:test'
import { parse, parsePeriod, registerSchema, transactionSchema } from './validation.js'

test('normaliza el correo y conserva los datos válidos del registro', () => {
  const result = parse(registerSchema, { name: '  Ana Silva ', email: ' ANA@EXAMPLE.COM ', password: 'clave-segura-123' })
  assert.equal(result.name, 'Ana Silva')
  assert.equal(result.email, 'ana@example.com')
})

test('rechaza contraseñas que bcrypt truncaría por tamaño UTF-8', () => {
  assert.throws(() => parse(registerSchema, {
    name: 'Ana Silva',
    email: 'ana@example.com',
    password: 'á'.repeat(40),
  }))
})

test('rechaza montos no positivos y fechas inexistentes en transacciones', () => {
  const valid = {
    amount: 1500,
    type: 'EXPENSE',
    categoryId: 'clh1a2b3c4d5e6f7g8h9i0jkl',
    date: '2026-10-21',
  }
  assert.equal(parse(transactionSchema, valid).amount, 1500)
  assert.throws(() => parse(transactionSchema, { ...valid, amount: 0 }))
  assert.throws(() => parse(transactionSchema, { ...valid, date: '2026-02-30' }))
})

test('valida meses y devuelve el primer día UTC del período', () => {
  assert.equal(parsePeriod('2026-04').periodStart.toISOString(), '2026-04-01T00:00:00.000Z')
  assert.throws(() => parsePeriod('2026-13'), { status: 400 })
  assert.throws(() => parsePeriod('2026-4'), { status: 400 })
})
