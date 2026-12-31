// Rewrites a spoken Marathi sentence as the plain English the voice reader already understands:
// "दोन जीन्स विका साइज तीस चारशे रुपये" becomes "2 jeans sell size 30 400 rupees".
// Words it does not know are spelled in English letters, so "शर्मा" finds "Sharma".

const NUMBERS = (
  "शून्य एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस " +
  "वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस " +
  "तीस एकतीस बत्तीस तेहतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस " +
  "चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास " +
  "पन्नास एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ " +
  "साठ एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर " +
  "सत्तर एक्काहत्तर बाहत्तर त्र्याहत्तर चौऱ्याहत्तर पंच्याहत्तर शहात्तर सत्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी " +
  "ऐंशी एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौऱ्याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद " +
  "नव्वद एक्क्याण्णव ब्याण्णव त्र्याण्णव चौऱ्याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव"
).split(" ");

/** Other common spellings and forms. */
const NUMBER_FORMS: Record<string, number> = {
  "झिरो": 0, "दोघं": 2, "सोला": 16, "एकोणिस": 19, "अठ्ठाविस": 28, "तेहेतीस": 33, "तेत्तीस": 33, "चौंतीस": 34, "पस्तिस": 35, "सेहेचाळिस": 46, "शेहेचाळीस": 46, "सत्तेचाळिस": 47, "पंचाहत्तर": 75,
  "वन": 1, "टू": 2, "थ्री": 3, "फोर": 4, "फाइव्ह": 5, "सिक्स": 6, "टेन": 10, "ट्वेंटी": 20, "थर्टी": 30, "फोर्टी": 40,
};

/** Spelling varies between phones, so doubled letters and long and short vowels count as the same. */
function key(word: string): string {
  return word
    .normalize("NFD")
    .replace(/[\u093C\u200B-\u200D]/g, "")
    .replace(/ी/g, "ि")
    .replace(/ू/g, "ु")
    .replace(/ई/g, "इ")
    .replace(/ऊ/g, "उ")
    .replace(/[ऍऎ]|अॅ|ॲ/g, "ॲ")
    .replace(/ँ/g, "ं")
    .replace(/ट्ठ/g, "ठ")
    .replace(/([क-ह])्\1/g, "$1");
}

const table = <V>(entries: Iterable<[string, V]>) => new Map([...entries].map(([word, value]) => [key(word), value]));

const VALUES = table<number>([...NUMBERS.map((word, value): [string, number] => [word, value]), ...Object.entries(NUMBER_FORMS), ["दीड", 1.5], ["अडीच", 2.5], ["पाऊण", 0.75]]);
const FRACTIONS = table<number>([["साडे", 0.5], ["सव्वा", 0.25], ["सवा", 0.25], ["पावणे", -0.25]]);
const HUNDRED = new Set(["शे", "शें", "हंड्रेड"].map(key));
const BIG = table<number>([["हजार", 1000], ["हजारा", 1000], ["थाउजंड", 1000], ["लाख", 100_000]]);

/** Left side: Marathi words and English words as Marathi speakers' phones write them. "" drops the word. */
const WORDS = table<string>(
  Object.entries({
    // What happened
    sell: "विका विक विकायची विकायचे विकायच्या सेल सेलमध्ये",
    sold: "विकला विकली विकले विकल्या विकलं विकलेली विकलेले विकलेल्या सोल्ड",
    sale: "विक्री विक्रीचा विक्रीची विक्रीचे सेल्स",
    bought: "घेतला घेतली घेतले घेतल्या घेतलं घेतलेली घेतलेले आणला आणली आणले आणल्या आणलं खरेदी बॉट",
    paid: "दिला दिली दिले दिल्या दिलं दिलेत भरले पेड पेमेंट",
    add: "टाका टाक टाकले टाकल्या टाकली जोडा जोड ऍड वाढवा वाढव भरा ठेवा",
    stock: "स्टॉक स्टॉकला साठा साठ्यात साठ्यामध्ये इन्व्हेंटरी",
    // Facts about it
    size: "साइज साईज सायज साईझ साइझ माप मापाची मापाचे मापाच्या नंबर",
    rupees: "रुपये रुपया रुपयाला रुपयांना रुपयात रुपयांत रुपयाची रुपयांची रुपयांचे रुपयांच्या रुपीज रु",
    each: "प्रत्येकी प्रत्येक एकेक",
    pieces: "नग पीस पिस",
    pairs: "जोडी जोड्या",
    dozen: "डझन",
    price: "किंमत किमतीला प्राइस",
    cost: "कॉस्ट",
    rate: "भाव भावाने रेट",
    tag: "टॅग",
    mrp: "एमआरपी",
    total: "एकूण टोटल",
    bill: "बिल बिलाचे",
    from: "कडून पासून",
    in: "मध्ये",
    and: "आणि व अँड",
    to: "ते",
    years: "वर्ष वर्षे वर्षाची वर्षाचे वर्षाच्या वर्षांची वर्षांचे वर्षांच्या",
    months: "महिना महिने महिन्याची महिन्याचे महिन्यांची महिन्यांचे महिन्यांच्या",
    cash: "रोख रोखीने कॅश",
    upi: "यूपीआय",
    online: "ऑनलाइन ऑनलाईन",
    phonepe: "फोनपे",
    gpay: "जीपे",
    bank: "बँक बँकेतून",
    cheque: "चेक चेकने",
    // Days
    today: "आज आजचा आजची आजचे आजच्या",
    yesterday: "काल कालचा कालची कालचे कालच्या",
    month: "महिन्यात",
    week: "आठवडा आठवड्यात",
    this: "या ह्या",
    // Questions
    "how many": "किती",
    which: "कोणती कोणता कोणते कोणत्या",
    who: "कोणाला कोणाचे",
    what: "काय",
    most: "जास्त सर्वात",
    profit: "नफा नफ्याचा प्रॉफिट फायदा तोटा",
    left: "राहिला राहिली राहिले राहिल्या राहिलं शिल्लक उरला उरली उरले उरल्या बाकी",
    show: "दाखवा दाखव उघडा उघड",
    summary: "सारांश समरी हिशोब हिशेब अहवाल",
    "how to": "कसा कशी कसे कसं",
    help: "मदत हेल्प",
    supplier: "पुरवठादार सप्लायर व्यापारी",
    no: "नाही नको बिना शिवाय",
    // Sizes said as letters or words
    xl: "एक्सएल",
    xxl: "एक्सएक्सएल",
    double: "डबल",
    free: "फ्री",
    small: "स्मॉल छोटा छोटी",
    medium: "मीडियम मिडियम",
    large: "लार्ज मोठा मोठी",
    // Clothes
    jeans: "जीन्स जीन जिन्स",
    shirt: "शर्ट शर्ट्स",
    tshirt: "टीशर्ट टीशर्ट्स",
    pant: "पँट पॅन्ट पॅंट पँट्स पॅन्ट्स",
    short: "शॉर्ट शॉर्ट्स",
    leggings: "लेगिंग लेगिंग्स लेगिन्स लेगीज",
    frock: "फ्रॉक फ्रॉक्स",
    skirt: "स्कर्ट",
    top: "टॉप टॉप्स",
    kurta: "कुर्ता कुर्ते",
    kurti: "कुर्ती कुर्त्या",
    jacket: "जॅकेट जाकीट जॅकेट्स",
    dress: "ड्रेस ड्रेसेस",
    suit: "सूट",
    sweater: "स्वेटर",
    towel: "टॉवेल टॉवेल्स",
    socks: "सॉक्स मोजे",
    cap: "कॅप टोपी टोप्या",
    handkerchief: "रुमाल",
    saree: "साडी साड्या",
    denim: "डेनिम",
    cotton: "कॉटन",
    half: "हाफ",
    full: "फुल",
    black: "काळा काळी काळे काळ्या ब्लॅक",
    white: "पांढरा पांढरी पांढरे पांढऱ्या व्हाइट",
    blue: "निळा निळी निळे निळ्या ब्लू",
    red: "लाल रेड",
    green: "हिरवा हिरवी हिरवे हिरव्या ग्रीन",
    pink: "गुलाबी पिंक",
    // Words that carry no fact
    "": "करा कर करायची करायचे करायचा केला केली केले केल्या केलं आहे आहेत होता होती होते मला माझा माझी माझे माझ्या हे ही हा ती तो पण तर बघा सांगा सांग कृपया प्लीज यांना यांनी ला ना ची चा चे च्या झाली झाला झाले झाल्या मिळाले मिळाली",
  }).flatMap(([english, words]) => words.split(" ").map((word): [string, string] => [word, english])),
);

const PHRASES: [RegExp, string][] = [
  [/टी[\s-]+शर्ट/g, "टीशर्ट"],
  [/विकत\s+(?:घेत|आण)\S*/g, "खरेदी"],
  [/विकत\s+दि\S*/g, "विकले"],
  [/बिल\s+(?:नंबर|क्रमांक)/g, "bill number"],
  [/(?:गुगल|गूगल)\s+पे/g, "जीपे"],
  [/फोन\s+पे(?=\s|$)/g, "फोनपे"],
  [/यू\s+पी\s+आय/g, "यूपीआय"],
  [/एम\s+आर\s+पी/g, "एमआरपी"],
  [/एक्स\s+एल/g, "एक्सएल"],
  [/एका\s+(?:नगाला|नगाची|पीसला)/g, "प्रत्येकी"],
  [/काय\s+(?:काय\s+)?(?:करू|करता)\s*\S*(?:\s+\S+)?/g, "what can you do"],
  [/(आजची|आजचा|आजचे|आज|कालची|कालचा|कालचे|काल)\s+(?:विक्री|वही|खाते|खातं)(?:\s+(?:दाखव\S*|उघड\S*))?\s*$/g, "$1 sale"],
];

const SUFFIXES = ["मध्ये", "च्या", "साठी", "ची", "चा", "चे", "चं", "ने", "ला", "ना", "त", "्स"];

const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "z", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "f", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", ळ: "l", व: "v",
  श: "sh", ष: "sh", स: "s", ह: "h",
};
const VOWELS: Record<string, string> = {
  अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ऋ: "ri", ए: "e", ऐ: "ai", ऑ: "o", ऍ: "a", ॲ: "a", ओ: "o", औ: "au",
};
const SIGNS: Record<string, string> = {
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "ai", "ॅ": "a", "ॉ": "o", "ो": "o", "ौ": "au",
};

/** Spells a word in English letters, leaving out the vowels that are written but not spoken. */
export function inLatin(word: string): string {
  const sounds: { text: string; vowel: boolean; silent?: boolean }[] = [];
  const letters = [...word.normalize("NFD").replace(/[\u093C\u200B-\u200D]/g, "")];
  letters.forEach((letter, i) => {
    if (CONSONANTS[letter]) {
      sounds.push({ text: CONSONANTS[letter], vowel: false });
      const next = letters[i + 1];
      if (next !== "्" && !(next in SIGNS)) sounds.push({ text: "a", vowel: true, silent: true });
    } else if (letter in VOWELS) sounds.push({ text: VOWELS[letter], vowel: true });
    else if (letter in SIGNS) sounds.push({ text: SIGNS[letter], vowel: true });
    else if (letter === "ं" || letter === "ँ") sounds.push({ text: "n", vowel: false });
    else if (letter !== "्") sounds.push({ text: letter, vowel: false });
  });
  if (sounds.length > 2 && sounds.at(-1)!.silent) sounds.pop();
  for (let i = sounds.length - 3; i >= 2; i--) {
    // "नटखट" is said natkhat, not natakhat.
    const around = !sounds[i - 1].vowel && sounds[i - 2].vowel && !sounds[i + 1].vowel && sounds[i + 2].vowel;
    if (sounds[i].silent && around) sounds.splice(i, 1);
  }
  return sounds.map((sound) => sound.text).join("");
}

type Token =
  | { kind: "number"; value: number; size: "small" | "hundreds" | "digits" }
  | { kind: "hundred" }
  | { kind: "big"; value: number }
  | { kind: "word" | "name" | "latin"; text: string; of?: boolean };

/** "चारशे" is 400, "साडेतीनशे" is 350 and "अडीच" is 2.5. */
function numberToken(word: string): Token | null {
  const spoken = key(word);
  if (HUNDRED.has(spoken)) return { kind: "hundred" };
  if (BIG.has(spoken)) return { kind: "big", value: BIG.get(spoken)! };
  if (spoken === key("शंभर")) return { kind: "number", value: 100, size: "hundreds" };
  const base = (text: string): number | undefined => {
    if (VALUES.has(text)) return VALUES.get(text);
    for (const [prefix, part] of FRACTIONS) {
      if (text === prefix && part > 0 && part < 0.5) return 1 + part; // "सव्वाशे" is 125.
      if (text.startsWith(prefix) && VALUES.has(text.slice(prefix.length))) return VALUES.get(text.slice(prefix.length))! + part;
    }
  };
  const whole = base(spoken);
  if (whole !== undefined) return { kind: "number", value: whole, size: "small" };
  if (spoken.endsWith("शे")) {
    const times = base(spoken.slice(0, -2));
    if (times !== undefined) return { kind: "number", value: times * 100, size: "hundreds" };
  }
  return null;
}

function wordToken(word: string): Token {
  const known = WORDS.get(key(word));
  if (known !== undefined) return { kind: "word", text: known };
  for (const suffix of SUFFIXES) {
    if (!word.endsWith(suffix)) continue;
    const stem = WORDS.get(key(word.slice(0, -suffix.length)));
    if (stem) return { kind: "word", text: stem, of: /^च/.test(suffix) };
  }
  return { kind: "name", text: inLatin(word) };
}

/** Joins number words that belong together. Right after "size" only one number counts. */
function readNumber(tokens: Token[], start: number, afterSize: boolean): { value: number; end: number } | null {
  let total = 0;
  let current = 0;
  let last: "" | "small" | "digits" | "hundreds" | "big" = "";
  let i = start;
  for (; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind === "number") {
      if (token.size === "hundreds" ? last !== "" && last !== "big" : last === "small" || last === "digits") break;
      if (token.size === "digits" && last === "hundreds") break;
      current += token.value;
      last = token.size;
      if (afterSize) {
        i++;
        break;
      }
    } else if (token.kind === "hundred" && (last === "small" || last === "digits")) {
      current *= 100;
      last = "hundreds";
    } else if (token.kind === "big" && last !== "big") {
      total += (current || 1) * token.value;
      current = 0;
      last = "big";
    } else break;
  }
  return i === start ? null : { value: total + current, end: i };
}

export const hasMarathi = (text: string) => /[\u0900-\u097F]/.test(text);

/**
 * The sentence in English words. Names from the shop's own lists that are written in Marathi
 * are kept as they are, so they are still found.
 */
export function toEnglish(sentence: string, names: readonly { name: string }[] = []): string {
  if (!hasMarathi(sentence)) return sentence;
  let text = sentence.normalize("NFC").replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966));
  for (const [pattern, words] of PHRASES) text = text.replace(pattern, words);
  // Commas inside a number go; any other mark, and a number joined to a word, becomes a space.
  text = text
    .replace(/(\d),(?=\d{2,3}(\D|$))/g, "$1")
    .replace(/₹\s*(\d[\d.]*)/g, " $1 रुपये ")
    .replace(/(\d)(?=[\u0904-\u0939])/g, "$1 ")
    .replace(/[^\p{L}\p{M}\p{N}.'-]+|\.(?!\d)/gu, " ");
  const words = text.split(/\s+/).filter(Boolean);

  const kept = names
    .filter(({ name }) => hasMarathi(name))
    .map(({ name }) => ({ name, keys: name.split(/\s+/).map(key) }))
    .sort((a, b) => b.keys.length - a.keys.length);
  const tokens: Token[] = [];
  for (let i = 0; i < words.length; i++) {
    const name = kept.find(({ keys }) => keys.every((part, n) => {
      const spoken = key(words[i + n] ?? "");
      // The last word of a name may carry an ending, as in "शर्माला".
      return spoken === part || (n === keys.length - 1 && [...SUFFIXES, "कडून"].some((suffix) => spoken === part + key(suffix)));
    }));
    if (name) {
      i += name.keys.length - 1;
      tokens.push({ kind: "name", text: name.name });
      if (words[i].endsWith("कडून")) tokens.push({ kind: "word", text: "from" });
      continue;
    }
    const word = words[i];
    if (/^\d+(\.\d+)?$/.test(word)) tokens.push({ kind: "number", value: Number(word), size: "digits" });
    else if (!hasMarathi(word)) tokens.push({ kind: "latin", text: word });
    else {
      const fraction = FRACTIONS.get(key(word));
      const next = words[i + 1] && numberToken(words[i + 1]);
      if (fraction && next && next.kind === "number") {
        // "साडे तीनशे" said as two words.
        const joined = numberToken(word + words[i + 1]);
        if (joined) {
          tokens.push(joined);
          i++;
          continue;
        }
      }
      const number = numberToken(word);
      const from = /^(.{2,})कडून$/.exec(word);
      if (number) tokens.push(number);
      else if (from) tokens.push({ kind: "name", text: inLatin(from[1]) }, { kind: "word", text: "from" });
      else tokens.push(wordToken(word));
    }
  }

  const known = new Set(names.flatMap(({ name }) => name.toLowerCase().split(/\s+/)));
  const paying = tokens.some((token) => token.kind === "word" && token.text === "paid");
  const out: { text: string; name?: boolean; number?: boolean }[] = [];
  for (let i = 0; i < tokens.length; ) {
    const token = tokens[i];
    if (token.kind === "number" || token.kind === "big" || token.kind === "hundred") {
      const number = readNumber(tokens, i, out.at(-1)?.text === "size");
      if (number) out.push({ text: String(Math.round(number.value * 100) / 100), number: true });
      i = number?.end ?? i + 1;
      continue;
    }
    i++;
    if (token.text === "") continue;
    if (token.text === "from") {
      // Marathi says "Sharma from"; English says "from Sharma".
      let at = out.length;
      while (at > 0 && out[at - 1].name) at--;
      out.splice(at, 0, { text: "from" });
    } else if (token.text === "size" && out.at(-1)?.number && (token.kind === "word" && token.of || !startsSize(tokens[i]))) {
      // "३० साइजची जीन्स": the number comes before the word.
      out.splice(-1, 0, { text: "size" });
    } else if (token.text === "no" && out.at(-1)?.text === "size") {
      out.splice(-1, 0, { text: "no" });
    } else {
      // "शर्माला पाच हजार दिले": the ending on the person's name goes.
      const text = token.kind === "name" && paying && !hasMarathi(token.text) && !known.has(token.text) ? token.text.replace(/(.{3,})(?:la|na)$/, "$1") : token.text;
      out.push({ text, name: token.kind === "name" });
    }
  }
  return out
    .map((item) => item.text)
    .join(" ")
    // "प्रत्येकी चारशे रुपये" is "400 rupees each".
    .replace(/\beach (\d+(?:\.\d+)?)( rupees)?/g, "$1$2 each");
}

const startsSize = (token: Token | undefined) =>
  token !== undefined && (token.kind === "number" || (token.kind !== "hundred" && token.kind !== "big" && /^(xl|xxl|double|small|medium|large|free|no|[smlx]{1,4})$/i.test(token.text)));

/** Each version of what was heard, in words the voice reader knows. */
export const allInEnglish = (heard: readonly string[], names: readonly { name: string }[] = []) => heard.map((text) => toEnglish(text, names));
