// Quick-entry parser tests. Run: npm run test:parser
// Uses Node's built-in TypeScript type-stripping (Node 22.6+ / 24).
import assert from "node:assert";
import { parseQuickEntry, detectCategory } from "../lib/parser.ts";

const DATE = "2026-01-15";
let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("Bengali multi-entry with transport synonym", () => {
  const { entries, unparsed } = parseQuickEntry("খাবার ১৮০, ট্রান্সপোর্টেশন ২০", DATE);
  assert.equal(unparsed.length, 0);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].category, "খাবার");
  assert.equal(entries[0].amountPaisa, 18000);
  assert.equal(entries[1].category, "যাতায়াত");
  assert.equal(entries[1].amountPaisa, 2000);
});

check("English transportation", () => {
  const { entries } = parseQuickEntry("transportation 20", DATE);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].category, "যাতায়াত");
  assert.equal(entries[0].amountPaisa, 2000);
});

check("loan repayment", () => {
  const { entries } = parseQuickEntry("ধার পরিশোধ ৫০০", DATE);
  assert.equal(entries[0].category, "ধার পরিশোধ");
  assert.equal(entries[0].amountPaisa, 50000);
});

check("sum expression", () => {
  const { entries } = parseQuickEntry("300+80+100", DATE);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].amountPaisa, 48000);
});

check("zero day", () => {
  const { entries } = parseQuickEntry("আজ খরচ নেই", DATE);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].amountPaisa, 0);
});

check("বাসা ভাড়া is housing, বাস ভাড়া is transport", () => {
  assert.equal(detectCategory("বাসা ভাড়া"), "বাসা ভাড়া");
  assert.equal(detectCategory("বাস ভাড়া"), "যাতায়াত");
});

check("bare ধার is not loan repayment", () => {
  assert.equal(detectCategory("ধার"), "অন্যান্য");
  assert.equal(detectCategory("কিস্তি"), "ধার পরিশোধ");
  assert.equal(detectCategory("loan repayment"), "ধার পরিশোধ");
});

check("food synonyms", () => {
  assert.equal(detectCategory("খাবার"), "খাবার");
  assert.equal(detectCategory("food"), "খাবার");
  assert.equal(detectCategory("khabar"), "খাবার");
});

check("transport synonyms", () => {
  for (const word of ["রিকশা", "rickshaw", "বাস", "bus", "CNG", "অটো", "ট্যাক্সি", "Uber", "Pathao", "ট্রেন", "ভাড়া"]) {
    assert.equal(detectCategory(word), "যাতায়াত", word);
  }
});

check("unparsed fragments are reported", () => {
  const { entries, unparsed } = parseQuickEntry("খাবার, রিকশা ৬০", DATE);
  assert.equal(entries.length, 1);
  assert.equal(unparsed.length, 1);
});

console.log(`\n${passed} parser tests passed`);
