import type { Expense, ExpenseRepository, NewExpense } from "./types";

const STORAGE_KEY = "daily-expense-tracker:preview:expenses";
const CATEGORIES_KEY = "daily-expense-tracker:preview:categories";

function readAll(): Expense[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is Expense =>
        typeof e === "object" &&
        e !== null &&
        typeof (e as Expense).id === "string" &&
        typeof (e as Expense).amountPaisa === "number" &&
        typeof (e as Expense).date === "string",
    );
  } catch {
    return [];
  }
}

function writeAll(expenses: Expense[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

function makeExpense(input: NewExpense): Expense {
  return {
    ...input,
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
  };
}

function readCategories(): string[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(CATEGORIES_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? parsed.filter((c): c is string => typeof c === "string")
      : [];
  } catch {
    return [];
  }
}

function writeCategories(categories: string[]): void {
  window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
}

/**
 * DEV PREVIEW ONLY repository: used solely when Supabase env vars are
 * missing, so the UI can be previewed. Data stays in this browser and
 * is never synced to an account.
 */
export const localExpenseRepository: ExpenseRepository = {
  async list() {
    return readAll().sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
  },
  async add(input) {
    const expense = makeExpense(input);
    writeAll([expense, ...readAll()]);
    return expense;
  },
  async addMany(inputs) {
    const made = inputs.map(makeExpense);
    writeAll([...made, ...readAll()]);
    return made;
  },
  async update(id, input) {
    const all = readAll();
    const index = all.findIndex((e) => e.id === id);
    if (index === -1) throw new Error("Expense not found");
    const updated = { ...all[index], ...input };
    all[index] = updated;
    writeAll(all);
    return updated;
  },
  async remove(id) {
    writeAll(readAll().filter((e) => e.id !== id));
  },
  async listCustomCategories() {
    return readCategories();
  },
  async addCustomCategory(name) {
    const categories = readCategories();
    if (!categories.includes(name)) writeCategories([...categories, name]);
  },
  async removeCustomCategory(name) {
    writeCategories(readCategories().filter((c) => c !== name));
  },
  async deleteAllData() {
    writeAll([]);
    writeCategories([]);
  },
};
