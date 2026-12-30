import { createClient } from "./supabase/client";
import type { Expense, ExpenseRepository, NewExpense } from "./types";

interface ExpenseRow {
  id: string;
  amount_paisa: number;
  category: string;
  note: string;
  expense_date: string;
  created_at: string;
}

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    amountPaisa: Number(row.amount_paisa),
    category: row.category,
    note: row.note ?? "",
    date: row.expense_date,
    createdAt: row.created_at,
  };
}

function toRow(input: NewExpense) {
  return {
    amount_paisa: input.amountPaisa,
    category: input.category,
    note: input.note,
    expense_date: input.date,
  };
}

async function requireUserId(): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Not signed in");
  return user.id;
}

const COLUMNS = "id, amount_paisa, category, note, expense_date, created_at";

/**
 * Production repository: Supabase Postgres. Every query is additionally
 * constrained by Row Level Security (auth.uid() = user_id), so a user can
 * only ever read or modify their own rows.
 */
export const supabaseExpenseRepository: ExpenseRepository = {
  async list() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .select(COLUMNS)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data as ExpenseRow[]).map(toExpense);
  },
  async add(input) {
    const userId = await requireUserId();
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .insert({ ...toRow(input), user_id: userId })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return toExpense(data as ExpenseRow);
  },
  async addMany(inputs) {
    const userId = await requireUserId();
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .insert(inputs.map((input) => ({ ...toRow(input), user_id: userId })))
      .select(COLUMNS);
    if (error) throw error;
    return (data as ExpenseRow[]).map(toExpense);
  },
  async update(id, input) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .update(toRow(input))
      .eq("id", id)
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return toExpense(data as ExpenseRow);
  },
  async remove(id) {
    const supabase = createClient();
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) throw error;
  },
  async listCustomCategories() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("user_categories")
      .select("name")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data as { name: string }[]).map((row) => row.name);
  },
  async addCustomCategory(name) {
    const userId = await requireUserId();
    const supabase = createClient();
    const { error } = await supabase
      .from("user_categories")
      .upsert(
        { user_id: userId, name },
        { onConflict: "user_id,name", ignoreDuplicates: true },
      );
    if (error) throw error;
  },
  async removeCustomCategory(name) {
    const supabase = createClient();
    const { error } = await supabase
      .from("user_categories")
      .delete()
      .eq("name", name);
    if (error) throw error;
  },
  async deleteAllData() {
    const userId = await requireUserId();
    const supabase = createClient();
    const expenses = await supabase
      .from("expenses")
      .delete()
      .eq("user_id", userId);
    if (expenses.error) throw expenses.error;
    const categories = await supabase
      .from("user_categories")
      .delete()
      .eq("user_id", userId);
    if (categories.error) throw categories.error;
  },
};
