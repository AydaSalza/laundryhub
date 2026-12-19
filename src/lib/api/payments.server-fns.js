import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import {
  requireRole,
  requireUser,
  throwIfError,
} from '@/lib/server/authz.server'
import { throwRpcError } from '@/lib/server/rpc.server'
import { PAYMENT_METHODS } from '@/lib/constants'
import { roundMoney, toNumber } from '@/lib/money'

/** Pembayaran satu pesanan (RLS menentukan boleh dilihat atau tidak). */
export const listPayments = createServerFn({ method: 'GET' })
  .validator(z.object({ orderId: z.uuid() }))
  .handler(async ({ data }) => {
    const { supabase } = await requireUser()

    const { data: payments, error } = await supabase
      .from('payments')
      .select(
        'id, amount, payment_method, reference_no, payment_date, notes, recorded_by',
      )
      .eq('order_id', data.orderId)
      .order('payment_date', { ascending: true })

    throwIfError(error, 'Gagal memuat pembayaran')

    return (payments ?? []).map((payment) => ({
      ...payment,
      amount: toNumber(payment.amount),
    }))
  })

/** Catat pembayaran (bisa bertahap). Hanya staff yang boleh mencatat. */
export const recordPayment = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      orderId: z.uuid(),
      amount: z.number().positive().max(9999999999.99).multipleOf(0.01),
      paymentMethod: z.enum(PAYMENT_METHODS),
      referenceNo: z.string().max(100).nullable().optional(),
      paymentDate: z.string().datetime().optional(),
      notes: z.string().max(1000).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireRole('employee')

    const { data: payment, error } = await supabase.rpc('record_payment', {
      p_order_id: data.orderId,
      p_amount: data.amount,
      p_payment_method: data.paymentMethod,
      p_reference_no: data.referenceNo ?? null,
      p_payment_date: data.paymentDate ?? null,
      p_notes: data.notes ?? null,
    })

    throwRpcError(error, 'Gagal mencatat pembayaran')

    return {
      id: payment.id,
      amount: toNumber(payment.amount),
      paymentMethod: payment.payment_method,
      referenceNo: payment.reference_no,
      paymentDate: payment.payment_date,
      notes: payment.notes,
      recordedBy: payment.recorded_by,
      remainingAfterPayment: roundMoney(
        toNumber(payment.remaining_after_payment),
      ),
    }
  })
