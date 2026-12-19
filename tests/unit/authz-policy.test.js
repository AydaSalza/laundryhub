import test from 'node:test'
import assert from 'node:assert/strict'

import { hasAllowedRole } from '../../src/lib/authz-policy.js'

test('role yang diizinkan diterima', () => {
  assert.equal(hasAllowedRole('owner', ['owner']), true)
  assert.equal(hasAllowedRole('employee', ['employee']), true)
  assert.equal(hasAllowedRole('customer', ['owner', 'employee']), false)
})

test('role tidak dikenal ditolak', () => {
  assert.equal(hasAllowedRole('admin', ['owner', 'employee']), false)
})

test('profil tanpa role (NULL) ditolak, bukan lolos', () => {
  assert.equal(hasAllowedRole(null, ['owner']), false)
  assert.equal(hasAllowedRole(undefined, ['owner']), false)
  assert.equal(hasAllowedRole('', ['owner']), false)
})
