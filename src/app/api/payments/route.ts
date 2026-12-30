import { paymentSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { createPayment } from "@/server/payments";

export const POST = handler(paymentSchema, (input) => createPayment(input));
