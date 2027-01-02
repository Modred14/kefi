// Applies the SQL in drizzle/ to the database named by DATABASE_URL_UNPOOLED.
// All pending migrations run in one transaction: either every statement applies or none does.
import { neon } from "@neondatabase/serverless";
import { readMigrationFiles } from "drizzle-orm/migrator";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL_UNPOOLED is not set. Add it to .env.local.");
  process.exit(1);
}

console.log(`Applying migrations to ${new URL(url).hostname} ...`);
try {
  const sql = neon(url);
  // The same bookkeeping table Drizzle uses, so Phase 1's history is recognised.
  await sql.query("CREATE SCHEMA IF NOT EXISTS drizzle");
  await sql.query(
    "CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)",
  );
  const [last] = await sql.query("SELECT created_at FROM drizzle.__drizzle_migrations ORDER BY created_at DESC LIMIT 1");
  const pending = readMigrationFiles({ migrationsFolder: "./drizzle" }).filter(
    (m) => !last || Number(last.created_at) < m.folderMillis,
  );
  if (!pending.length) {
    console.log("Nothing to apply. The database is up to date.");
  } else {
    await sql.transaction(
      pending.flatMap((m) => [
        ...m.sql.filter((statement) => statement.trim()).map((statement) => sql.query(statement)),
        sql.query("INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)", [m.hash, m.folderMillis]),
      ]),
    );
    console.log(`Applied ${pending.length} migration(s).`);
  }
} catch (error) {
  console.error("Migration failed, nothing was changed:", error.message);
  process.exit(1);
}
