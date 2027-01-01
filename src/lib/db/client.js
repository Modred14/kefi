import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { requireEnv } from "../env.js";

let db;

export function getDb() {
  db ??= drizzle(neon(requireEnv("DATABASE_URL")));
  return db;
}
