import { stockSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { adjustStock } from "@/server/stock";

export const POST = handler(stockSchema, (input) => adjustStock(input));
