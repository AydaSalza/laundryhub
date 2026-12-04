import { relations } from "drizzle-orm/relations";
import { usersInAuth, profiles, orders, orderItems, services, orderStatusHistory, payments } from "./schema";

export const profilesRelations = relations(profiles, ({one, many}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [profiles.id],
		references: [usersInAuth.id]
	}),
	orders_customerId: many(orders, {
		relationName: "orders_customerId_profiles_id"
	}),
	orders_employeeId: many(orders, {
		relationName: "orders_employeeId_profiles_id"
	}),
	orderStatusHistories: many(orderStatusHistory),
	payments: many(payments),
}));

export const usersInAuthRelations = relations(usersInAuth, ({many}) => ({
	profiles: many(profiles),
}));

export const ordersRelations = relations(orders, ({one, many}) => ({
	profile_customerId: one(profiles, {
		fields: [orders.customerId],
		references: [profiles.id],
		relationName: "orders_customerId_profiles_id"
	}),
	profile_employeeId: one(profiles, {
		fields: [orders.employeeId],
		references: [profiles.id],
		relationName: "orders_employeeId_profiles_id"
	}),
	orderItems: many(orderItems),
	orderStatusHistories: many(orderStatusHistory),
	payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({one}) => ({
	order: one(orders, {
		fields: [orderItems.orderId],
		references: [orders.id]
	}),
	service: one(services, {
		fields: [orderItems.serviceId],
		references: [services.id]
	}),
}));

export const servicesRelations = relations(services, ({many}) => ({
	orderItems: many(orderItems),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({one}) => ({
	profile: one(profiles, {
		fields: [orderStatusHistory.changedBy],
		references: [profiles.id]
	}),
	order: one(orders, {
		fields: [orderStatusHistory.orderId],
		references: [orders.id]
	}),
}));

export const paymentsRelations = relations(payments, ({one}) => ({
	order: one(orders, {
		fields: [payments.orderId],
		references: [orders.id]
	}),
	profile: one(profiles, {
		fields: [payments.recordedBy],
		references: [profiles.id]
	}),
}));