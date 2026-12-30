import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { AppError } from "./errors";

const COOKIE = "khata_session";
const SESSION_DAYS = 90;
const FREE_ATTEMPTS = 5;
const MAX_LOCK_MINUTES = 15;

const derive = promisify<string, Buffer, number, { N: number; r: number; p: number; maxmem: number }, Buffer>(scrypt);
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, COST);
  return `${salt.toString("base64")}:${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(":").map((part) => Buffer.from(part, "base64"));
  return timingSafeEqual(key, await derive(password, salt, key.length, COST));
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function ownerExists(): Promise<boolean> {
  const [row] = await getDb().select({ id: users.id }).from(users).limit(1);
  return row !== undefined;
}

/** On a live site the first visitor could be a stranger, so a code is required there. */
export const setupNeedsCode = () => process.env.NODE_ENV === "production";

export async function createOwner(username: string, password: string, setupCode: string) {
  if (setupNeedsCode()) {
    const expected = process.env.SETUP_CODE;
    if (!expected) {
      throw new AppError(503, "setup_unavailable", "SETUP_CODE is not set on the server.");
    }
    const same = timingSafeEqual(Buffer.from(hashToken(setupCode)), Buffer.from(hashToken(expected)));
    if (!same) throw new AppError(403, "wrong_code", "The setup code is not correct.");
  }
  const [user] = await getDb()
    .insert(users)
    .values({ username, passwordHash: await hashPassword(password) })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!user) throw new AppError(409, "owner_exists", "The owner login already exists. Log in instead.");
  await startSession(user.id);
}

/** Checks a password and slows down guessing. Used for logging in and for changing the login. */
async function checkPassword(user: typeof users.$inferSelect, password: string, wrong: AppError) {
  const db = getDb();
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError(429, "locked", "Too many wrong tries. Wait a few minutes and try again.");
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    await db
      .update(users)
      .set({
        failedLogins: sql`${users.failedLogins} + 1`,
        lockedUntil: sql`case when ${users.failedLogins} + 1 >= ${FREE_ATTEMPTS}
          then now() + least(power(2, least(${users.failedLogins} + 1 - ${FREE_ATTEMPTS}, 10)), ${MAX_LOCK_MINUTES}) * interval '1 minute'
          end`,
      })
      .where(eq(users.id, user.id));
    throw wrong;
  }
  await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, user.id));
}

export async function logIn(username: string, password: string) {
  const [user] = await getDb().select().from(users).where(eq(users.username, username));
  const wrong = new AppError(401, "wrong_login", "The email, username or password is not correct.");
  if (!user) {
    await hashPassword(password); // Same delay as a real check, so usernames cannot be guessed.
    throw wrong;
  }
  await checkPassword(user, password, wrong);
  await startSession(user.id);
}

/** Needs the current password. Every other device that was logged in is logged out. */
async function changeLogin(
  current: string,
  change: (user: typeof users.$inferSelect) => Promise<Partial<typeof users.$inferInsert>>,
) {
  const token = (await cookies()).get(COOKIE)?.value;
  const loggedIn = await getUser();
  if (!token || !loggedIn) throw new AppError(401, "logged_out", "You are logged out. Log in and try again.");
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, loggedIn.id));
  await checkPassword(
    user,
    current,
    new AppError(400, "wrong_password", "The current password is not correct.", { field: "current" }),
  );
  const values = await change(user);
  await db.transaction(async (tx) => {
    await tx.update(users).set(values).where(eq(users.id, user.id));
    await tx
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), ne(sessions.tokenHash, hashToken(token))));
  });
}

export const changePassword = (current: string, next: string) =>
  changeLogin(current, async () => ({ passwordHash: await hashPassword(next) }));

/** The email is kept as the username, so it is what the owner types to log in. */
export const changeEmail = (current: string, next: string) =>
  changeLogin(current, async (user) => {
    if (user.username === next) {
      throw new AppError(400, "same_email", "This is already your login email.", { field: "next" });
    }
    return { username: next };
  });

async function startSession(userId: string) {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function logOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  jar.delete(COOKIE);
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [user] = await getDb()
    .select({ id: users.id, username: users.username })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return user ?? null;
});

/** Every page calls this itself: a layout is not re-run on each navigation. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}
