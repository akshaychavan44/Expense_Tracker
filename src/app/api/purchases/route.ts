import { purchaseSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { createPurchase } from "@/server/purchases";

export const POST = handler(purchaseSchema, (input) => createPurchase(input));
