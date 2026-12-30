import { ensureDatabase, localUrl, startLocalDb } from "../scripts/local-db.mjs";
import { runMigrations } from "../scripts/migrate.mjs";

// The tests use their own database. The shop's data is in "khata" and is never touched.
export default async function setup() {
  const stop = await startLocalDb();
  await ensureDatabase("khata_test");
  await runMigrations(localUrl("khata_test"));
  process.env.DATABASE_URL = localUrl("khata_test");
  return stop;
}
