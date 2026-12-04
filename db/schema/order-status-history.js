import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { orders } from "./orders.js";
import { profiles } from "./profiles.js";

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    changedBy: uuid("changed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    status: varchar("status", { length: 20 }).notNull(),
    note: text("note"),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "order_status_history_status_check",
      sql`${table.status} IN ('received', 'washing', 'drying', 'ironing', 'completed', 'cancelled')`
    ),
    index("idx_order_status_history_order_id_changed_at").on(
      table.orderId,
      table.changedAt.desc()
    ),
  ]
);
