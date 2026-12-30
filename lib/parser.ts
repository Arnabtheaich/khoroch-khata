import type { Category, NewExpense } from "./types.ts";

export interface ParsedEntry extends NewExpense {
  /** The text fragment this entry was parsed from. */
  sourceText: string;
}

export interface ParseResult {
  entries: ParsedEntry[];
  /** Fragments that could not be understood (no amount found). */
  unparsed: string[];
}

const BN_TO_EN: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

export function normalizeDigits(text: string): string {
  return text.replace(/[০-৯]/g, (d) => BN_TO_EN[d] ?? d);
}

/**
 * Ordered synonym rules. Order matters: specific phrases are checked
 * before general ones, so "বাসা ভাড়া" (housing) wins over "ভাড়া"
 * (transport), "বাস ভাড়া" (bus fare) is transport, and bare "ধার"
 * deliberately does not match ধার পরিশোধ — only repayment phrasing does.
 */
const RULES: { category: Category; patterns: string[] }[] = [
  {
    category: "বাসা ভাড়া",
    patterns: ["বাসা ভাড়া", "বাসাভাড়া", "basha bhara", "basa bhara", "house rent", "home rent", "room rent", "মেস ভাড়া", "mess bhara"],
  },
  {
    category: "ধার পরিশোধ",
    patterns: [
      "ধার পরিশোধ", "ঋণ শোধ", "ঋণ পরিশোধ", "কিস্তি",
      "loan repayment", "loan repay", "dhar porishodh", "dhar porisodh",
      "emi",
    ],
  },
  {
    category: "যাতায়াত",
    patterns: [
      "ট্রান্সপোর্টেশন", "যাতায়াত", "বাস ভাড়া", "রিকশা", "ভাড়া",
      "transportation", "transport", "rickshaw", "bus fare", "bus",
      "cng", "অটো", "ট্যাক্সি", "taxi", "uber", "pathao", "ট্রেন", "train",
      "jatayat", "bhara", "vara",
    ],
  },
  {
    category: "খাবার",
    patterns: [
      "খাবার", "খাওয়া", "দুপুরের খাবার", "রাতের খাবার", "নাস্তা", "চা",
      "food", "khabar", "lunch", "dinner", "breakfast", "snacks", "tea",
      "coffee", "কফি", "বাজার",
    ],
  },
  {
    category: "বিল",
    patterns: [
      "বিল", "বিদ্যুৎ", "পানির বিল", "গ্যাস বিল", "ইন্টারনেট বিল",
      "bill", "electricity", "internet", "wifi", "মোবাইল রিচার্জ",
      "রিচার্জ", "recharge", "mobile recharge",
    ],
  },
  {
    category: "শিক্ষা",
    patterns: [
      "শিক্ষা", "পড়াশোনা", "বই", "কোর্স", "টিউশন", "পরীক্ষা",
      "education", "book", "course", "tuition", "shikkha", "boi",
    ],
  },
  {
    category: "স্বাস্থ্য",
    patterns: [
      "স্বাস্থ্য", "ওষুধ", "ডাক্তার", "হাসপাতাল", "চিকিৎসা",
      "health", "medicine", "doctor", "hospital", "oshudh",
    ],
  },
  {
    category: "কেনাকাটা",
    patterns: [
      "কেনাকাটা", "কেনা", "জামা", "কাপড়", "জুতা",
      "shopping", "kenakata", "clothes", "shoes",
    ],
  },
];

export function detectCategory(text: string): Category {
  const lower = text.toLowerCase();
  // Standalone বাস (bus), without matching বাসা (home).
  if (/(^|\s)বাস(\s|$)/.test(lower)) return "যাতায়াত";
  for (const rule of RULES) {
    for (const pattern of rule.patterns) {
      if (lower.includes(pattern.toLowerCase())) return rule.category;
    }
  }
  return "অন্যান্য";
}

const ZERO_DAY = ["আজ খরচ নেই", "খরচ নেই", "no expense", "khoroch nei", "khoroc nei"];

/**
 * Parse quick-entry text like "খাবার ১৮০, ট্রান্সপোর্টেশন ২০",
 * "transportation 20", "300+80+100" or "আজ খরচ নেই" into entries
 * dated `date` (YYYY-MM-DD).
 */
export function parseQuickEntry(text: string, date: string): ParseResult {
  const entries: ParsedEntry[] = [];
  const unparsed: string[] = [];
  const trimmed = text.trim();
  if (!trimmed) return { entries, unparsed };

  if (ZERO_DAY.some((z) => trimmed.toLowerCase().includes(z))) {
    entries.push({
      amountPaisa: 0,
      category: "অন্যান্য",
      note: "আজ খরচ নেই",
      date,
      sourceText: trimmed,
    });
    return { entries, unparsed };
  }

  const segments = trimmed
    .split(/[,;\n]+|\s+(?:আর|এবং|and)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of segments) {
    const normalized = normalizeDigits(segment);
    // Amount: a number, optionally a sum like 300+80+100, optionally decimal.
    const match = normalized.match(
      /\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)*/,
    );
    if (!match) {
      unparsed.push(segment);
      continue;
    }
    const amountTaka = match[0]
      .split("+")
      .reduce((sum, part) => sum + Number(part.trim()), 0);
    const at = match.index ?? 0;
    const note = (segment.slice(0, at) + segment.slice(at + match[0].length))
      .replace(/টাকা|taka|tk|৳/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    entries.push({
      amountPaisa: Math.round(amountTaka * 100),
      category: detectCategory(segment),
      note: note || detectCategory(segment),
      date,
      sourceText: segment,
    });
  }
  return { entries, unparsed };
}
