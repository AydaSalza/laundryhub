import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isSecureAppUrl,
  normalizeAppUrl,
  resolveAppUrl,
} from '../../src/lib/app-url.js'

test('normalizeAppUrl menerima origin HTTPS dan menghapus garis miring akhir', () => {
  assert.equal(normalizeAppUrl('https://laundryhub.example.com/'), 'https://laundryhub.example.com')
  assert.equal(normalizeAppUrl('https://laundryhub.example.com/app/'), null)
  assert.equal(normalizeAppUrl('https://laundryhub.example.com:8443/'), 'https://laundryhub.example.com:8443')
})

test('normalizeAppUrl mengizinkan HTTP hanya untuk host loopback', () => {
  assert.equal(normalizeAppUrl('http://localhost:3000'), 'http://localhost:3000')
  assert.equal(normalizeAppUrl('http://127.0.0.1:3000'), 'http://127.0.0.1:3000')
  assert.equal(normalizeAppUrl('http://[::1]:3000'), 'http://[::1]:3000')
  assert.equal(normalizeAppUrl('http://laundryhub.example.com'), null)
})

test('normalizeAppUrl menolak URL dengan kredensial, query, hash, atau path', () => {
  for (const value of [
    'https://user:pass@laundryhub.example.com',
    'https://laundryhub.example.com/?next=/app',
    'https://laundryhub.example.com/#section',
    'https://laundryhub.example.com/auth',
    'javascript:alert(1)',
    'bukan-url',
    '',
  ]) {
    assert.equal(normalizeAppUrl(value), null, `${value} harus ditolak`)
  }
})

test('resolveAppUrl memakai localhost hanya untuk development/test', () => {
  assert.equal(resolveAppUrl('', 'development'), 'http://localhost:3000')
  assert.equal(resolveAppUrl('', 'test'), 'http://localhost:3000')
  assert.throws(() => resolveAppUrl('', 'production'))
})

test('resolveAppUrl mewajibkan HTTPS untuk host non-loopback', () => {
  assert.equal(
    resolveAppUrl('https://laundryhub.example.com/', 'production'),
    'https://laundryhub.example.com',
  )
  assert.throws(() => resolveAppUrl('http://laundryhub.example.com', 'production'))
  assert.equal(resolveAppUrl('http://localhost:3000', 'production'), 'http://localhost:3000')
})

test('isSecureAppUrl hanya menganggap HTTPS sebagai secure', () => {
  assert.equal(isSecureAppUrl('https://laundryhub.example.com'), true)
  assert.equal(isSecureAppUrl('http://localhost:3000'), false)
  assert.equal(isSecureAppUrl(''), false)
})
