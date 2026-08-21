# ProductionTracker

Garment production monitoring for the factory floor and the management office.
Line in-charges plan the day and record actual output hour by hour (or shift by
shift); the MD sees targets, actuals, achievement, forecast and profit/loss
across **Production, Checking, Ironing and Packing** for any order.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase
(PostgreSQL + Auth + Storage) · Recharts · Lucide. Deploys to Vercel as a single
app — there is no separate backend.

---

## 1. Roles

| Role | Signs in at | Can do |
|------|-------------|--------|
| **Admin** | `/admin` | Create orders, assign lines per stage, choose hourly vs shift input, manage shift timings, create MD and Line In-charge users, assign in-charges to lines |
| **MD** | `/md` | The management dashboard — order selector, stage tabs, KPIs, planned-vs-actual charts, line-wise performance, forecast, profit/loss |
| **Line In-charge** | `/line` | Plan their line's day (day target + per hour / per shift), then record actual output as each slot closes |

Everyone lands on their own home after signing in; the proxy (`src/proxy.ts`)
redirects signed-out visitors to `/login`, and `requireRole()` guards each
section server-side. Row Level Security enforces the same rules in the database.

---

## 2. Setup

### 2.1 Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
   It creates every table, the `updated_at` triggers, the auth-user → profile
   trigger, all RLS policies, and the `order-images` storage bucket.
   The script is idempotent — safe to re-run.
3. Optionally run [`supabase/seed.sql`](supabase/seed.sql) for six starter
   production lines and a 5-shift (08:30–20:00) timing set.

### 2.2 Environment

Copy `.env.example` to `.env.local` and fill in the values from
**Project Settings → Data API** and **→ API Keys**:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
NEXT_PUBLIC_FACTORY_TIMEZONE=Asia/Kolkata
NEXT_PUBLIC_CURRENCY=INR
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. It is used solely by the admin
Server Actions that create users and reset passwords, and it never reaches the
browser. Keep it out of version control — `.gitignore` already excludes `.env*`.

`NEXT_PUBLIC_FACTORY_TIMEZONE` matters: Vercel runs in UTC, so every "which hour
are we in" decision is resolved against this IANA zone rather than the host
clock.

### 2.3 First admin

Supabase has no users yet, and only an admin can create users, so bootstrap one:

1. **Authentication → Users → Add user → Create new user**, tick
   *Auto Confirm User*.
2. Run this in the SQL Editor with that email:

```sql
update public.profiles
set role = 'admin', full_name = 'System Admin'
where email = 'you@example.com';
```

Sign in at `/login`. From **Users** you can now create the MD and the line
in-charges directly in the app.

### 2.4 Run it

```bash
npm install
```

```bash
npm run dev
```

---

## 3. How the tracking works

**Assignment.** An order is assigned to a line *for a stage*
(`order_assignments`). That row carries the input method — `hourly` or `shift` —
plus either the working window (e.g. 08:30–20:00) or a shift timing set.

**Slots.** From the assignment the app derives the day's time buckets:
60-minute buckets across the working window for hourly, or the configured shift
rows for shift-based. The slot key is its start time, so entries stay attached
even if labels change.

**Planning.** The in-charge sets a day target and a per-hour / per-shift figure.
"Split" spreads the day target evenly; "Apply" puts the same number on every
slot; any individual slot can then be overridden. The result is written to
`daily_plans` + `plan_slots`, so the plan is frozen even if shift timings are
edited later.

**Entry.** The in-charge records pieces for the current slot. On save the next
slot opens automatically. Past slots stay editable so mistakes can be corrected;
future slots show their opening time.

**Performance.** For any moment in the day the app computes what *should* have
been produced by now (prorated inside a live slot) and compares it to actual:

| Figure | Meaning |
|--------|---------|
| Planned by now | Target of completed slots + the elapsed fraction of the current one |
| Gap | `actual − planned-by-now`. Positive = gaining |
| Pace | `actual ÷ planned-by-now` |
| Achievement | `actual ÷ full-day target` |
| Forecast | `actual + (current rate × remaining minutes)` |

**Profit / Loss** follows the pace: **Profit** at ≥102%, **Break-even** at
95–102%, **Loss** below 95%. Set a *rate per piece* on the order (and optionally
an hourly running cost on the line) and the same cards also show the figure in
currency.

---

## 4. Deploying to Vercel

1. Push the repository to GitHub.
2. **Vercel → Add New → Project**, import it. The framework preset is detected
   automatically; no build settings need changing.
3. Add the five environment variables from §2.2 under
   **Settings → Environment Variables** (Production *and* Preview).
4. Deploy.

Supabase needs no deployment of its own, and there is no separate API server.

---

## 5. Branding

- **Logo:** save yours as `public/logo.png`, then set `LOGO_SRC` in
  [`src/lib/brand.ts`](src/lib/brand.ts) to `"/logo.png"`. Sidebar, login screen
  and favicon all read that one constant. Until then a placeholder mark
  (`public/logo.svg`) is used.
- **Company name / tagline:** the other two constants in the same file.
- **Colours and type:** all tokens live in the `@theme` block of
  [`src/app/globals.css`](src/app/globals.css) — the four brand hues plus the
  derived 50–900 ramps. Components only ever reference tokens, so changing a
  hex there re-skins the whole app.

The design decisions behind the UI are recorded in
[`design-system/productiontracker/MASTER.md`](design-system/productiontracker/MASTER.md).

---

## 6. Project layout

```
src/
  app/
    login/                 sign-in (server action + role-aware redirect)
    admin/                 orders, lines, shift timings, users, overview
    md/                    dashboard (order picker, stage tabs), order portfolio
    line/                  my lines, per-assignment planning + entry
    auth/signout/          POST route
  components/
    charts/                Recharts wrappers + custom gauge and bullet charts
    ui/                    buttons, fields, cards, tables, alerts, action forms
    app-shell.tsx          sidebar + mobile drawer
  lib/
    metrics.ts             slot building, performance maths, forecasting
    queries.ts             all Supabase reads, board assembly
    time.ts                factory-timezone clock and time helpers
    supabase/              browser / server / service-role clients
  proxy.ts                 auth cookie refresh + route protection
supabase/
  schema.sql               tables, triggers, RLS, storage bucket
  seed.sql                 starter lines and shift timings
```

---

## 7. Accessibility and responsiveness

- Layouts verified at 375 / 768 / 1024 / 1440px. Wide tables scroll inside their
  own container; the page never scrolls sideways.
- Interactive controls are ≥44px tall; focus rings are always visible.
- Status is conveyed by icon **and** wording, never colour alone.
- Every chart has a "View data table" disclosure with the same numbers.
- `prefers-reduced-motion` disables transitions and animations.
- Pinch-zoom is left enabled.
