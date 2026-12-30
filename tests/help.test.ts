import { expect, it } from "vitest";
import { askedHelp } from "@/lib/help";

it.each([
  ["what feature do you provide", "features"],
  ["what features do you have", "features"],
  ["what can you do", "features"],
  ["what does this app do", "features"],
  ["help", "features"],
  ["how do I add a supplier", "supplier"],
  ["how to correct a wrong sale", "edit"],
  ["how can I take a backup", "backup"],
  ["how do I change my password", "password"],
  ["how do I change my email", "password"],
  ["how do I email the backup", "backup"],
  ["how do I add a sale", "sale"],
  ["how do I pay sharma", "payment"],
  ["how many jeans are left", null],
  ["how much did I sell today", null],
  ["sell jeans size 30 400 rupees", null],
  ["paid sharma 5000 cash", null],
  ["today summary", null],
])("%s", (text, topic) => {
  expect(askedHelp([text])).toBe(topic);
});
