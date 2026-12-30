import { z } from "zod";
import { stockSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { adjustStocks } from "@/server/stock";

const batchSchema = z.object({ stock: z.array(stockSchema).min(1).max(20) });

export const POST = handler(batchSchema, ({ stock }) => adjustStocks(stock));
