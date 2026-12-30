import { supplierSchema } from "@/lib/schemas";
import { entryId, handler } from "@/server/api";
import { updateSupplier } from "@/server/catalog";

export const PUT = handler(supplierSchema, (input, params: { id: string }) => updateSupplier(entryId(params), input));
