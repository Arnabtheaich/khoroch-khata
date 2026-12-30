"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_CATEGORIES,
  type Category,
  type Expense,
  type ExpenseRepository,
} from "@/lib/types";
import { localExpenseRepository } from "@/lib/storage";
import { supabaseExpenseRepository } from "@/lib/repository-supabase";
import { createClient } from "@/lib/supabase/client";
import ThemeToggle from "./ThemeToggle";
import { parseQuickEntry, normalizeDigits } from "@/lib/parser";
import {
  formatTaka,
  formatDateLabel,
  monthLabel,
  toBengaliDigits,
  todayIso,
  BENGALI_WEEKDAYS_SHORT,
} from "@/lib/format";

/* ---------- inline SVG icons (no emoji UI icons) ---------- */
function Icon({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

const ICONS = {
  wallet:
    "M21 12V7H5a2 2 0 0 1 0-4h14v4 M3 5v14a2 2 0 0 0 2 2h16v-5 M18 12a2 2 0 0 0 0 4h4v-4Z",
  prev: "m15 18-6-6 6-6",
  next: "m9 18 6-6-6-6",
  plus: "M12 5v14 M5 12h14",
  pencil: "M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z",
  trash:
    "M3 6h18 M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
  x: "M18 6 6 18 M6 6l12 12",
};

interface Notice {
  items: { label: string; amountPaisa: number; category: string }[];
  dayTotal: number;
  monthTotal: number;
  unparsed: string[];
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function downloadCsv(filename: string, expenses: Expense[]) {
  const rows = [
    "তারিখ,category,বিবরণ,টাকা",
    ...[...expenses]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) =>
        [
          e.date,
          csvEscape(e.category),
          csvEscape(e.note),
          String(e.amountPaisa / 100),
        ].join(","),
      ),
  ];
  const blob = new Blob(["﻿" + rows.join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Tracker({
  mode,
  userLabel,
}: {
  mode: "preview" | "supabase";
  userLabel?: string;
}) {
  const repo: ExpenseRepository =
    mode === "supabase" ? supabaseExpenseRepository : localExpenseRepository;

  const today = todayIso();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [quickText, setQuickText] = useState("");
  const [quickDate, setQuickDate] = useState(today);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [quickError, setQuickError] = useState("");

  const [amount, setAmount] = useState("");
  const [formDate, setFormDate] = useState(today);
  const [formCategory, setFormCategory] = useState<Category>("খাবার");
  const [formNote, setFormNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [dataMessage, setDataMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, categories] = await Promise.all([
          repo.list(),
          repo.listCustomCategories(),
        ]);
        if (!cancelled) {
          setExpenses(list);
          setCustomCategories(categories);
        }
      } catch {
        if (!cancelled) setError("হিসাব লোড করা যায়নি। আবার চেষ্টা করুন।");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const monthPrefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(monthPrefix)),
    [expenses, monthPrefix],
  );
  const monthTotal = monthExpenses.reduce((s, e) => s + e.amountPaisa, 0);
  const todayTotal = expenses
    .filter((e) => e.date === today)
    .reduce((s, e) => s + e.amountPaisa, 0);
  const recordedDays = new Set(monthExpenses.map((e) => e.date)).size;
  const dailyAverage =
    recordedDays > 0 ? Math.round(monthTotal / recordedDays) : 0;

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of monthExpenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amountPaisa);
    }
    return [...map.entries()]
      .map(([cat, total]) => ({ cat, total }))
      .sort((a, b) => b.total - a.total);
  }, [monthExpenses]);

  const dayTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of monthExpenses) {
      map.set(e.date, (map.get(e.date) ?? 0) + e.amountPaisa);
    }
    return map;
  }, [monthExpenses]);
  const maxDayTotal = Math.max(0, ...dayTotals.values());
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();

  const visibleExpenses = selectedDay
    ? monthExpenses.filter((e) => e.date === selectedDay)
    : monthExpenses;
  const grouped = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const e of visibleExpenses) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [visibleExpenses]);

  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];
  const quickPreview = useMemo(
    () =>
      quickText.trim()
        ? parseQuickEntry(quickText, quickDate || today)
        : { entries: [], unparsed: [] },
    [quickText, quickDate, today],
  );

  function moveMonth(delta: number) {
    setCursor((c) => {
      const next = new Date(c.year, c.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
    setSelectedDay(null);
  }
  const isCurrentMonth =
    cursor.year === Number(today.slice(0, 4)) &&
    cursor.month === Number(today.slice(5, 7)) - 1;

  function tapDay(iso: string) {
    if (selectedDay === iso) {
      setSelectedDay(null);
    } else {
      setSelectedDay(iso);
      setQuickDate(iso);
      setFormDate(iso);
    }
  }

  async function submitQuick(event: React.FormEvent) {
    event.preventDefault();
    setQuickError("");
    const { entries, unparsed } = parseQuickEntry(quickText, quickDate || today);
    if (entries.length === 0) {
      setQuickError("কোনো খরচ বোঝা যায়নি। যেমন লিখুন: খাবার ১৮০");
      return;
    }
    try {
      const added = await repo.addMany(
        entries.map(({ sourceText: _source, ...input }) => input),
      );
      const next = [...added, ...expenses];
      setExpenses(next);
      const date = quickDate || today;
      setNotice({
        items: entries.map((e) => ({
          label: e.note,
          amountPaisa: e.amountPaisa,
          category: e.category,
        })),
        dayTotal: next
          .filter((e) => e.date === date)
          .reduce((s, e) => s + e.amountPaisa, 0),
        monthTotal: next
          .filter((e) => e.date.startsWith(date.slice(0, 7)))
          .reduce((s, e) => s + e.amountPaisa, 0),
        unparsed,
      });
      setQuickText("");
    } catch {
      setQuickError("যোগ করা যায়নি। আবার চেষ্টা করুন।");
    }
  }

  async function submitManual(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const amountTaka = Number(normalizeDigits(amount).replace(/,/g, ""));
    if (!Number.isFinite(amountTaka) || amountTaka < 0 || !formDate) {
      setError("সঠিক পরিমাণ আর তারিখ দিন।");
      return;
    }
    const input = {
      amountPaisa: Math.round(amountTaka * 100),
      category: formCategory,
      note: formNote.trim() || formCategory,
      date: formDate,
    };
    try {
      if (editingId) {
        const updated = await repo.update(editingId, input);
        setExpenses(expenses.map((e) => (e.id === editingId ? updated : e)));
        setEditingId(null);
      } else {
        const added = await repo.add(input);
        setExpenses([added, ...expenses]);
      }
      setAmount("");
      setFormNote("");
    } catch {
      setError("সেভ করা যায়নি। আবার চেষ্টা করুন।");
    }
  }

  function startEdit(expense: Expense) {
    setEditingId(expense.id);
    setAmount(String(expense.amountPaisa / 100));
    setFormDate(expense.date);
    setFormCategory(expense.category);
    setFormNote(expense.note);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function removeExpense(id: string) {
    try {
      await repo.remove(id);
      setExpenses(expenses.filter((e) => e.id !== id));
      if (editingId === id) setEditingId(null);
    } catch {
      setError("মুছা যায়নি। আবার চেষ্টা করুন।");
    }
  }

  async function addCustomCategory() {
    const name = newCategory.trim();
    if (!name || allCategories.includes(name)) return;
    try {
      await repo.addCustomCategory(name);
      setCustomCategories([...customCategories, name]);
      setFormCategory(name);
      setNewCategory("");
    } catch {
      setError("বিভাগ যোগ করা যায়নি।");
    }
  }

  async function removeCustomCategory(name: string) {
    try {
      await repo.removeCustomCategory(name);
      setCustomCategories(customCategories.filter((c) => c !== name));
      if (formCategory === name) setFormCategory("অন্যান্য");
    } catch {
      setError("বিভাগ মুছা যায়নি।");
    }
  }

  async function deleteAllData() {
    try {
      await repo.deleteAllData();
      setExpenses([]);
      setCustomCategories([]);
      setConfirmDeleteAll(false);
      setDataMessage("আপনার সব তথ্য মুছে ফেলা হয়েছে।");
    } catch {
      setDataMessage("তথ্য মুছা যায়নি। আবার চেষ্টা করুন।");
    }
  }

  async function deleteAccount() {
    try {
      const response = await fetch("/api/delete-account", { method: "POST" });
      if (response.ok) {
        const supabase = createClient();
        await supabase.auth.signOut();
        window.location.reload();
        return;
      }
      setDataMessage(
        "এই deployment-এ অ্যাকাউন্ট মুছা চালু নেই। চাইলে ওপর থেকে সব তথ্য মুছে ফেলতে পারেন।",
      );
    } catch {
      setDataMessage("অ্যাকাউন্ট মুছা যায়নি। আবার চেষ্টা করুন।");
    }
    setConfirmDeleteAccount(false);
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.reload();
  }

  return (
    <main className="page">
      <header className="header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Icon path={ICONS.wallet} size={24} />
          </div>
          <div>
            <h1>দৈনিক খরচ ট্র্যাকার</h1>
            <p>
              {mode === "preview"
                ? "প্রতিদিনের খরচ লিখুন, মাস শেষে পুরো হিসাব দেখুন"
                : (userLabel ?? "আপনার হিসাব")}
            </p>
          </div>
        </div>
        <div className="header-actions">
          {mode === "supabase" && (
            <button type="button" className="btn btn-ghost" onClick={signOut}>
              <Icon path={ICONS.logout} size={18} />
              লগআউট
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      {mode === "preview" && (
        <p className="preview-banner" role="status">
          <strong>ডেভ প্রিভিউ মোড:</strong> Supabase এখনো সেটআপ করা হয়নি
          (env var নেই), তাই এটি শুধু একটি প্রিভিউ — তথ্য এই ব্রাউজারেই থাকে,
          অ্যাকাউন্টে sync হয় না। সেটআপের ধাপ README-তে দেওয়া আছে।
        </p>
      )}

      <div className="month-nav">
        <button
          type="button"
          className="icon-btn"
          onClick={() => moveMonth(-1)}
          aria-label="আগের মাস"
        >
          <Icon path={ICONS.prev} />
        </button>
        <h2 key={monthPrefix} className="month-title month-anim">
          {monthLabel(cursor.year, cursor.month)}
        </h2>
        <button
          type="button"
          className="icon-btn"
          onClick={() => moveMonth(1)}
          disabled={isCurrentMonth}
          aria-label="পরের মাস"
        >
          <Icon path={ICONS.next} />
        </button>
      </div>

      <section className="kpi-board" aria-label="মাসের সারসংক্ষেপ">
        <p className="kpi-main-label">এই মাসের মোট খরচ</p>
        <p className="kpi-main-value" key={monthPrefix}>
          {formatTaka(monthTotal)}
        </p>
        <div className="kpi-tiles">
          <div className="kpi-tile">
            <p>আজকের খরচ</p>
            <strong>{formatTaka(todayTotal)}</strong>
          </div>
          <div className="kpi-tile">
            <p>দৈনিক গড় (রেকর্ড করা দিনে)</p>
            <strong>{formatTaka(dailyAverage)}</strong>
          </div>
          <div className="kpi-tile">
            <p>রেকর্ড করা দিন</p>
            <strong>{toBengaliDigits(recordedDays)} দিন</strong>
          </div>
        </div>
      </section>

      {error && (
        <p className="feedback-err" role="alert">
          {error}
        </p>
      )}

      <section className="card" aria-labelledby="quick-title">
        <h2 id="quick-title">দ্রুত লিখুন</h2>
        <p className="muted">
          স্বাভাবিকভাবে লিখলেই হবে — যেমন: খাবার ১৮০, বাস ভাড়া ২০ অথবা
          transportation 20। আজকের তারিখে যোগ হবে।
        </p>
        <form onSubmit={submitQuick}>
          <div className="quick-row">
            <input
              className="input"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="খাবার ১৮০, বাস ভাড়া ২০"
              aria-label="দ্রুত খরচ লিখুন"
            />
            <input
              className="input input-date"
              type="date"
              value={quickDate}
              max={today}
              onChange={(e) => setQuickDate(e.target.value)}
              aria-label="তারিখ"
            />
            <button type="submit" className="btn">
              <Icon path={ICONS.plus} size={18} />
              যোগ করুন
            </button>
          </div>
          {quickPreview.entries.length > 0 && (
            <div className="quick-preview" aria-live="polite">
              {quickPreview.entries.map((entry, i) => (
                <span className="chip chip-preview" key={i}>
                  {entry.note} · {entry.category} ·{" "}
                  {formatTaka(entry.amountPaisa)}
                </span>
              ))}
            </div>
          )}
          {quickError && (
            <p className="feedback-err" role="alert">
              {quickError}
            </p>
          )}
          {notice && (
            <div className="notice" role="status">
              <p>
                যোগ হয়েছে:{" "}
                {notice.items
                  .map(
                    (item) =>
                      `${item.label} ${formatTaka(item.amountPaisa)} (${item.category})`,
                  )
                  .join(", ")}
                । ওই দিনের মোট {formatTaka(notice.dayTotal)}, মাসের মোট{" "}
                {formatTaka(notice.monthTotal)}।
              </p>
              {notice.unparsed.length > 0 && (
                <p>বোঝা যায়নি: {notice.unparsed.join(", ")}</p>
              )}
            </div>
          )}
        </form>
      </section>

      <section className="card" aria-labelledby="add-title">
        <h2 id="add-title">
          {editingId ? "খরচ সম্পাদনা করুন" : "নতুন খরচ যোগ করুন"}
        </h2>
        <p className="muted">পরিমাণ, তারিখ আর বিভাগ বেছে নিন।</p>
        <form ref={formRef} onSubmit={submitManual}>
          <div className="form-grid">
            <label className="field">
              <span>পরিমাণ (টাকা)</span>
              <input
                className="input"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="১৮০"
                required
              />
            </label>
            <label className="field">
              <span>তারিখ</span>
              <input
                className="input"
                type="date"
                value={formDate}
                max={today}
                onChange={(e) => setFormDate(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>বিবরণ (ঐচ্ছিক)</span>
              <input
                className="input"
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                placeholder="যেমন: দুপুরের খাবার"
              />
            </label>
          </div>
          <div className="chips" role="group" aria-label="বিভাগ বেছে নিন">
            {allCategories.map((cat) => (
              <span className="chip-wrap" key={cat}>
                <button
                  type="button"
                  className={`chip${formCategory === cat ? " chip-selected" : ""}`}
                  aria-pressed={formCategory === cat}
                  onClick={() => setFormCategory(cat)}
                >
                  {cat}
                </button>
                {customCategories.includes(cat) && (
                  <button
                    type="button"
                    className="chip-remove"
                    aria-label={`${cat} বিভাগ মুছুন`}
                    onClick={() => removeCustomCategory(cat)}
                  >
                    <Icon path={ICONS.x} size={12} />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="custom-category-row">
            <input
              className="input"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="নিজের বিভাগ বানান, যেমন: পোষা প্রাণী"
              aria-label="নতুন বিভাগের নাম"
            />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={addCustomCategory}
            >
              বিভাগ যোগ করুন
            </button>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn">
              {editingId ? "সেভ করুন" : "যোগ করুন"}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditingId(null);
                  setAmount("");
                  setFormNote("");
                }}
              >
                বাতিল
              </button>
            )}
          </div>
        </form>
      </section>

      {/* calendar view (দিন অনুযায়ী খাতা) */}
      <section className="card" aria-labelledby="calendar-title">
        <div className="section-head">
          <h2 id="calendar-title">দিন অনুযায়ী খাতা</h2>
          {selectedDay && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setSelectedDay(null)}
            >
              সব দিন দেখাও
            </button>
          )}
        </div>
        <div className="calendar-grid" role="group" aria-label="দিন বেছে নিন">
          {BENGALI_WEEKDAYS_SHORT.map((day) => (
            <div className="calendar-head" key={day}>
              {day}
            </div>
          ))}
          {Array.from({ length: firstWeekday }, (_, i) => (
            <div className="day-cell blank" key={`blank-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(
            (day, index) => {
              const iso = `${monthPrefix}-${String(day).padStart(2, "0")}`;
              const total = dayTotals.get(iso);
              const recorded = total !== undefined;
              const heat =
                recorded && maxDayTotal > 0 ? total / maxDayTotal : 0;
              const classes = [
                "day-cell",
                recorded ? "recorded" : "",
                iso === today ? "today" : "",
                iso === selectedDay ? "selected" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  type="button"
                  key={`${monthPrefix}-${day}`}
                  className={classes}
                  style={
                    {
                      "--heat": heat,
                      animationDelay: `${Math.min(index * 14, 380)}ms`,
                    } as React.CSSProperties
                  }
                  disabled={iso > today}
                  aria-pressed={iso === selectedDay}
                  aria-label={`${formatDateLabel(iso)}${recorded ? `, মোট ${formatTaka(total)}` : ", রেকর্ড নেই"}`}
                  onClick={() => tapDay(iso)}
                >
                  <span className="day-num">{toBengaliDigits(day)}</span>
                  <span className="day-total">
                    {recorded ? formatTaka(total) : "—"}
                  </span>
                </button>
              );
            },
          )}
        </div>
        <p className="calendar-caption">
          দিনে চাপ দিলে সেই দিনের হিসাব আলাদা করে দেখাবে। অ্যাম্বার ঘেরা
          দিনটা আজ।
        </p>
      </section>

      <section className="card" aria-labelledby="category-title">
        <h2 id="category-title">বিভাগ অনুযায়ী খরচ</h2>
        <p className="muted">{monthLabel(cursor.year, cursor.month)}-এর হিসাব</p>
        {categoryTotals.length === 0 ? (
          <p className="empty">এই মাসে এখনো কোনো খরচ যোগ হয়নি।</p>
        ) : (
          categoryTotals.map(({ cat, total }, i) => {
            const share = monthTotal > 0 ? (total / monthTotal) * 100 : 0;
            return (
              <div
                className="cat-row cat-anim"
                key={`${monthPrefix}-${cat}`}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="cat-head">
                  <span className="cat-name">{cat}</span>
                  <span className="cat-amount">
                    {formatTaka(total)}{" "}
                    <span className="cat-pct">
                      ({toBengaliDigits(Math.round(share))}%)
                    </span>
                  </span>
                </div>
                <div
                  className="bar"
                  role="progressbar"
                  aria-valuenow={Math.round(share)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${cat} মোট খরচের ${toBengaliDigits(Math.round(share))} শতাংশ`}
                >
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.max(2, share)}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="card" aria-labelledby="list-title">
        <div className="section-head">
          <h2 id="list-title">খরচের তালিকা</h2>
          <span className="muted">
            {selectedDay
              ? formatDateLabel(selectedDay)
              : monthLabel(cursor.year, cursor.month)}
          </span>
        </div>
        {loading ? (
          <p className="empty">লোড হচ্ছে…</p>
        ) : grouped.length === 0 ? (
          <p className="empty">
            {selectedDay
              ? "এই দিনে কোনো খরচের রেকর্ড নেই।"
              : "এই মাসে এখনো কোনো খরচ যোগ হয়নি। ওপরে থেকে প্রথম খরচটা যোগ করুন।"}
          </p>
        ) : (
          grouped.map(([date, dayExpenses]) => (
            <div className="day-group fade-anim" key={date}>
              <div className="day-group-head">
                <h3>{formatDateLabel(date)}</h3>
                <strong>
                  {formatTaka(
                    dayExpenses.reduce((s, e) => s + e.amountPaisa, 0),
                  )}
                </strong>
              </div>
              <ul className="expense-list">
                {dayExpenses.map((expense) => (
                  <li className="expense-row" key={expense.id}>
                    <div className="expense-main">
                      <span className="expense-note">
                        {expense.note || expense.category}
                      </span>
                      <span className="expense-category">
                        {expense.category}
                      </span>
                    </div>
                    <strong className="expense-amount">
                      {formatTaka(expense.amountPaisa)}
                    </strong>
                    <button
                      type="button"
                      className="icon-btn icon-btn-small"
                      aria-label="সম্পাদনা করুন"
                      onClick={() => startEdit(expense)}
                    >
                      <Icon path={ICONS.pencil} size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-small icon-btn-danger"
                      aria-label="মুছে ফেলুন"
                      onClick={() => removeExpense(expense.id)}
                    >
                      <Icon path={ICONS.trash} size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <section className="card" aria-labelledby="data-title">
        <h2 id="data-title">আমার তথ্য</h2>
        <p className="muted">
          চাইলে আপনার সব খরচ ও নিজের তৈরি বিভাগ স্থায়ীভাবে মুছে ফেলতে
          পারেন। মুছার আগে CSV ডাউনলোড করে রাখতে পারেন।
        </p>
        <div className="data-actions">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={monthExpenses.length === 0}
            onClick={() =>
              downloadCsv(`khoroch-${monthPrefix}.csv`, monthExpenses)
            }
          >
            <Icon path={ICONS.download} size={18} />
            এই মাসের CSV
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={expenses.length === 0}
            onClick={() => downloadCsv("khoroch-all.csv", expenses)}
          >
            <Icon path={ICONS.download} size={18} />
            সব তথ্যের CSV
          </button>
          {!confirmDeleteAll ? (
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => setConfirmDeleteAll(true)}
            >
              সব তথ্য মুছে ফেলুন
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-danger"
                onClick={deleteAllData}
              >
                হ্যাঁ, সব মুছে ফেলুন
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setConfirmDeleteAll(false)}
              >
                থাক, মুছব না
              </button>
            </>
          )}
          {mode === "supabase" &&
            (!confirmDeleteAccount ? (
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={() => setConfirmDeleteAccount(true)}
              >
                অ্যাকাউন্ট মুছে ফেলুন
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={deleteAccount}
                >
                  হ্যাঁ, অ্যাকাউন্ট মুছুন
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setConfirmDeleteAccount(false)}
                >
                  থাক, মুছব না
                </button>
              </>
            ))}
        </div>
        {dataMessage && (
          <p className="notice" role="status">
            {dataMessage}
          </p>
        )}
      </section>
    </main>
  );
}
