// Rupee amounts travel as strings ("400.00") and are added up in whole paise, so
// floating-point rounding can never change a balance.

const MAX_PAISE = 999_999_999_999; // fits numeric(12,2)

/** Accepts what a person types ("1,200", "₹450.50") and returns "1200.00", or null. */
export function parseAmount(input: string): string | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(cleaned)) return null;
  return fromPaise(toPaise(cleaned));
}

export function toPaise(amount: string): number {
  const paise = readPaise(amount);
  if (Math.abs(paise) > MAX_PAISE) throw new Error("Amount is too large.");
  return paise;
}

function readPaise(amount: string): number {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new Error(`Not a rupee amount: ${amount}`);
  const paise = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0"));
  return match[1] ? -paise : paise;
}

export function fromPaise(paise: number): string {
  const abs = Math.abs(paise);
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  return paise < 0 ? `-${text}` : text;
}

/** "125000.00" becomes "₹1,25,000"; paise are shown only when there are any. A total may be larger than one saved amount. */
export function formatRupees(amount: string): string {
  const paise = readPaise(amount);
  const abs = Math.abs(paise);
  const rupees = new Intl.NumberFormat("en-IN").format(Math.floor(abs / 100));
  const rest = abs % 100 ? `.${String(abs % 100).padStart(2, "0")}` : "";
  return `${paise < 0 ? "-" : ""}₹${rupees}${rest}`;
}

/** Value for an input box: "400.00" becomes "400". */
export function amountForInput(amount: string): string {
  return amount.replace(/\.00$/, "");
}
