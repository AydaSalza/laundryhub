import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Supabase Auth remains the source of credentials.
// The FK to auth.users is added in the custom SQL migration.
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 25 }),
    role: varchar("role", { length: 20 }).notNull().default("customer"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "profiles_role_check",
      sql`${table.role} IN ('owner', 'employee', 'customer')`
    ),
  ]
);
