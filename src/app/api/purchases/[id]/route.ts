import { deleteSchema, purchaseSchema } from "@/lib/schemas";
import { entryId, handler } from "@/server/api";
import { deletePurchase, updatePurchase } from "@/server/purchases";

export const PUT = handler(purchaseSchema, (input, params: { id: string }) => updatePurchase(entryId(params), input));
export const DELETE = handler(deleteSchema, (input, params: { id: string }) =>
  deletePurchase(entryId(params), input.allowAdvance),
);
