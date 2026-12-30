import { sql } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { emailSchema, loginSchema, passwordSchema } from "@/lib/schemas";
import { changeEmail, changePassword, createOwner, getUser, logIn } from "@/server/auth";

/** Stands in for the browser's cookies. Swapping the jar means using another device. */
let jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));

beforeEach(async () => {
  const { rows } = await getDb().execute<{ name: string }>(sql`select current_database() as name`);
  if (rows[0].name !== "khata_test") throw new Error("Refusing to clear a database that is not the test one.");
  await getDb().execute(sql`truncate users cascade`);
  jar = new Map();
  await createOwner("owner", "first-password", "");
});

it("changes the password only when the current one is right", async () => {
  await expect(changePassword("not-the-password", "second-password")).rejects.toMatchObject({ code: "wrong_password" });
  await logIn("owner", "first-password");
  await changePassword("first-password", "second-password");
  await expect(logIn("owner", "first-password")).rejects.toMatchObject({ code: "wrong_login" });
  await logIn("owner", "second-password");
});

it("logs out other devices but not this one", async () => {
  const thisDevice = jar;
  const otherDevice = (jar = new Map());
  await logIn("owner", "first-password");
  expect(await getUser()).not.toBeNull();
  jar = thisDevice;
  await changePassword("first-password", "second-password");
  expect(await getUser()).not.toBeNull();
  jar = otherDevice;
  expect(await getUser()).toBeNull();
  await expect(changePassword("second-password", "third-password")).rejects.toMatchObject({ code: "logged_out" });
});

it("stops guessing of the current password", async () => {
  for (let i = 0; i < 5; i++) {
    await expect(changePassword(`guess-${i}`, "second-password")).rejects.toMatchObject({ code: "wrong_password" });
  }
  await expect(changePassword("first-password", "second-password")).rejects.toMatchObject({ code: "locked" });
});

it("rejects a new password that is short, mistyped or unchanged", () => {
  const field = (next: string, repeat: string) =>
    passwordSchema.safeParse({ current: "first-password", next, repeat }).error?.issues[0].path[0];
  expect(field("short", "short")).toBe("next");
  expect(field("second-password", "second-pasword")).toBe("repeat");
  expect(field("first-password", "first-password")).toBe("next");
});

it("changes the login email only when the password is right", async () => {
  await expect(changeEmail("not-the-password", "new@shop.in")).rejects.toMatchObject({ code: "wrong_password" });
  await logIn("owner", "first-password");
  await changeEmail("first-password", "new@shop.in");
  expect(await getUser()).toMatchObject({ username: "new@shop.in" });
  await expect(logIn("owner", "first-password")).rejects.toMatchObject({ code: "wrong_login" });
  await logIn("new@shop.in", "first-password");
  await expect(changeEmail("first-password", "new@shop.in")).rejects.toMatchObject({ code: "same_email" });
});

it("logs out other devices when the email changes", async () => {
  const thisDevice = jar;
  const otherDevice = (jar = new Map());
  await logIn("owner", "first-password");
  jar = thisDevice;
  await changeEmail("first-password", "new@shop.in");
  expect(await getUser()).not.toBeNull();
  jar = otherDevice;
  expect(await getUser()).toBeNull();
});

it("rejects a new email that is wrong or mistyped, and allows every accepted one at login", () => {
  const check = (next: string, repeat: string) => emailSchema.safeParse({ current: "first-password", next, repeat });
  expect(check("not an email", "not an email").error?.issues[0].path[0]).toBe("next");
  expect(check("new@shop.in", "nwe@shop.in").error?.issues[0].path[0]).toBe("repeat");
  const long = `${"a".repeat(50)}@shop.in`;
  const saved = check(` ${long.toUpperCase()} `, long).data?.next;
  expect(saved).toBe(long);
  expect(loginSchema.parse({ username: `${long} `, password: "x" }).username).toBe(saved);
});
