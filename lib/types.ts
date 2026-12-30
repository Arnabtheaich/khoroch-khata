export const DEFAULT_CATEGORIES = [
  "খাবার",
  "যাতায়াত",
  "বাসা ভাড়া",
  "বিল",
  "শিক্ষা",
  "স্বাস্থ্য",
  "কেনাকাটা",
  "ধার পরিশোধ",
  "অন্যান্য",
] as const;

/** Category is free text: defaults plus each user's custom categories. */
export type Category = string;

export interface Expense {
  id: string;
  /** Amount in paisa (100 paisa = 1 taka) to avoid float drift. */
  amountPaisa: number;
  category: Category;
  note: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  createdAt: string;
}

export interface NewExpense {
  amountPaisa: number;
  category: Category;
  note: string;
  date: string;
}

/**
 * Storage abstraction. The UI only talks to this interface.
 * Production implementation: Supabase Postgres with per-user RLS
 * (lib/repository-supabase.ts). A localStorage implementation exists only
 * as an explicitly labelled dev preview when Supabase env vars are missing.
 */
export interface ExpenseRepository {
  list(): Promise<Expense[]>;
  add(input: NewExpense): Promise<Expense>;
  addMany(inputs: NewExpense[]): Promise<Expense[]>;
  update(id: string, input: NewExpense): Promise<Expense>;
  remove(id: string): Promise<void>;
  /** Custom category names created by this user (defaults excluded). */
  listCustomCategories(): Promise<string[]>;
  addCustomCategory(name: string): Promise<void>;
  removeCustomCategory(name: string): Promise<void>;
  /** Delete every expense and custom category belonging to this user. */
  deleteAllData(): Promise<void>;
}
