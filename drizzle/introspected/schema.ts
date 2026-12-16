import { pgTable, pgPolicy, uuid, text, numeric, boolean, timestamp, foreignKey, varchar, index, unique, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const orderStatus = pgEnum("order_status", ['received', 'washing', 'drying', 'ironing', 'completed'])
export const paymentMethod = pgEnum("payment_method", ['cash', 'transfer', 'qris'])
export const userRole = pgEnum("user_role", ['owner', 'employee', 'customer'])


export const services = pgTable("services", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	unit: text().notNull(),
	price: numeric({ precision: 12, scale:  2 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	pgPolicy("services_delete_owner", { as: "permissive", for: "delete", to: ["authenticated"], using: sql`(current_user_role() = 'owner'::user_role)` }),
	pgPolicy("services_update_owner", { as: "permissive", for: "update", to: ["authenticated"] }),
	pgPolicy("services_insert_owner", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("services_select", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const profiles = pgTable("profiles", {
	id: uuid().primaryKey().notNull(),
	fullName: varchar("full_name", { length: 150 }).notNull(),
	phone: varchar({ length: 30 }),
	role: userRole().default('customer').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.id],
			foreignColumns: [users.id],
			name: "profiles_id_users_id_fk"
		}).onDelete("cascade"),
	pgPolicy("profiles_update_self", { as: "permissive", for: "update", to: ["authenticated"], using: sql`(id = auth.uid())`, withCheck: sql`((id = auth.uid()) AND (role = current_user_role()))`  }),
	pgPolicy("profiles_insert_self", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("profiles_select", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const orders = pgTable("orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderCode: varchar("order_code", { length: 50 }).notNull(),
	customerId: uuid("customer_id").notNull(),
	employeeId: uuid("employee_id").notNull(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	estimatedCompletedAt: timestamp("estimated_completed_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	status: orderStatus().default('received').notNull(),
	totalAmount: numeric("total_amount", { precision: 12, scale:  2 }).default('0.00').notNull(),
	notes: varchar({ length: 1000 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("orders_customer_id_idx").using("btree", table.customerId.asc().nullsLast().op("uuid_ops")),
	index("orders_employee_id_idx").using("btree", table.employeeId.asc().nullsLast().op("uuid_ops")),
	index("orders_received_at_idx").using("btree", table.receivedAt.asc().nullsLast().op("timestamptz_ops")),
	index("orders_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [profiles.id],
			name: "orders_customer_id_profiles_id_fk"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [profiles.id],
			name: "orders_employee_id_profiles_id_fk"
		}).onDelete("restrict"),
	unique("orders_order_code_unique").on(table.orderCode),
	pgPolicy("orders_delete_employee", { as: "permissive", for: "delete", to: ["authenticated"], using: sql`(current_user_role() = 'employee'::user_role)` }),
	pgPolicy("orders_update_employee", { as: "permissive", for: "update", to: ["authenticated"] }),
	pgPolicy("orders_insert_employee", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("orders_select", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const orderItems = pgTable("order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	serviceId: uuid("service_id").notNull(),
	serviceNameSnapshot: varchar("service_name_snapshot", { length: 150 }).notNull(),
	unitSnapshot: varchar("unit_snapshot", { length: 20 }).notNull(),
	quantity: numeric({ precision: 10, scale:  2 }).notNull(),
	unitPrice: numeric("unit_price", { precision: 12, scale:  2 }).notNull(),
	lineTotal: numeric("line_total", { precision: 12, scale:  2 }).notNull(),
}, (table) => [
	index("order_items_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("order_items_service_id_idx").using("btree", table.serviceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_items_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.serviceId],
			foreignColumns: [services.id],
			name: "order_items_service_id_services_id_fk"
		}).onDelete("restrict"),
	pgPolicy("order_items_delete_employee", { as: "permissive", for: "delete", to: ["authenticated"], using: sql`(current_user_role() = 'employee'::user_role)` }),
	pgPolicy("order_items_update_employee", { as: "permissive", for: "update", to: ["authenticated"] }),
	pgPolicy("order_items_insert_employee", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("order_items_select", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const orderStatusHistory = pgTable("order_status_history", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	changedBy: uuid("changed_by").notNull(),
	status: orderStatus().notNull(),
	note: text(),
	changedAt: timestamp("changed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("order_status_history_changed_by_idx").using("btree", table.changedBy.asc().nullsLast().op("uuid_ops")),
	index("order_status_history_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.changedBy],
			foreignColumns: [profiles.id],
			name: "order_status_history_changed_by_profiles_id_fk"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_status_history_order_id_orders_id_fk"
		}).onDelete("cascade"),
	pgPolicy("order_status_history_insert_employee", { as: "permissive", for: "insert", to: ["authenticated"], withCheck: sql`((current_user_role() = 'employee'::user_role) AND (changed_by = auth.uid()))`  }),
	pgPolicy("order_status_history_select", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const payments = pgTable("payments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	recordedBy: uuid("recorded_by").notNull(),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	paymentMethod: paymentMethod("payment_method").notNull(),
	referenceNo: varchar("reference_no", { length: 100 }),
	paymentDate: timestamp("payment_date", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	notes: text(),
}, (table) => [
	index("payments_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("payments_payment_date_idx").using("btree", table.paymentDate.asc().nullsLast().op("timestamptz_ops")),
	index("payments_recorded_by_idx").using("btree", table.recordedBy.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payments_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [profiles.id],
			name: "payments_recorded_by_profiles_id_fk"
		}).onDelete("restrict"),
	pgPolicy("payments_insert_employee", { as: "permissive", for: "insert", to: ["authenticated"], withCheck: sql`((current_user_role() = 'employee'::user_role) AND (recorded_by = auth.uid()))`  }),
	pgPolicy("payments_select", { as: "permissive", for: "select", to: ["authenticated"] }),
]);
