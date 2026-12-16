
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",

  // Simpan hasil introspection di folder terpisah
  out: "./drizzle/introspected",

  dbCredentials: {
    url: process.env.MIGRATION_DATABASE_URL,
  },

  // Hanya baca schema public dan enam tabel LaundryHub
  schemaFilter: ["public"],

  tablesFilter: [
    "profiles",
    "services",
    "orders",
    "order_items",
    "order_status_history",
    "payments",
  ],

  introspect: {
    casing: "camel",
  },
});
