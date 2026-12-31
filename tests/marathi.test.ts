import { describe, expect, it } from "vitest";
import { translateMessage, translator } from "@/lib/language";
import { MARATHI, MESSAGES } from "@/lib/marathi-text";
import { inLatin, toEnglish } from "@/lib/marathi";
import { askedHelp } from "@/lib/help";
import { askedBook, askedSummary } from "@/lib/summary";
import { parseVoice, type VoiceCatalog } from "@/lib/voice";

const names = (...list: string[]) => list.map((name) => ({ id: name.toLowerCase(), name }));
const catalog: VoiceCatalog = {
  products: names("Jeans", "Natkhat half", "Leggings", "Shirt", "T-shirt", "दोन भाऊ"),
  suppliers: names("Sharma Traders", "Patel", "गणेश टेक्स्टाईल"),
};
const parse = (text: string) => parseVoice(toEnglish(text, [...catalog.products, ...catalog.suppliers]), catalog);

describe("Marathi numbers", () => {
  it.each([
    ["तीस", "30"], ["३०", "30"], ["चौतीस", "34"], ["चारशे", "400"], ["चार शे", "400"], ["चारशे पन्नास", "450"],
    ["साडेचारशे", "450"], ["साडे चारशे", "450"], ["दीडशे", "150"], ["अडीचशे", "250"], ["सव्वाशे", "125"], ["सव्वादोनशे", "225"], ["शंभर", "100"],
    ["एक हजार दोनशे", "1200"], ["बाराशे", "1200"], ["दीड हजार", "1500"], ["साडेतीन हजार", "3500"], ["5 हजार", "5000"], ["पाच हजार पाचशे", "5500"], ["एक लाख वीस हजार", "120000"],
    ["साइज तीस चारशे", "size 30 400"], ["साइज ३० हजार रुपये", "size 30 1000 rupees"], ["1,200 रुपये", "1200 rupees"], ["जीन्स ₹400", "jeans 400 rupees"],
  ])("%s", (said, english) => {
    expect(toEnglish(said)).toBe(english);
  });
});

describe("speaking Marathi", () => {
  it.each([
    ["दोन जीन्स विका", { type: "sale", product: "Jeans", quantity: 2, size: "", amount: null }],
    ["२ जीन्स विक", { type: "sale", product: "Jeans", quantity: 2 }],
    ["दोन जीन्स विकल्या साइज तीस आठशे रुपये", { type: "sale", product: "Jeans", quantity: 2, size: "30", amount: "800.00" }],
    ["दोन तीस साइजच्या जीन्स विकल्या आठशे रुपयांना", { product: "Jeans", quantity: 2, size: "30", amount: "800.00" }],
    ["जीन्स साईज 30 चारशे रुपये विकली", { type: "sale", product: "Jeans", size: "30", amount: "400.00" }],
    ["तीन लेगिंग्स विकल्या प्रत्येकी दीडशे रुपये", { product: "Leggings", quantity: 3, amount: "450.00" }],
    ["टी शर्ट साइज एक्सएल साडेतीनशे रुपये सेल", { product: "T-shirt", size: "XL", amount: "350.00" }],
    ["शर्ट दोन ते तीन वर्षे तीनशे रुपये विकला", { product: "Shirt", size: "2-3 years", amount: "300.00" }],
    ["नटखट हाफ अडीचशे रुपये विकला", { product: "Natkhat half", productMatch: "exact", amount: "250.00" }],
    ["एक दोन भाऊ विका साइज सोळा", { product: "दोन भाऊ", productMatch: "exact", quantity: 1, size: "16" }],
    ["शर्मा ट्रेडर्सकडून वीस जीन्स साइज तीस घेतल्या सहा हजार रुपये", { type: "purchase", product: "Jeans", quantity: 20, size: "30", amount: "6000.00" }],
    ["पटेलकडून दहा शर्ट विकत घेतले दोन हजार रुपये", { type: "purchase", supplierName: "Patel", quantity: 10, amount: "2000.00" }],
    ["गणेश टेक्स्टाईलकडून पाच शर्ट घेतले हजार रुपये", { type: "purchase", supplierName: "गणेश टेक्स्टाईल", supplierMatch: "exact", quantity: 5, amount: "1000.00" }],
    ["शर्माला पाच हजार रोख दिले", { type: "payment", supplierName: "Sharma Traders", amount: "5000.00", method: "cash" }],
    ["स्टॉकमध्ये दहा जीन्स टाका साइज तीस", { type: "stock", product: "Jeans", quantity: 10, size: "30", cost: null, price: null }],
    ["दहा जीन्स स्टॉक मध्ये ऍड करा साइज 30 किंमत चारशे रुपये", { type: "stock", product: "Jeans", quantity: 10, size: "30", cost: "400.00", price: null }],
  ])("%s", (said, expected) => {
    expect(parse(said), toEnglish(said)).toMatchObject(expected);
  });

  it("asks questions and opens pages", () => {
    expect(askedBook([toEnglish("आजची विक्री दाखवा")])).toBe("today");
    expect(askedBook([toEnglish("कालची विक्री")])).toBe("yesterday");
    expect(askedSummary([toEnglish("आजचा सारांश")])).toBe("today");
    expect(askedSummary([toEnglish("आजचा नफा किती")])).toBe("today");
    expect(askedHelp([toEnglish("मदत")])).toBe("features");
    expect(askedHelp([toEnglish("तू काय काय करू शकतोस")])).toBe("features");
    expect(askedHelp([toEnglish("विक्री कशी टाकायची")])).toBe("sale");
  });
});

it("spells names in English letters", () => {
  expect(["शर्मा", "पटेल", "गुप्ता", "नटखट", "गारमेंट्स"].map(inLatin)).toEqual(["sharma", "patel", "gupta", "natkhat", "garments"]);
  expect(toEnglish("Sell jeans size 30")).toBe("Sell jeans size 30");
});

it("keeps every blank in the translations", () => {
  const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const [text, marathi] of Object.entries({ ...MARATHI, ...MESSAGES })) expect(blanks(marathi), text).toEqual(blanks(text));
  const t = translator("mr");
  expect(t("{n} in stock", { n: 4 })).toBe("स्टॉकमध्ये 4");
  expect(translateMessage(t, "Sharma still has bills or payments. Delete those first.")).toBe("Sharma यांची बिले किंवा पेमेंट आहेत. आधी ती काढा.");
});

it("tells the cost price from the selling price at the stock mic", () => {
  const said = toEnglish("दहा जीन्स साइज तीस खरेदी किंमत दोनशे विक्री किंमत चारशे");
  expect(parseVoice(said, { products: [{ id: "1", name: "Jeans" }], suppliers: [] }, "stock")).toMatchObject({ product: "Jeans", quantity: 10, size: "30", cost: "200.00", price: "400.00" });
});
