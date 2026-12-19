import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  customerRegistrationSchema,
  ownerRegistrationSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
} from '../../src/lib/auth-validation.js'

const validCustomer = {
  fullName: 'Budi Santoso',
  email: 'Budi@Example.com',
  phone: '081234567890',
  password: 'rahasia123',
  confirmPassword: 'rahasia123',
}

test('registrasi customer menerima input valid dan menormalkan email', () => {
  const parsed = customerRegistrationSchema.parse(validCustomer)

  assert.equal(parsed.email, 'budi@example.com')
  assert.equal(parsed.fullName, 'Budi Santoso')
  assert.equal(parsed.phone, '081234567890')
})

test('registrasi customer membuang field role yang disisipkan klien', () => {
  const parsed = customerRegistrationSchema.parse({
    ...validCustomer,
    role: 'owner',
    is_active: true,
  })

  assert.equal('role' in parsed, false)
  assert.equal('is_active' in parsed, false)
})

test('registrasi customer menolak konfirmasi kata sandi yang berbeda', () => {
  const result = customerRegistrationSchema.safeParse({
    ...validCustomer,
    confirmPassword: 'berbeda123',
  })

  assert.equal(result.success, false)
  assert.equal(result.error.issues[0].path.join('.'), 'confirmPassword')
})

test('batas panjang kata sandi diterapkan', () => {
  const tooShort = customerRegistrationSchema.safeParse({
    ...validCustomer,
    password: 'a'.repeat(PASSWORD_MIN - 1),
    confirmPassword: 'a'.repeat(PASSWORD_MIN - 1),
  })
  const tooLong = customerRegistrationSchema.safeParse({
    ...validCustomer,
    password: 'a'.repeat(PASSWORD_MAX + 1),
    confirmPassword: 'a'.repeat(PASSWORD_MAX + 1),
  })

  assert.equal(tooShort.success, false)
  assert.equal(tooLong.success, false)
})

test('batas panjang nama dan telepon diterapkan', () => {
  assert.equal(customerRegistrationSchema.safeParse({ ...validCustomer, fullName: 'A' }).success, false)
  assert.equal(
    customerRegistrationSchema.safeParse({ ...validCustomer, fullName: 'A'.repeat(151) }).success,
    false,
  )
  assert.equal(
    customerRegistrationSchema.safeParse({ ...validCustomer, phone: '1'.repeat(31) }).success,
    false,
  )
})

test('email tidak valid ditolak', () => {
  assert.equal(
    customerRegistrationSchema.safeParse({ ...validCustomer, email: 'bukan-email' }).success,
    false,
  )
})

test('telepon opsional boleh kosong', () => {
  const parsed = customerRegistrationSchema.parse({ ...validCustomer, phone: undefined })
  assert.equal(parsed.phone, undefined)
})

test('registrasi owner mewajibkan kode setup dan membuang role dari klien', () => {
  const base = { ...validCustomer, setupKey: 'kode-setup-panjang' }

  const parsed = ownerRegistrationSchema.parse({ ...base, role: 'owner' })
  assert.equal('role' in parsed, false)
  assert.equal(parsed.setupKey, 'kode-setup-panjang')

  const missingKey = ownerRegistrationSchema.safeParse({ ...validCustomer, setupKey: '' })
  assert.equal(missingKey.success, false)
})

test('permintaan reset password menormalkan email dan menolak email tidak valid', () => {
  assert.deepEqual(passwordResetRequestSchema.parse({ email: 'Owner@Example.com' }), {
    email: 'owner@example.com',
  })
  assert.equal(passwordResetRequestSchema.safeParse({ email: 'x' }).success, false)
})

test('reset password baru mewajibkan konfirmasi cocok', () => {
  assert.equal(
    passwordResetSchema.safeParse({
      password: 'sandibaru123',
      confirmPassword: 'sandibaru123',
    }).success,
    true,
  )
  assert.equal(
    passwordResetSchema.safeParse({
      password: 'sandibaru123',
      confirmPassword: 'sandilain123',
    }).success,
    false,
  )
})
