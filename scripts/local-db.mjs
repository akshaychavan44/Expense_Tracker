// Starts the local PostgreSQL used for development and tests.
// Data lives outside the project because the project folder is synced by OneDrive,
// and syncing a running database's files can corrupt it.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const PORT = 5544;
const HOME = join(homedir(), ".khade-khata");
const DATA_DIR = join(HOME, "pgdata");
export const localUrl = (database) =>
  `postgres://postgres:postgres@localhost:${PORT}/${database}`;

/** The PostgreSQL programs that the embedded-postgres package installs for this computer. */
async function programs() {
  const system = process.platform === "win32" ? "windows" : process.platform;
  return import(`@embedded-postgres/${system}-${process.arch}`);
}

function run(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: "ignore", windowsHide: true });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`Local database: ${args[0]} failed. See ${join(HOME, "log.txt")}`)),
    );
  });
}

async function canConnect() {
  const client = new pg.Client({
    connectionString: localUrl("postgres"),
    connectionTimeoutMillis: 2000,
  });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

/** Returns a stop function. If the database is already running, it is left running. */
export async function startLocalDb() {
  if (await canConnect()) return async () => {};
  const { initdb, pg_ctl } = await programs();
  if (!existsSync(join(DATA_DIR, "PG_VERSION"))) {
    await mkdir(HOME, { recursive: true });
    const passwordFile = join(HOME, "initial-password");
    await writeFile(passwordFile, "postgres");
    try {
      await run(initdb, ["-D", DATA_DIR, "-U", "postgres", "-A", "scram-sha-256",
        `--pwfile=${passwordFile}`, "--encoding=UTF8", "--locale=C"]);
    } finally {
      await rm(passwordFile, { force: true });
    }
  }
  await run(pg_ctl, ["start", "-w", "-D", DATA_DIR, "-o", `-p ${PORT}`, "-l", join(HOME, "log.txt")]);
  return () => run(pg_ctl, ["stop", "-w", "-m", "fast", "-D", DATA_DIR]);
}

export async function ensureDatabase(name) {
  const client = new pg.Client({ connectionString: localUrl("postgres") });
  await client.connect();
  try {
    const found = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (found.rowCount === 0) await client.query(`create database ${pg.escapeIdentifier(name)}`);
  } finally {
    await client.end();
  }
}
