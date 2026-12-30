import { z } from "zod";
import { PURPOSES } from "@/lib/voice";
import { handler } from "@/server/api";
import { getTranslate } from "@/server/language";
import { understand } from "@/server/understand";

const heardSchema = z.object({ heard: z.array(z.string().trim().min(1).max(500)).min(1).max(5), mic: z.enum(PURPOSES).optional() });

export const POST = handler(heardSchema, async ({ heard, mic }) => understand(heard, mic, await getTranslate()));
