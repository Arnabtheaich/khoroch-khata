# খরচখাতা (KhorochKhata) — দৈনিক খরচ ট্র্যাকার

A Bengali-first daily expense tracker anyone can use: sign in with Google,
record each day's expenses, and see the month total, daily average,
recorded days, and a category breakdown. Quick entry understands Bengali,
Banglish, and English (e.g. `খাবার ১৮০, বাস ভাড়া ২০`,
`transportation 20`, `আজ খরচ নেই`).

**Stack:** Next.js (App Router, TypeScript) on Vercel + Supabase
(Postgres + Auth, Google OAuth). Every user's data is isolated by Row
Level Security (`auth.uid() = user_id`). New users start completely empty —
there is no seed or demo data.

> If the Supabase env vars are missing, the app still builds and runs in a
> clearly labelled **dev preview mode** (data only in that browser, no
> sync). That mode exists only so the UI can be previewed before setup;
> it is not the production data path.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your Supabase values (see setup below)
npm run dev                  # http://localhost:3000
npm run test:parser
npm run build
```

## One-time setup (do these yourself, in order)

### 1. Create the Supabase project and tables

1. Go to [supabase.com](https://supabase.com), sign in, and create a new
   project (free tier is fine to start). Save the database password
   somewhere safe.
2. In the project, open **SQL Editor → New query**, paste the whole of
   [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   This creates `profiles`, `expenses`, and `user_categories` (each
   user's own custom categories), enables RLS on all three with per-user
   policies, and auto-creates a profile row on signup. The script is
   idempotent, so re-running it is safe.
3. Note your project ref from the URL: `https://<project-ref>.supabase.co`.

### 2. Create a Google OAuth client

1. Go to [Google Cloud Console](https://console.cloud.google.com) →
   **APIs & Services → OAuth consent screen**. Choose **External**, fill in
   the app name and your email, and save. (While the app is in "Testing"
   status only listed test users can sign in; publish it when ready for
   everyone.)
2. Go to **APIs & Services → Credentials → Create credentials → OAuth
   client ID**, type **Web application**.
3. Under **Authorized redirect URIs**, add exactly:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   (Supabase also shows this URL in step 3 below — copy it from there to be
   sure.)
4. Create the client and copy the **Client ID** and **Client secret**.

### 3. Enable Google sign-in in Supabase

1. In Supabase, open **Authentication → Sign In / Providers → Google**,
   enable it, and paste the Client ID and Client secret from step 2. Save.
2. Open **Authentication → URL Configuration**:
   - **Site URL:** your production URL, e.g.
     `https://your-app.vercel.app` (use `http://localhost:3000` until the
     first deploy, then update it).
   - **Redirect URLs:** add both
     `http://localhost:3000/auth/callback` and
     `https://your-app.vercel.app/auth/callback`
     (add your custom domain too if you use one).

### 4. Copy the API keys

In Supabase, open **Project Settings → API** and copy:

- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- (Optional) **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` — this one
  is server-only, enables the in-app "delete my account" button, and must
  **never** be exposed to the browser or committed to git.

For local development, put them in `.env.local` (see `.env.example`).

### 5. Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In [Vercel](https://vercel.com), **Add New → Project** and import the
   repository. Framework preset: **Next.js** (auto-detected).
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (and optionally the server-only
   `SUPABASE_SERVICE_ROLE_KEY`).
4. Click **Deploy**. When it finishes, copy the production URL back into
   Supabase **Authentication → URL Configuration** (Site URL + redirect
   URL, step 3.2) if you had not already.
5. Open the site, sign in with Google, and add a test expense. Then sign
   in with a second Google account and confirm it starts empty and cannot
   see the first account's data.

### Free-tier note

Supabase free projects **pause after about 1 week of inactivity**; the
site will fail to load data until you unpause the project from the
Supabase dashboard. If the tracker gets regular users, consider the Pro
plan. Vercel's Hobby plan is for personal/non-commercial use — check
their terms if this becomes a commercial product.

## Features

- Google sign-in; each user sees only their own data (RLS-enforced)
- KPI board: month total, today's total, daily average over recorded
  days, recorded days; month navigation
- Quick entry in Bengali/Banglish/English with live detected-category
  preview (e.g. `খাবার ১৮০, বাস ভাড়া ২০`, `transportation 20`,
  `300+80+100`, `আজ খরচ নেই`)
- Manual add form with category chips (খাবার, যাতায়াত, বাসা ভাড়া, বিল,
  শিক্ষা, স্বাস্থ্য, কেনাকাটা, ধার পরিশোধ, অন্যান্য) plus each user's own
  custom categories; manual choice is authoritative
- Calendar view (দিন অনুযায়ী খাতা): day-by-day heatmap of the month,
  tap a day to filter the list and set the entry date
- Category breakdown with progress bars; date-grouped expense list
  with edit/delete
- CSV export (current month and full), delete-all-my-data, and
  delete-account (when the server-only service-role key is set)
- Light/dark theme (system default, remembered), Bengali UI in Hind
  Siliguri with Bengali numerals, responsive and keyboard accessible

## Project layout

```
app/            Next.js App Router: page (landing vs dashboard),
                auth/callback, api/delete-account, layout, global CSS
components/     Tracker UI, Landing, LoginButton, ThemeToggle
lib/            types + repository interface, Supabase repository,
                local preview repository, quick-entry parser, formatting
lib/supabase/   browser/server clients, session proxy, env helpers
proxy.ts        Next.js proxy refreshing the Supabase session
supabase/       schema.sql — paste into the Supabase SQL editor
scripts/        parser tests (npm run test:parser)
```

Amounts are stored in paisa (integer) to avoid float rounding.
