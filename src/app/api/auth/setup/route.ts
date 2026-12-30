import { setupSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { createOwner } from "@/server/auth";

export const POST = handler(
  setupSchema,
  ({ username, password, setupCode }) => createOwner(username, password, setupCode),
  { public: true },
);
