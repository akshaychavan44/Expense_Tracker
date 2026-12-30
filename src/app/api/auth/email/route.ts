import { emailSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { changeEmail } from "@/server/auth";

export const PUT = handler(emailSchema, ({ current, next }) => changeEmail(current, next));
