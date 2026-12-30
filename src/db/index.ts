import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// Reused across hot reloads in development, which would otherwise leak connections.
const globalForDb = globalThis as unknown as { khataDb?: Db };

function connect(): Db {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  }
  const pool = new Pool({ connectionString, max: 5 });
  // Closes idle connections before Vercel pauses the server. Does nothing elsewhere.
  attachDatabasePool(pool);
  return drizzle(pool, { schema });
}

export function getDb(): Db {
  return (globalForDb.khataDb ??= connect());
}
