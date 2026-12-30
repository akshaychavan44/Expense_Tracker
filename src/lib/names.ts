// Decides when two typed or spoken names mean the same product or supplier.

const DIGIT_WORDS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
};

/** Different garments whose names are one letter apart must never be "corrected". */
const GARMENTS = new Set(
  ("shirt short skirt tshirt top pant paint jean jacket frock dress set suit jumpsuit legging leggi " +
    "kurta kurti coat cap sock vest brief towel nighty palazo plazo full half boy girl kid baby " +
    "print plain plane collar round denim cotton black white blue red green pink")
    .split(" "),
);

function wordKey(word: string): string {
  if (DIGIT_WORDS[word]) return DIGIT_WORDS[word];
  if (word.endsWith("sses")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\bt[\s-]+shirt/g, "tshirt")
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map(wordKey);
}

/** "T-Shirts" and "t shirt" share a key, and so do "Nat khat" and "Natkhat". */
export function nameKey(name: string): string {
  return nameWords(name).join("");
}

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Sizes are stored one way: "xl" becomes "XL", "2 - 3 Years" becomes "2-3 years". */
export function cleanSize(size: string): string {
  const text = cleanName(size).replace(/\s*(?:-|–|\bto\b)\s*/gi, "-");
  return /^[a-z0-9-]{1,5}$/i.test(text) ? text.toUpperCase() : text.toLowerCase();
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    row = next;
  }
  return row[b.length];
}

function wordsSoundAlike(a: string, b: string): boolean {
  if (a === b) return true;
  if (GARMENTS.has(a) || GARMENTS.has(b)) return false;
  if (/\d/.test(a + b) || Math.min(a.length, b.length) < 4) return false;
  return distance(a, b) <= Math.floor(Math.max(a.length, b.length) / 3);
}

export type Named = { id: string; name: string };
export type NameMatch<T> = { item: T; exact: boolean };

/**
 * Finds the known name a spoken name refers to. "exact: false" means it only sounded
 * alike, and the person must be asked to check it.
 */
export function findName<T extends Named>(
  spoken: string,
  known: readonly T[],
  options: { allowPartial?: boolean } = {},
): NameMatch<T> | null {
  const words = nameWords(spoken);
  if (words.length === 0) return null;
  const key = words.join("");
  const exact = known.find((item) => nameKey(item.name) === key);
  if (exact) return { item: exact, exact: true };

  if (options.allowPartial) {
    // "Sharma" is enough for "Sharma Traders", unless two suppliers fit.
    const partial = known.filter((item) => {
      const itemWords = nameWords(item.name);
      return words.every((word) => itemWords.includes(word));
    });
    if (partial.length === 1) return { item: partial[0], exact: true };
    if (partial.length > 1) return null;
  }

  const similar = known.filter((item) => {
    const itemWords = nameWords(item.name);
    return (
      itemWords.length === words.length &&
      itemWords.every((word, i) => wordsSoundAlike(word, words[i]))
    );
  });
  return similar.length === 1 ? { item: similar[0], exact: false } : null;
}
