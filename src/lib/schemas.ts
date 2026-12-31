import { z } from "zod";
import { isDay, today } from "./dates";
import { parseAmount } from "./money";
import { cleanName, cleanSize, nameKey } from "./names";

const amount = (message: string) =>
  z.string().transform((value, ctx) => {
    const parsed = parseAmount(value);
    if (parsed === null) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return parsed;
  });
const positiveAmount = (message: string) =>
  amount(message).refine((value) => value !== "0.00", message);

const id = z.uuid();
const day = z
  .string()
  .refine(isDay, "Choose a date.")
  .refine((value) => value <= today(), "The date cannot be in the future.");
const name = (message: string) =>
  z.string().max(80, "That name is too long.").transform(cleanName).refine((value) => nameKey(value) !== "", message);
const size = z.string().max(20, "That size is too long.").transform(cleanSize);
const quantity = z.number("Enter the quantity.").int("Enter a whole number of pieces.").min(1, "Enter the quantity.").max(100_000, "That quantity is too large.");
const method = z.enum(["cash", "upi", "bank"], "Choose Cash, UPI or Bank.");
/** Set only after the person confirmed that the supplier will be paid more than is owed. */
const allowAdvance = z.boolean().default(false);

/** Either a saved supplier, or the name of a new one. */
const supplier = z.union(
  [z.object({ id }), z.object({ name: name("Choose the supplier.") })],
  "Choose the supplier.",
);

export const saleSchema = z.object({
  id,
  date: day,
  product: name("Enter the product name."),
  size,
  quantity,
  amount: positiveAmount("Enter the amount the customer paid."),
  /** Optional: an empty box means the tag price was not noted. */
  tagPrice: z
    .union([z.literal("").transform(() => null), z.null(), positiveAmount("Check the tag price.")])
    .default(null),
  /** Only when it was typed while correcting a sale. Otherwise the cost comes from Stock. */
  cost: z.union([z.literal("").transform(() => null), positiveAmount("Check the cost price.")]).optional(),
});

export const purchaseSchema = z.object({
  id,
  supplier,
  billNumber: z.string().max(40, "That bill number is too long.").transform(cleanName),
  date: day,
  items: z
    .array(
      z.object({
        product: name("Enter the product name."),
        size,
        quantity,
        amount: amount("Enter the amount for each item."),
      }),
    )
    .min(1, "Add at least one item.")
    .max(100, "Split this into two bills."),
  total: positiveAmount("Enter the bill total."),
  paidNow: z.object({ id, amount: positiveAmount("Enter the amount paid."), method }).nullable().default(null),
  allowAdvance,
});

export const paymentSchema = z.object({
  id,
  supplierId: z.uuid("Choose the supplier."),
  amount: positiveAmount("Enter the amount paid."),
  method,
  date: day,
  allowAdvance,
});

export const supplierSchema = z.object({
  name: name("Enter the supplier name."),
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\+?[\d\s-]{7,16}$/.test(value), "Check the phone number."),
  openingBalance: amount("Enter the old balance, or 0."),
});

export const stockSchema = z.object({
  id,
  product: name("Enter the product name."),
  size,
  /** "added" puts new pieces on top of what is there; "count" says what is there. */
  reason: z.enum(["count", "added", "damaged", "returned"]),
  /** Null changes only the prices. */
  quantity: z.number("Enter the number of pieces.").int("Enter a whole number of pieces.").min(0).max(100_000, "That quantity is too large.").nullable(),
  /** Selling price of one piece. Left out: stays as it is. Empty: removed. */
  price: z.union([z.literal("").transform(() => null), positiveAmount("Check the price.")]).optional(),
  /** What the shop paid for one piece. Works the same way. */
  cost: z.union([z.literal("").transform(() => null), positiveAmount("Check the cost price.")]).optional(),
}).refine((value) => (value.quantity === null ? value.reason === "count" && (value.price !== undefined || value.cost !== undefined) : value.reason === "count" || value.quantity > 0), {
  message: "Enter the number of pieces.",
  path: ["quantity"],
});

export const productSchema = z.object({ name: name("Enter the product name.") });

/** Which size to take out of the stock list. */
export const stockItemSchema = z.object({ product: name("Enter the product name."), size });

export const deleteSchema = z.object({ allowAdvance });

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Enter your email or username.").max(254),
  password: z.string().min(1, "Enter your password.").max(200),
});

export const setupSchema = z.object({
  username: z.string().trim().toLowerCase().min(3, "Use at least 3 letters for the username.").max(40),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(200),
  setupCode: z.string().max(200).default(""),
});

/** The email is only the name typed to log in. The app never sends anything to it. */
export const emailSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(200),
    next: z.string().trim().toLowerCase().max(254, "That email is too long.").pipe(z.email("Check the new email.")),
    repeat: z.string().trim().toLowerCase().max(254),
  })
  .refine((value) => value.next === value.repeat, {
    message: "The two new emails are not the same.",
    path: ["repeat"],
  });

export const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(200),
    next: z.string().min(8, "Use at least 8 characters for the new password.").max(200),
    repeat: z.string().max(200),
  })
  .refine((value) => value.next === value.repeat, {
    message: "The two new passwords are not the same.",
    path: ["repeat"],
  })
  .refine((value) => value.next !== value.current, {
    message: "Choose a password different from the current one.",
    path: ["next"],
  });

export type SaleInput = z.output<typeof saleSchema>;
export type PurchaseInput = z.output<typeof purchaseSchema>;
export type PaymentInput = z.output<typeof paymentSchema>;
export type SupplierInput = z.output<typeof supplierSchema>;
export type StockInput = z.output<typeof stockSchema>;
