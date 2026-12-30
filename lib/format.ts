const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** Format paisa as Bengali-numeral taka, e.g. 18000 -> "১৮০ টাকা". */
export function formatTaka(amountPaisa: number): string {
  const taka = amountPaisa / 100;
  const text = Number.isInteger(taka)
    ? taka.toLocaleString("en-IN")
    : taka.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return `${toBengaliDigits(text)} টাকা`;
}

export const BENGALI_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

export function monthLabel(year: number, monthIndex: number): string {
  return `${BENGALI_MONTHS[monthIndex]} ${toBengaliDigits(year)}`;
}

const BENGALI_WEEKDAYS = [
  "রবিবার",
  "সোমবার",
  "মঙ্গলবার",
  "বুধবার",
  "বৃহস্পতিবার",
  "শুক্রবার",
  "শনিবার",
];

export const BENGALI_WEEKDAYS_SHORT = [
  "রবি",
  "সোম",
  "মঙ্গল",
  "বুধ",
  "বৃহঃ",
  "শুক্র",
  "শনি",
];

/** "2026-01-05" -> "৫ জানুয়ারি ২০২৬, সোমবার" (weekday computed locally). */
export function formatDateLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${toBengaliDigits(d)} ${BENGALI_MONTHS[m - 1]} ${toBengaliDigits(y)}, ${BENGALI_WEEKDAYS[date.getDay()]}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
