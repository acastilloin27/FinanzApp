import assert from 'node:assert/strict'
import test from 'node:test'
import { z } from 'zod'
import { errorHandler } from './errors.js'

test('validation responses do not echo submitted secrets', () => {
  let statusCode
  let body
  const response = {
    status(code) {
      statusCode = code
      return this
    },
    json(value) {
      body = value
      return this
    },
  }
  let validationError
  try {
    z.object({ password: z.string().min(24) }).parse({ password: 'secret-value' })
  } catch (error) {
    validationError = error
  }

  errorHandler(validationError, {}, response, () => {})
  assert.equal(statusCode, 400)
  assert.equal(JSON.stringify(body).includes('secret-value'), false)
  assert.equal(body.details[0].path[0], 'password')
})
