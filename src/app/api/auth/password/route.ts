import { passwordSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { changePassword } from "@/server/auth";

export const PUT = handler(passwordSchema, ({ current, next }) => changePassword(current, next));
