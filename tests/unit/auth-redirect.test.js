import test from 'node:test'
import assert from 'node:assert/strict'

import { safeNextPath } from '../../src/lib/auth-redirect.js'

test('safeNextPath menerima path internal yang dikenal', () => {
  assert.equal(safeNextPath('/app'), '/app')
  assert.equal(safeNextPath('/app/orders'), '/app/orders')
  assert.equal(safeNextPath('/app?tab=orders'), '/app?tab=orders')
  assert.equal(safeNextPath('/reset-password'), '/reset-password')
  assert.equal(safeNextPath('/reset-password?token=x'), '/reset-password')
})

test('safeNextPath menolak open redirect', () => {
  assert.equal(safeNextPath('https://evil.example/app'), '/app')
  assert.equal(safeNextPath('//evil.example/app'), '/app')
  assert.equal(safeNextPath('/\\evil.example'), '/app')
  assert.equal(safeNextPath('/app/../admin'), '/app')
  assert.equal(safeNextPath('javascript:alert(1)'), '/app')
})

test('safeNextPath menolak nilai kosong dan halaman di luar daftar', () => {
  assert.equal(safeNextPath(null), '/app')
  assert.equal(safeNextPath(undefined), '/app')
  assert.equal(safeNextPath(''), '/app')
  assert.equal(safeNextPath('/login'), '/app')
  assert.equal(safeNextPath('/register'), '/app')
})

test('safeNextPath menolak nilai yang terlalu panjang', () => {
  assert.equal(safeNextPath(`/app?q=${'a'.repeat(2048)}`), '/app')
  assert.equal(safeNextPath('/app?q=pendek', '/login'), '/app?q=pendek')
})
