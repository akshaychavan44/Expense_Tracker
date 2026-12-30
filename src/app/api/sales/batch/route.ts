import { z } from "zod";
import { saleSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { createSales } from "@/server/sales";

const batchSchema = z.object({ sales: z.array(saleSchema).min(1).max(20) });

export const POST = handler(batchSchema, ({ sales }) => createSales(sales));
