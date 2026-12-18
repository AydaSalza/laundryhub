import test from 'node:test'
import assert from 'node:assert/strict'

import {
  exchangeCallbackError,
  isRecoverableSignOutError,
  profileCallbackError,
  providerCallbackError,
  validPkceFlowId,
} from '../../src/lib/auth-flow-errors.js'

test('error provider dipetakan ke kode aman yang spesifik', () => {
  assert.equal(providerCallbackError('access_denied'), 'auth_cancelled')
  assert.equal(providerCallbackError('server_error'), 'auth_provider')
  assert.equal(providerCallbackError(''), 'auth_provider')
})

test('verifier PKCE atau state kedaluwarsa dipetakan ke auth_session', () => {
  assert.equal(
    exchangeCallbackError({ name: 'AuthPKCECodeVerifierMissingError' }),
    'auth_session',
  )
  assert.equal(
    exchangeCallbackError({ code: 'pkce_code_verifier_not_found' }),
    'auth_session',
  )
  assert.equal(exchangeCallbackError({ code: 'flow_state_expired' }), 'auth_session')
  assert.equal(exchangeCallbackError({ code: 'invalid_grant' }), 'auth_exchange')
  assert.equal(exchangeCallbackError(null), 'auth_exchange')
})

test('pemeriksaan profil membedakan error, profil hilang, dan role salah', () => {
  assert.equal(profileCallbackError({ error: new Error('network') }), 'auth_profile_error')
  assert.equal(profileCallbackError({ data: null, error: null }), 'auth_profile_missing')
  assert.equal(
    profileCallbackError({ data: { role: 'owner' }, error: null }, { oauthPending: true }),
    'google_role',
  )
  assert.equal(
    profileCallbackError({ data: { role: 'employee' }, error: null }, { oauthPending: false }),
    'auth_role',
  )
  assert.equal(
    profileCallbackError({ data: { role: 'customer' }, error: null }, { oauthPending: true }),
    null,
  )
})

test('flow id PKCE hanya diterima dengan format aman', () => {
  assert.equal(validPkceFlowId('abcDEF123_-'), 'abcDEF123_-')
  assert.equal(validPkceFlowId('short'), null)
  assert.equal(validPkceFlowId('bad flow id'), null)
  assert.equal(validPkceFlowId('../other'), null)
  assert.equal(validPkceFlowId(undefined), null)
})

test('signOut menganggap sesi yang sudah hilang sebagai berhasil', () => {
  assert.equal(isRecoverableSignOutError(null), true)
  assert.equal(isRecoverableSignOutError({ code: 'refresh_token_not_found' }), true)
  assert.equal(isRecoverableSignOutError({ code: 'refresh_token_already_used' }), true)
  assert.equal(isRecoverableSignOutError({ name: 'AuthSessionMissingError' }), true)
  assert.equal(isRecoverableSignOutError({ status: 401 }), true)
  assert.equal(isRecoverableSignOutError({ code: 'unexpected_failure', status: 500 }), false)
})
