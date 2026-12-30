import { deleteSchema, supplierSchema } from "@/lib/schemas";
import { entryId, handler } from "@/server/api";
import { deleteSupplier, updateSupplier } from "@/server/catalog";

export const PUT = handler(supplierSchema, (input, params: { id: string }) => updateSupplier(entryId(params), input));
export const DELETE = handler(deleteSchema, (_, params: { id: string }) => deleteSupplier(entryId(params)));
