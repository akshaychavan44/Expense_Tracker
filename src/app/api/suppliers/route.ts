import { supplierSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { createSupplier } from "@/server/catalog";

export const POST = handler(supplierSchema, (input) => createSupplier(input));
