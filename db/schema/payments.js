import {
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

import { orders } from './orders.js'
import { profiles } from './profiles.js'

export const paymentMethods = pgEnum('payment_method', [
  'cash',
  'transfer',
  'qris',
])

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),

    recordedBy: uuid('recorded_by')
      .notNull()
      .references(() => profiles.id, { onDelete: 'restrict' }),

    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),

    paymentMethod: paymentMethods('payment_method').notNull(),

    referenceNo: varchar('reference_no', { length: 100 }),

    paymentDate: timestamp('payment_date', { withTimezone: true })
      .defaultNow()
      .notNull(),

    notes: text('notes'),
  },
  (table) => [
    index('payments_order_id_idx').on(table.orderId),
    index('payments_recorded_by_idx').on(table.recordedBy),
    index('payments_payment_date_idx').on(table.paymentDate),
  ],
)
