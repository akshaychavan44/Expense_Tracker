import { deleteSchema, paymentSchema } from "@/lib/schemas";
import { entryId, handler } from "@/server/api";
import { deletePayment, updatePayment } from "@/server/payments";

export const PUT = handler(paymentSchema, (input, params: { id: string }) => updatePayment(entryId(params), input));
export const DELETE = handler(deleteSchema, (_, params: { id: string }) => deletePayment(entryId(params)));
