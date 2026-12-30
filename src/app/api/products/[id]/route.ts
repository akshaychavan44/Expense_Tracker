import { productSchema } from "@/lib/schemas";
import { entryId, handler } from "@/server/api";
import { renameProduct } from "@/server/catalog";

export const PUT = handler(productSchema, ({ name }, params: { id: string }) => renameProduct(entryId(params), name));
