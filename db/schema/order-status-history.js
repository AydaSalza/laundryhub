import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

import { orders } from './orders.js'
import { profiles } from './profiles.js'
import { orderStatuses } from './orders.js'

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),

    changedBy: uuid('changed_by')
      .notNull()
      .references(() => profiles.id, { onDelete: 'restrict' }),

    status: orderStatuses('status').notNull(),

    note: text('note'),

    changedAt: timestamp('changed_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('order_status_history_order_id_idx').on(table.orderId),
    index('order_status_history_changed_by_idx').on(table.changedBy),
  ],
)
