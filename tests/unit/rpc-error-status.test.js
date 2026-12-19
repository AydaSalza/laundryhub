import test from 'node:test'
import assert from 'node:assert/strict'

import { resolveErrorStatus } from '../../src/lib/server/rpc-error-status.js'

test('kegagalan otorisasi dipetakan ke 403', () => {
  assert.equal(resolveErrorStatus('42501'), 403)
})

test('data tidak ditemukan dipetakan ke 404', () => {
  assert.equal(resolveErrorStatus('P0002'), 404)
  assert.equal(resolveErrorStatus('PGRST116'), 404)
})

test('konflik transaksi dan integritas dipetakan ke 409', () => {
  assert.equal(resolveErrorStatus('40001'), 409)
  assert.equal(resolveErrorStatus('40P01'), 409)
  assert.equal(resolveErrorStatus('23505'), 409)
  assert.equal(resolveErrorStatus('23503'), 409)
})

test('kesalahan validasi input dipetakan ke 400', () => {
  assert.equal(resolveErrorStatus('22023'), 400)
  assert.equal(resolveErrorStatus('22P02'), 400)
  assert.equal(resolveErrorStatus('P0001'), 400)
})

test('sesi tidak valid dipetakan ke 401', () => {
  assert.equal(resolveErrorStatus('PGRST301'), 401)
})

test('kode tidak dikenal dianggap kegagalan internal', () => {
  assert.equal(resolveErrorStatus('XX000'), 500)
  assert.equal(resolveErrorStatus('unknown'), 500)
})

test('kode kosong menghasilkan null agar pemanggil memakai fallback', () => {
  assert.equal(resolveErrorStatus(''), null)
  assert.equal(resolveErrorStatus(undefined), null)
  assert.equal(resolveErrorStatus(null), null)
  assert.equal(resolveErrorStatus(42501), null)
})
