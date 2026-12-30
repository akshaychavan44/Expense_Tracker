import Link from "next/link";
import { formatRupees } from "@/lib/money";
import type { SaleRow } from "@/server/sales";
import { Say } from "./language";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "./ui/table";

const plain = (amount: string) => formatRupees(amount).replace("₹", "");
const line = "border-memo-blue/45";

/** One day of sales, laid out like the printed cash memo book the shop used on paper. */
export function CashMemo({ day, sales, total }: { day: string; sales: SaleRow[]; total: string }) {
  const [year, month, date] = day.split("-");
  const pieces = sales.reduce((sum, sale) => sum + sale.quantity, 0);
  return (
    <div className={`overflow-hidden rounded-md border-2 border-memo-blue/60 bg-white shadow-[0_1px_2px_rgb(27_29_41/0.08),0_14px_30px_-18px_rgb(27_29_41/0.35)]`}>
      <div className="bg-memo-tint px-3 py-1.5 text-center text-lg font-bold tracking-wide text-memo-pink"><Say>CASH MEMO</Say></div>
      <div className={`flex items-center justify-between border-y ${line} px-3 py-2.5`}>
        <span className="text-xl font-semibold">Khade Khata</span>
        <span>
          <span className="font-semibold text-memo-pink"><Say>Date</Say>: </span>
          <time dateTime={day} className="money text-lg">{`${Number(date)}/${Number(month)}/${year.slice(2)}`}</time>
        </span>
      </div>
      <Table className="table-fixed">
        <TableHeader className="bg-memo-tint text-memo-pink">
          <TableRow className={`border-b ${line}`}>
            <TableHead className="w-12 text-center"><Say>Qty</Say></TableHead>
            <TableHead className={`border-x ${line}`}><Say>Particular</Say></TableHead>
            <TableHead className={`w-[4.25rem] border-r ${line} text-right`}><Say>Rate</Say></TableHead>
            <TableHead className="w-[5.5rem] text-right"><Say>Amount</Say></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sales.map((sale) => (
            <TableRow key={sale.id} className={`relative border-b ${line} hover:bg-sky-tint/60 active:bg-sky-tint`}>
              <TableCell className="bg-memo-tint/50 text-center text-lg">{sale.quantity}</TableCell>
              <TableCell className={`border-x ${line} text-lg leading-tight break-words`}>
                {/* The link covers the whole row, so the row is as easy to tap as a button. */}
                <Link href={`/sales/${sale.id}`} className="after:absolute after:inset-0">
                  {sale.product} {sale.size}
                  <span className="sr-only">, <Say>edit or delete</Say></span>
                </Link>
              </TableCell>
              <TableCell className={`border-r ${line} text-right text-muted tabular-nums`}>{sale.tagPrice ? plain(sale.tagPrice) : "–"}</TableCell>
              <TableCell className="money text-right text-lg">{plain(sale.amount)}</TableCell>
            </TableRow>
          ))}
          {sales.length === 0 && (
            <TableRow className={`border-b ${line}`}>
              <TableCell colSpan={4} className="py-10 text-center text-muted"><Say>Nothing sold on this day.</Say></TableCell>
            </TableRow>
          )}
        </TableBody>
        <TableFooter className="bg-memo-tint">
          <TableRow>
            <TableCell className="text-center text-lg font-semibold">{pieces}</TableCell>
            <TableCell colSpan={3}>
              <span className="flex items-baseline justify-between">
                <span className="text-lg font-bold text-memo-pink"><Say>Total</Say></span>
                <span className="money text-2xl">{formatRupees(total)}</span>
              </span>
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}

