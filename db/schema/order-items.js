import {
  index,
  numeric,
  pgTable,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

import { orders } from './orders.js'
import { services } from './services.js'

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),

    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),

    // Snapshot: harga/nama layanan tidak berubah meski master data diubah.
    serviceNameSnapshot: varchar('service_name_snapshot', { length: 150 })
      .notNull(),

    unitSnapshot: varchar('unit_snapshot', { length: 20 }).notNull(),

    quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull(),

    unitPrice: numeric('unit_price', { precision: 12, scale: 2 }).notNull(),

    lineTotal: numeric('line_total', { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_service_id_idx').on(table.serviceId),
  ],
)
