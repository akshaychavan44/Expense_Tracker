import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { supplierPayments, suppliers } from "@/db/schema";
import type { PaymentInput } from "@/lib/schemas";
import { changeBalances } from "./balance";
import { notFound } from "./errors";

const live = (id: string) => and(eq(supplierPayments.id, id), isNull(supplierPayments.deletedAt));

export async function createPayment(input: PaymentInput): Promise<void> {
  await getDb().transaction((tx) =>
    changeBalances(tx, [input.supplierId], input.allowAdvance, async () => {
      await tx
        .insert(supplierPayments)
        .values({
          id: input.id,
          supplierId: input.supplierId,
          amount: input.amount,
          method: input.method,
          paymentDate: input.date,
        })
        .onConflictDoNothing();
    }),
  );
}

export async function updatePayment(id: string, input: PaymentInput): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [old] = await tx.select().from(supplierPayments).where(live(id)).for("update");
    if (!old) throw notFound();
    await changeBalances(tx, [old.supplierId, input.supplierId], input.allowAdvance, async () => {
      await tx
        .update(supplierPayments)
        .set({
          supplierId: input.supplierId,
          amount: input.amount,
          method: input.method,
          paymentDate: input.date,
          updatedAt: new Date(),
        })
        .where(eq(supplierPayments.id, id));
    });
  });
}

export async function deletePayment(id: string): Promise<void> {
  const deleted = await getDb()
    .update(supplierPayments)
    .set({ deletedAt: new Date() })
    .where(live(id))
    .returning({ id: supplierPayments.id });
  if (deleted.length === 0) throw notFound();
}

export async function getPayment(id: string) {
  const [row] = await getDb().select().from(supplierPayments).where(live(id));
  return row ?? null;
}

export type PaymentRow = {
  id: string;
  supplier: string;
  amount: string;
  method: "cash" | "upi" | "bank";
  date: string;
};

export async function listPayments(limit: number): Promise<PaymentRow[]> {
  return getDb()
    .select({
      id: supplierPayments.id,
      supplier: suppliers.name,
      amount: supplierPayments.amount,
      method: supplierPayments.method,
      date: supplierPayments.paymentDate,
    })
    .from(supplierPayments)
    .innerJoin(suppliers, eq(suppliers.id, supplierPayments.supplierId))
    .where(isNull(supplierPayments.deletedAt))
    .orderBy(sql`${supplierPayments.paymentDate} desc, ${supplierPayments.createdAt} desc`)
    .limit(limit);
}
