import "server-only";
import { isDay, today as dayNow } from "@/lib/dates";
import { askGemini } from "@/lib/gemini";
import { HELP } from "@/lib/help";
import { fromReply, type Understood } from "@/lib/understood";
import { getCatalog } from "./catalog";
import { AppError } from "./errors";
import { answerQuestion } from "./questions";

/** Enough for any shop this size; keeps one request small. Best sellers come first. */
const MOST_NAMES = 500;

export async function understand(heard: string[]): Promise<Understood> {
  const key = process.env.GEMINI_API_KEY;
  // The phone then falls back to its own reading of the sentence.
  if (!key) throw new AppError(503, "no_ai", "Smart voice is not set up.");
  const catalog = await getCatalog();
  const today = dayNow();
  const { reply } = await askGemini(key, {
    heard,
    today,
    products: catalog.products.slice(0, MOST_NAMES).map((item) => item.name),
    suppliers: catalog.suppliers.slice(0, MOST_NAMES).map((item) => item.name),
  }).catch((error: Error) => {
    console.error("Smart voice failed:", error.message);
    throw new AppError(503, "no_ai", "Smart voice did not answer.");
  });
  if (reply.intent !== "question") return fromReply(reply, heard, catalog, today);
  if (reply.question === "day_summary" || reply.question === "day_book") {
    const day = reply.from ?? reply.date ?? today;
    return { type: reply.question === "day_book" ? "book" : "summary", day: isDay(day) && day <= today ? day : today };
  }
  if (reply.question === "help") return { type: "answer", sentences: HELP[reply.help_topic ?? "features"] };
  return { type: "answer", sentences: await answerQuestion(reply, today) };
}
