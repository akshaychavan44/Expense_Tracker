// Runs in each live build: shows in the build log whether Gemini still answers, and how it
// reads some made-up sentences. A failure never stops the build, because the app works without it.
import { askGemini } from "../src/lib/gemini.ts";

const key = process.env.GEMINI_API_KEY;
const products = ["Jeans", "Natkhat full", "Natkhat half", "Leggings", "Shirt", "Two Kids"];
const suppliers = ["Sharma Traders", "Gupta Garments"];
const sentences = [
  ["sell nut cut half 250 rupees"],
  ["2 jeans size 30 800, 1 shirt size 12 350 and leggings 150"],
  ["sold 3 leggings 75 each"],
  ["sell jeans size 30"],
  ["add 10 jeans size 30 to stock"],
  ["दोन जीन्स विका साइज तीस आठशे रुपये", "2 jeans sell size 30 800 rupees"],
  ["शर्माला पाच हजार रोख दिले", "sharma 5000 cash paid"],
  ["shirt 12 rate 500 given for 350"],
  ["show me the sales page of yesterday"],
  ["bought 10 shirts size 12 for 2000 and 5 jeans size 30 for 1500 from sharma paid 1000 cash"],
  ["gave gupta five thousand by phone pay yesterday"],
  ["which size sells most this month"],
  ["who do I owe the most"],
  ["how many jeans are left"],
  ["how do I add a new supplier"],
  ["I typed a wrong sale what should I do"],
];

if (!key) {
  console.log("Gemini check: no key here, the app uses its own voice reading.");
} else {
  // Three at a time: a burst of every sentence at once is slower than real use.
  const waiting = [...sentences];
  const work = async () => {
    for (let heard = waiting.shift(); heard; heard = waiting.shift()) {
      const start = Date.now();
      try {
        const { reply, model } = await askGemini(key, { heard, products, suppliers, today: "2026-12-30" });
        const said = Object.entries(reply).filter(([, v]) => v !== null && v !== "none" && !(Array.isArray(v) && !v.length));
        console.log(`Gemini check: ${Date.now() - start} ms ${model} "${heard[0]}" -> ${JSON.stringify(Object.fromEntries(said))}`);
      } catch (error) {
        console.log(`Gemini check: ${Date.now() - start} ms FAILED "${heard[0]}": ${error.message}`);
      }
    }
  };
  await Promise.all([work(), work(), work()]);
}
