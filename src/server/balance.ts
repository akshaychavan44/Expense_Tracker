import "server-only";
import { and, asc, inArray, isNull } from "drizzle-orm";
import type { Tx } from "@/db";
import { supplierBalances, suppliers } from "@/db/schema";
import { formatRupees, fromPaise, toPaise } from "@/lib/money";
import { AppError } from "./errors";

async function readBalances(tx: Tx, ids: string[]): Promise<Map<string, number>> {
  const rows = await tx.select().from(supplierBalances).where(inArray(supplierBalances.supplierId, ids));
  return new Map(rows.map((row) => [row.supplierId, toPaise(row.balance)]));
}

/**
 * Runs a change to suppliers' accounts. Locks those suppliers so two changes cannot
 * overlap, and refuses to leave a supplier paid more than is owed unless the person
 * already confirmed that. A refusal undoes the whole change.
 */
export async function changeBalances(
  tx: Tx,
  supplierIds: string[],
  allowAdvance: boolean,
  change: () => Promise<void>,
): Promise<void> {
  const ids = [...new Set(supplierIds)];
  const locked = await tx
    .select({ id: suppliers.id, name: suppliers.name })
    .from(suppliers)
    .where(and(inArray(suppliers.id, ids), isNull(suppliers.deletedAt)))
    .orderBy(asc(suppliers.id)) // Always the same order, so two changes cannot deadlock.
    .for("update");
  if (locked.length !== ids.length) {
    throw new AppError(404, "no_supplier", "This supplier does not exist.");
  }
  const before = await readBalances(tx, ids);
  await change();
  if (allowAdvance) return;
  const after = await readBalances(tx, ids);
  for (const { id, name } of locked) {
    const now = after.get(id)!;
    if (now < 0 && now < before.get(id)!) {
      const extra = formatRupees(fromPaise(-now));
      throw new AppError(409, "advance", `This leaves ${name} paid ${extra} more than you owe.`);
    }
  }
}
