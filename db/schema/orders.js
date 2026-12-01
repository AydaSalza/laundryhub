import {
  index,
  numeric,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

import { profiles } from './profiles.js'

export const orderStatuses = pgEnum('order_status', [
  'received',
  'washing',
  'drying',
  'ironing',
  'completed',
])

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    orderCode: varchar('order_code', { length: 50 }).notNull().unique(),

    customerId: uuid('customer_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'restrict' }),

    employeeId: uuid('employee_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'restrict' }),

    receivedAt: timestamp('received_at', { withTimezone: true })
      .defaultNow()
      .notNull(),

    estimatedCompletedAt: timestamp('estimated_completed_at', {
      withTimezone: true,
    }),

    completedAt: timestamp('completed_at', { withTimezone: true }),

    status: orderStatuses('status').notNull().default('received'),

    totalAmount: numeric('total_amount', { precision: 12, scale: 2 })
      .notNull()
      .default('0.00'),

    notes: varchar('notes', { length: 1000 }),

    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('orders_customer_id_idx').on(table.customerId),
    index('orders_employee_id_idx').on(table.employeeId),
    index('orders_status_idx').on(table.status),
    index('orders_received_at_idx').on(table.receivedAt),
  ],
)
