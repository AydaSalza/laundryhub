import {
  pgTable,
  uuid,
  varchar,
  numeric,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { orders } from "./orders.js";
import { services } from "./services.js";

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    serviceNameSnapshot: varchar("service_name_snapshot", { length: 255 }).notNull(),
    unitSnapshot: varchar("unit_snapshot", { length: 30 }).notNull(),
    quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 })
      .generatedAlwaysAs(sql`round(quantity * unit_price, 2)`),
  },
  (table) => [
    check("order_items_quantity_positive", sql`${table.quantity} > 0`),
    check("order_items_unit_price_nonnegative", sql`${table.unitPrice} >= 0`),
    index("idx_order_items_order_id").on(table.orderId),
    index("idx_order_items_service_id").on(table.serviceId),
  ]
);
