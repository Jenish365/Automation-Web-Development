// Self-check for request validation. Run: node scripts/validate.check.ts
import assert from 'node:assert/strict'
import { validateRequest } from '../src/data/validate.ts'

const ok = { title: 'Invoice INV-2207 unpaid', category: 'Invoice and payment', description: 'Please confirm the payment date.' }
assert.deepEqual(validateRequest(ok), {})
assert.ok(validateRequest({ ...ok, title: '   ' }).title, 'blank title rejected')
assert.ok(validateRequest({ ...ok, title: 'abcd' }).title, 'short title rejected')
assert.ok(validateRequest({ ...ok, title: 'x'.repeat(101) }).title, 'long title rejected')
assert.ok(validateRequest({ ...ok, category: 'Hacking' }).category, 'unknown category rejected')
assert.ok(validateRequest({ ...ok, description: 'too short' }).description, 'short description rejected')
assert.ok(validateRequest({ ...ok, description: 'x'.repeat(2001) }).description, 'long description rejected')
console.log('validate.check: all passed')
