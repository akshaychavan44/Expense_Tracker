import { loginSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { logIn } from "@/server/auth";

export const POST = handler(loginSchema, ({ username, password }) => logIn(username, password), { public: true });
