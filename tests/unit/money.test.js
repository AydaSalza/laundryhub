import test from 'node:test'
import assert from 'node:assert/strict'

import { toNumber, roundMoney, formatRupiah } from '../../src/lib/money.js'

test('toNumber mengubah numeric string menjadi number', () => {
  assert.equal(toNumber('7000.00'), 7000)
  assert.equal(toNumber('1250.50'), 1250.5)
})

test('toNumber memakai fallback untuk nilai tidak valid', () => {
  assert.equal(toNumber(null), 0)
  assert.equal(toNumber('bukan-angka'), 0)
  assert.equal(toNumber(undefined, 5), 5)
  assert.equal(toNumber(Infinity, 5), 5)
})

test('roundMoney membulatkan ke dua desimal', () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3)
  assert.equal(roundMoney('10.239'), 10.24)
  assert.equal(roundMoney(2.345), 2.35)
  assert.equal(roundMoney(7000), 7000)
})

test('roundMoney tidak menghasilkan negatif nol', () => {
  assert.equal(Object.is(roundMoney(-0.001), 0), true)
})

test('perhitungan sisa tagihan konsisten dengan presisi dua desimal', () => {
  const total = 15000
  const paid = roundMoney(4999.995)
  const remaining = roundMoney(total - paid)

  assert.equal(paid, 5000)
  assert.equal(remaining, 10000)
})

test('formatRupiah menampilkan pemisah ribuan', () => {
  assert.match(formatRupiah(7000), /7\.000/)
  assert.match(formatRupiah(0), /0/)
})
