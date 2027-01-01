// Applies the SQL in drizzle/ to the database named by DATABASE_URL_UNPOOLED.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL_UNPOOLED is not set. Add it to .env.local.");
  process.exit(1);
}

console.log(`Applying migrations to ${new URL(url).hostname} ...`);
try {
  await migrate(drizzle(neon(url)), { migrationsFolder: "./drizzle" });
  console.log("Migrations applied.");
} catch (error) {
  console.error("Migration failed:", error.cause?.message ?? error.message);
  process.exit(1);
}
