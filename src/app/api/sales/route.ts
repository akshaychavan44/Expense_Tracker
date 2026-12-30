import { saleSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { createSale } from "@/server/sales";

export const POST = handler(saleSchema, (input) => createSale(input));
