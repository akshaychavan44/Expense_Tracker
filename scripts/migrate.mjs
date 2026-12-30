import { pathToFileURL } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

export async function runMigrations(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  } finally {
    await pool.end();
  }
}

// `npm run db:migrate`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { VERCEL_ENV, DATABASE_URL_UNPOOLED, DATABASE_URL } = process.env;
  if (VERCEL_ENV && VERCEL_ENV !== "production") {
    // Trial builds of unfinished work must not change the shop's live tables.
    console.log(`Tables left unchanged for a ${VERCEL_ENV} build.`);
  } else {
    const url = DATABASE_URL_UNPOOLED || DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set.");
    await runMigrations(url);
    console.log("Database tables are up to date.");
  }
}
