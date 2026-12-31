/** The lessons under "How to use". Every text is English and has its Marathi in marathi-text.ts.
 *  Change a lesson together with the screen it shows. */
export type SceneName =
  | "home" | "sayQuick" | "checkSale" | "book"
  | "sayStock" | "checkStock" | "stockSize" | "sellingPrice"
  | "suppliersTab" | "addSupplier" | "supplierForm" | "supplierOwed"
  | "supplierMic" | "sayBill" | "checkBill" | "sayPayment" | "checkPayment" | "supplierLeft"
  | "bookLine" | "editSale" | "bookFixed"
  | "summaryLink" | "summaryRead" | "askSummary"
  | "settings" | "backupLink" | "backupSave" | "backupSend";

/** {button} is the button to tap in the picture, by the name it has on the real screen. */
export type GuideStep = { scene: SceneName; text: string; button?: string };
export type Lesson = { id: string; title: string; about: string; steps: GuideStep[] };

export const LESSONS: Lesson[] = [
  {
    id: "sale",
    title: "Record a sale",
    about: "Say it once and it is in the book",
    steps: [
      { scene: "home", text: "On the home screen, tap {button}.", button: "Sell" },
      { scene: "sayQuick", text: "Say what you sold, the size and the price." },
      { scene: "checkSale", text: "Check it. If it is right, tap {button}.", button: "Save sale" },
      { scene: "book", text: "The sale is now in the sales book, and the stock goes down by itself." },
    ],
  },
  {
    id: "stock",
    title: "Add new stock",
    about: "New pieces, cost price and selling price",
    steps: [
      { scene: "home", text: "On the home screen, tap {button}.", button: "Add to stock" },
      { scene: "sayStock", text: "Say how many pieces came, the size and the cost price of one piece." },
      { scene: "checkStock", text: "Check it. If it is right, tap {button}.", button: "Add to stock" },
      { scene: "stockSize", text: "To set the selling price, open Stock and tap the size." },
      { scene: "sellingPrice", text: "Type the selling price and tap {button}. It is filled in for you when you sell.", button: "Save" },
    ],
  },
  {
    id: "supplier",
    title: "Add a supplier",
    about: "With the old balance you owe today",
    steps: [
      { scene: "suppliersTab", text: "At the bottom of the screen, tap {button}.", button: "Suppliers" },
      { scene: "addSupplier", text: "At the top, tap {button}.", button: "Add" },
      { scene: "supplierForm", text: "Type the name and the old balance, then tap {button}.", button: "Save supplier" },
      { scene: "supplierOwed", text: "The supplier is in the list, with the amount you owe." },
    ],
  },
  {
    id: "bill",
    title: "Record a bill or payment",
    about: "What you bought and what you paid",
    steps: [
      { scene: "supplierMic", text: "Open Suppliers and tap the {button} mic.", button: "Bill or payment" },
      { scene: "sayBill", text: "For a bill, say what you bought, from whom and the amount." },
      { scene: "checkBill", text: "Check it. If it is right, tap {button}.", button: "Save bill" },
      { scene: "sayPayment", text: "For a payment, tap the same mic and say who you paid, how much and how." },
      { scene: "checkPayment", text: "Check it. If it is right, tap {button}.", button: "Save payment" },
      { scene: "supplierLeft", text: "The app works out what you still owe." },
    ],
  },
  {
    id: "mistake",
    title: "Correct a mistake",
    about: "Change or delete a wrong entry",
    steps: [
      { scene: "bookLine", text: "Open Sales and tap the wrong line." },
      { scene: "editSale", text: "Correct it and tap {button}. To remove it, tap Delete this sale.", button: "Save changes" },
      { scene: "bookFixed", text: "The total and the stock correct themselves. Bills and payments work the same way." },
    ],
  },
  {
    id: "summary",
    title: "Hear the day's summary",
    about: "What was sold and what is left",
    steps: [
      { scene: "summaryLink", text: "On the home screen, tap {button}.", button: "Today's summary" },
      { scene: "summaryRead", text: "See what was sold and what is left. To hear it, tap {button}.", button: "Read aloud" },
      { scene: "askSummary", text: "You can also ask. On the home screen tap Speak, then {button}.", button: "Ask a question" },
    ],
  },
  {
    id: "backup",
    title: "Save a backup",
    about: "Once a week, to keep your records safe",
    steps: [
      { scene: "settings", text: "At the top of the home screen, tap the settings icon." },
      { scene: "backupLink", text: "Then tap {button}.", button: "Backup and Excel" },
      { scene: "backupSave", text: "Tap {button}. The file is saved on your phone.", button: "Save a backup" },
      { scene: "backupSend", text: "Send the file to yourself on WhatsApp, so it is safe even if the phone is lost." },
    ],
  },
];
