import { expect, it } from "vitest";
import { LESSONS } from "@/lib/guide";
import { MARATHI } from "@/lib/marathi-text";

it("has Marathi for every lesson, step and button", () => {
  const texts = LESSONS.flatMap(({ title, about, steps }) => [title, about, ...steps.flatMap(({ text, button }) => (button ? [text, button] : [text]))]);
  expect(texts.filter((text) => !MARATHI[text])).toEqual([]);
});

it("names the button in both languages wherever a step has one", () => {
  for (const { text, button } of LESSONS.flatMap(({ steps }) => steps)) {
    expect(text.includes("{button}")).toBe(button !== undefined);
    expect(MARATHI[text].includes("{button}")).toBe(button !== undefined);
  }
});
