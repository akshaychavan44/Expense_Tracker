// `npm run dev`: starts the local database (when that is what DATABASE_URL points to),
// brings its tables up to date, then starts the app.
import { spawn } from "node:child_process";
import { ensureDatabase, localUrl, startLocalDb } from "./local-db.mjs";
import { runMigrations } from "./migrate.mjs";

let stopDb = async () => {};
const database = /^postgres:.*@localhost:5544\/(\w+)$/.exec(process.env.DATABASE_URL ?? "")?.[1];
if (database) {
  console.log("Starting the local database...");
  stopDb = await startLocalDb();
  await ensureDatabase(database);
  await runMigrations(localUrl(database));
}

const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)],
  { stdio: "inherit" },
);
app.on("exit", async (code) => {
  await stopDb();
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => app.kill(signal));
