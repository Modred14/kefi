import { defineConfig } from "drizzle-kit";

// Used only to generate SQL from the schema. Migrations are applied by scripts/migrate.mjs.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.js",
  out: "./drizzle",
});
