import type { HelpTopic } from "./gemini";
import { HELP_MARATHI } from "./help-marathi";
import type { Language } from "./language";

/** What the app says about itself. Keep this in step with what the app really does. */
export const HELP: Record<HelpTopic, string[]> = {
  features: [
    "Here is what I can do.",
    "There is one mic for sales and another for stock. Each records only its own kind.",
    "Record sales, one or several at a time.",
    "Record bills from suppliers, and payments to them.",
    "Show each day's sales like a page of your cash memo book.",
    "Keep track of what you owe each supplier.",
    "Count stock for every size, and tell you what is running out.",
    "Tell you the profit of each day.",
    "Read out the summary of a day.",
    "Answer questions about sales, profit, best sellers, stock and suppliers.",
    "Correct or delete a wrong entry.",
    "Save a backup, and make an Excel file.",
    "To see how each one is done, tap How to use this app on the home screen.",
    "To learn any of these, ask me how. For example, how do I add a supplier?",
  ],
  sale: [
    "To record a sale, tap the Sell mic and say what you sold and the price.",
    "For example: jeans size 30, 400 rupees.",
    "If you leave out the price, I use the selling price from Stock. If something is still missing, I will ask you for it.",
    "You can add the tag price: shirt 12, tag price 500, sold for 350.",
    "You can say several items together.",
    "Check it, then tap Save. To type instead, tap Add sale on the home screen.",
  ],
  purchase: [
    "To record a bill, open Suppliers, tap the mic there and say what you bought, from whom, and the amount.",
    "For example: bought 20 jeans size 30 from Sharma, 6000 rupees.",
    "Check it, then tap Save bill. To type instead, tap New purchase on the home screen.",
  ],
  payment: [
    "To record a payment, open Suppliers, tap the mic there and say who you paid, how much, and how.",
    "For example: paid Sharma 5000 cash.",
    "Check it, then tap Save payment. To type instead, tap Payments on the home screen.",
  ],
  supplier: [
    "To add a supplier, open Suppliers and tap Add.",
    "Enter the name, the phone number, and the old balance you owe today.",
    "Tap a supplier to see all bills, payments and the amount you owe.",
  ],
  stock: [
    "To add new pieces, tap the Add to stock mic and say, for example: 10 jeans size 30, 200 rupees. The price you say is the cost price.",
    "To set the stock, the cost price or the selling price, open Stock and tap a size.",
    "Choose Counted, enter the pieces on the shelf, and tap Save.",
    "Use Damaged or Sent back to remove pieces. Sales and bills change the stock by themselves.",
  ],
  edit: [
    "To correct a sale, bill or payment, tap it in a list, change it, and tap Save changes.",
    "To remove it, tap Delete at the bottom. The totals correct themselves.",
    "To correct a supplier, open the supplier and tap the pencil.",
    "To correct a product's name, open Stock and tap the pencil next to it.",
  ],
  summary: [
    "To hear the day's summary, tap the mic on the home screen, then Ask a question, and say: today summary.",
    "I will read out what was sold, the profit, and how many pieces are left.",
    "To see the profit of each day, tap Profit on the home screen. Profit is what customers paid, minus the cost price in Stock.",
  ],
  questions: [
    "Tap the mic on the home screen, then Ask a question.",
    "For example: which size sells most this month?",
    "Who do I owe the most?",
    "How many jeans are left?",
  ],
  backup: [
    "To save a backup, tap the settings icon at the top of the home screen, then Backup and Excel.",
    "Tap Save a backup, then send the file to yourself on WhatsApp.",
    "The Excel file and Restore are on the same page.",
  ],
  password: [
    "To change the password, tap the settings icon at the top of the home screen.",
    "Enter the current password, then the new one twice, and tap Change password.",
    "To change the login email, use Change email on the same page. After that, log in with the new email.",
  ],
};

export const helpText = (topic: HelpTopic, language: Language) => (language === "mr" ? HELP_MARATHI : HELP)[topic];

const FEATURES = [
  /\bfeatures?\b/,
  /\bwhat (?:all )?(?:can|do|does) (?:you|this app|the app|it) (?:do|provide|offer)\b/,
  /^\W*(?:please )?help(?: me)?\W*$/,
];
const HOW = /\bhow (?:do|can|to|should|does)\b|\bhelp me\b|\bteach me\b|\bshow me how\b/;
/** Most specific first: "correct a sale" is about correcting, not selling. */
const WORDS: [HelpTopic, RegExp][] = [
  ["password", /\bpassword\b/],
  ["backup", /\b(back ?up|excel|restore|export)\b/],
  ["password", /\b(e-?mail|username|login)\b/],
  ["edit", /\b(edit|change|correct|delete|remove|fix|wrong|mistake)\b/],
  ["summary", /\b(summary|profit)\b/],
  ["payment", /\b(pay|payment|paid)\b/],
  ["purchase", /\b(purchase|bill|buy|bought)\b/],
  ["supplier", /\bsuppliers?\b/],
  ["stock", /\b(stock|count|inventory|damaged)\b/],
  ["sale", /\b(sale|sales|sell|sold)\b/],
  ["questions", /\b(ask|question|questions)\b/],
];

/** Finds a request for help without Gemini, so help also works when Gemini does not. */
export function askedHelp(alternatives: readonly string[]): HelpTopic | null {
  const texts = alternatives.map((text) => text.toLowerCase());
  if (texts.some((text) => FEATURES.some((pattern) => pattern.test(text)))) return "features";
  const how = texts.find((text) => HOW.test(text));
  if (!how) return null;
  return WORDS.find(([, pattern]) => pattern.test(how))?.[0] ?? "features";
}
