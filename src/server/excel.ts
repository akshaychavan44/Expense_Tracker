import "server-only";
import { sql } from "drizzle-orm";
import writeExcelFile from "write-excel-file/node";
import { getDb } from "@/db";
import { METHOD_NAMES, type Method } from "@/components/method-names";
import { listProducts } from "./catalog";

type Cell = string | number | Date | null;
type Sheet = { name: string; columns: [heading: string, width: number][]; rows: Cell[][] };

const date = (day: string) => new Date(`${day}T00:00:00Z`);

/** The records as plain tables, newest first. Deleted entries are left out. */
export async function getSheets(): Promise<Sheet[]> {
  const db = getDb();
  const [sales, bills, items, payments, suppliers, products] = await Promise.all([
    db.execute<{ day: string; product: string; size: string; quantity: number; tag: string | null; amount: string; profit: string | null }>(sql`
      select s.sale_date::text as day, p.name as product, v.size, i.quantity, coalesce(i.tag_price, v.price)::text as tag, i.amount::text as amount,
             (i.amount - coalesce(i.cost_price, v.cost_price) * i.quantity)::numeric(14,2)::text as profit
      from sales s join sale_items i on i.sale_id = s.id
      join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id
      where s.deleted_at is null order by s.sale_date desc, s.created_at desc`),
    db.execute<{ day: string; supplier: string; bill: string; total: string }>(sql`
      select b.purchase_date::text as day, s.name as supplier, b.bill_number as bill, b.total_amount::text as total
      from purchases b join suppliers s on s.id = b.supplier_id
      where b.deleted_at is null order by b.purchase_date desc, b.created_at desc`),
    db.execute<{ day: string; supplier: string; bill: string; product: string; size: string; quantity: number; amount: string }>(sql`
      select b.purchase_date::text as day, s.name as supplier, b.bill_number as bill, p.name as product,
             v.size, i.quantity, i.amount::text as amount
      from purchases b join suppliers s on s.id = b.supplier_id
      join purchase_items i on i.purchase_id = b.id
      join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id
      where b.deleted_at is null order by b.purchase_date desc, b.created_at desc, i.position`),
    db.execute<{ day: string; supplier: string; amount: string; method: Method }>(sql`
      select y.payment_date::text as day, s.name as supplier, y.amount::text as amount, y.method
      from supplier_payments y join suppliers s on s.id = y.supplier_id
      where y.deleted_at is null order by y.payment_date desc, y.created_at desc`),
    db.execute<{ name: string; phone: string; opening: string; purchased: string; paid: string; balance: string }>(sql`
      select s.name, s.phone, s.opening_balance::text as opening, b.purchased::text as purchased,
             b.paid::text as paid, b.balance::text as balance
      from suppliers s join supplier_balances b on b.supplier_id = s.id order by lower(s.name)`),
    listProducts(),
  ]);
  return [
    {
      name: "Sales",
      columns: [["Date", 14], ["Product", 28], ["Size", 12], ["Quantity", 10], ["Rate", 12], ["Amount", 14], ["Profit", 14]],
      rows: sales.rows.map((row) => [date(row.day), row.product, row.size, row.quantity, row.tag === null ? null : Number(row.tag), Number(row.amount), row.profit === null ? null : Number(row.profit)]),
    },
    {
      name: "Suppliers",
      columns: [["Supplier", 28], ["Phone", 18], ["Old balance", 14], ["Bills", 14], ["Paid", 14], ["You owe", 14]],
      rows: suppliers.rows.map((row) => [row.name, row.phone, Number(row.opening), Number(row.purchased), Number(row.paid), Number(row.balance)]),
    },
    {
      name: "Bills",
      columns: [["Date", 14], ["Supplier", 28], ["Bill no.", 14], ["Bill total", 14]],
      rows: bills.rows.map((row) => [date(row.day), row.supplier, row.bill, Number(row.total)]),
    },
    {
      name: "Bill items",
      columns: [["Date", 14], ["Supplier", 28], ["Bill no.", 14], ["Product", 28], ["Size", 12], ["Quantity", 10], ["Amount", 14]],
      rows: items.rows.map((row) => [date(row.day), row.supplier, row.bill, row.product, row.size, row.quantity, Number(row.amount)]),
    },
    {
      name: "Payments",
      columns: [["Date", 14], ["Supplier", 28], ["Amount", 14], ["Paid by", 10]],
      rows: payments.rows.map((row) => [date(row.day), row.supplier, Number(row.amount), METHOD_NAMES[row.method]]),
    },
    {
      name: "Stock",
      columns: [["Product", 28], ["Size", 12], ["Pieces left", 14], ["Price", 12], ["Cost price", 12]],
      rows: products
        .flatMap((product) => product.sizes.map((size): Cell[] => [
          product.name, size.size, size.tracked && size.quantity >= 0 ? size.quantity : "Not counted",
          size.price === null ? null : Number(size.price),
          size.cost === null ? null : Number(size.cost),
        ]))
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    },
  ];
}

export async function createExcel(): Promise<Uint8Array<ArrayBuffer>> {
  const sheets = await getSheets();
  const file = writeExcelFile(
    sheets.map((sheet) => ({
      sheet: sheet.name,
      columns: sheet.columns.map(([, width]) => ({ width })),
      stickyRowsCount: 1,
      dateFormat: "dd mmm yyyy",
      data: [
        sheet.columns.map(([heading]) => ({ value: heading, fontWeight: "bold" as const })),
        // An empty text cell is written as no cell at all.
        ...sheet.rows.map((row) => row.map((cell) => (cell === "" ? null : cell))),
      ],
    })),
  );
  return new Uint8Array(await file.toBuffer());
}
