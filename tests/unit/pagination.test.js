import test from 'node:test'
import assert from 'node:assert/strict'

import {
  clampPageSize,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  pageOffset,
} from '../../src/lib/pagination.js'

test('clampPageSize memakai default saat kosong', () => {
  assert.equal(clampPageSize(undefined), DEFAULT_PAGE_SIZE)
  assert.equal(clampPageSize(null), DEFAULT_PAGE_SIZE)
})

test('clampPageSize membatasi nilai di luar rentang', () => {
  assert.equal(clampPageSize(0), DEFAULT_PAGE_SIZE)
  assert.equal(clampPageSize(-5), DEFAULT_PAGE_SIZE)
  assert.equal(clampPageSize(999), MAX_PAGE_SIZE)
})

test('clampPageSize membulatkan ke bawah dan menerima nilai sah', () => {
  assert.equal(clampPageSize(1), 1)
  assert.equal(clampPageSize(12.9), 12)
  assert.equal(clampPageSize('20'), 20)
})

test('pageOffset menghitung offset 1-based', () => {
  assert.equal(pageOffset(1, 8), 0)
  assert.equal(pageOffset(2, 8), 8)
  assert.equal(pageOffset(3, 8), 16)
})

test('pageOffset menahan input tidak valid', () => {
  assert.equal(pageOffset(0, 8), 0)
  assert.equal(pageOffset(-2, 8), 0)
  assert.equal(pageOffset('2', 8), 8)
  assert.equal(pageOffset(2, 0), DEFAULT_PAGE_SIZE)
})
