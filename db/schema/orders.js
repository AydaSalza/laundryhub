import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  numeric,
  text,
  check,
  unique,
  index,
  pgSequence,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./profiles.js";

export const orderCodeSeq = pgSequence("order_code_seq");

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderCode: varchar("order_code", { length: 30 })
      .notNull()
      .default(
        sql`'LH-' || to_char(CURRENT_TIMESTAMP, 'YYYYMMDD') || '-' || lpad(nextval('public.order_code_seq')::text, 6, '0')`
      ),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    estimatedCompletedAt: timestamp("estimated_completed_at", {
      withTimezone: true,
    }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    status: varchar("status", { length: 20 }).notNull().default("received"),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("orders_order_code_unique").on(table.orderCode),
    check(
      "orders_status_check",
      sql`${table.status} IN ('received', 'washing', 'drying', 'ironing', 'completed', 'cancelled')`
    ),
    check("orders_total_amount_nonnegative", sql`${table.totalAmount} >= 0`),
    index("idx_orders_customer_id").on(table.customerId),
    index("idx_orders_employee_id").on(table.employeeId),
    index("idx_orders_status").on(table.status),
    index("idx_orders_received_at").on(table.receivedAt),
  ]
);
