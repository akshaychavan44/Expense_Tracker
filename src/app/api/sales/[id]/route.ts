import { deleteSchema, saleSchema } from "@/lib/schemas";
import { entryId, handler } from "@/server/api";
import { deleteSale, updateSale } from "@/server/sales";

export const PUT = handler(saleSchema, (input, params: { id: string }) => updateSale(entryId(params), input));
export const DELETE = handler(deleteSchema, (_, params: { id: string }) => deleteSale(entryId(params)));
