import {
  pgEnum,
  pgSchema,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

/** `auth.users` adalah tabel milik Supabase Auth, bukan tabel aplikasi. */
const authUsers = pgSchema('auth').table('users', {
  id: uuid('id').primaryKey(),
})

export const userRoles = pgEnum('user_role', ['owner', 'employee', 'customer'])

export const profiles = pgTable('profiles', {
  id: uuid('id')
    .primaryKey()
    .references(() => authUsers.id, { onDelete: 'cascade' }),

  fullName: varchar('full_name', { length: 150 }).notNull(),

  phone: varchar('phone', { length: 30 }),

  role: userRoles('role').notNull().default('customer'),

  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})
