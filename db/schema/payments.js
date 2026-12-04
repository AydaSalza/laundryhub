import {
  pgTable,
  uuid,
  numeric,
  varchar,
  timestamp,
  text,
  check,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { orders } from "./orders.js";
import { profiles } from "./profiles.js";

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: varchar("payment_method", { length: 20 }).notNull(),
    referenceNo: varchar("reference_no", { length: 100 }),
    paymentDate: timestamp("payment_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("payments_amount_positive", sql`${table.amount} > 0`),
    check(
      "payments_method_check",
      sql`${table.paymentMethod} IN ('cash', 'transfer', 'qris', 'other')`
    ),
    index("idx_payments_order_id").on(table.orderId),
    index("idx_payments_payment_date").on(table.paymentDate),
  ]
);
