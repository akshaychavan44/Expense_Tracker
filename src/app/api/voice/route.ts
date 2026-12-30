import { z } from "zod";
import { handler } from "@/server/api";
import { understand } from "@/server/understand";

const heardSchema = z.object({ heard: z.array(z.string().trim().min(1).max(500)).min(1).max(5) });

export const POST = handler(heardSchema, ({ heard }) => understand(heard));
