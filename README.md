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
| **Admin** | `/admin` | Full control: create orders, assign lines per stage, choose hourly vs shift input, manage shift timings, create Admin / MD / Line In-charge users, reset passwords, deactivate or delete accounts, assign in-charges to lines |
| **MD** | `/md` | The management dashboard — order selector, stage tabs, KPIs, planned-vs-actual charts, line-wise performance, forecast, profit/loss |
| **Line In-charge** | `/line` | Open an assigned line and record actual output at each scheduled entry time. Entries are final once submitted |

Everyone lands on their own home after signing in; the proxy (`src/proxy.ts`)
redirects signed-out visitors to `/login`, and `requireRole()` guards each
section server-side. Row Level Security enforces the same rules in the database.

---

## 2. Setup

### 2.1 Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
   If your project predates a change, also run the migrations in
   [`supabase/migrations/`](supabase/migrations/) in order —
   `001_usernames.sql`, `002_admin_targets.sql`, then
   `003_order_colour_and_line_category.sql`.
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
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
AUTH_EMAIL_DOMAIN=productiontracker.local
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. It is used solely by the admin
Server Actions that create users and reset passwords, and it never reaches the
browser. Keep it out of version control — `.gitignore` already excludes `.env*`.

`NEXT_PUBLIC_FACTORY_TIMEZONE` matters: Vercel runs in UTC, so every "which hour
are we in" decision is resolved against this IANA zone rather than the host
clock.

### 2.3 First admin

There is no manual bootstrap step. The credentials in `.env` provision the
first administrator the first time they are used to sign in:

```
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

Go to `/login`, enter those, and an admin account is created and you are signed
straight in. It only fires when that username does not already exist **and**
the submitted password matches the configured one, so a stray login attempt
cannot create it.

> **These defaults are deliberately weak so first run works out of the box.**
> They are a setup convenience, not a production credential. Change
> `ADMIN_PASSWORD` in `.env` and in Vercel, and change the password on the
> admin account itself under **Users**, before anyone outside your network can
> reach the app. The admin dashboard shows a red banner until you do.

Everyone else is created from **`/admin/users`** — MD, Line In-charge and
further Admin accounts, each with their own username and password.

**If you are ever locked out:** delete every admin account in
**Supabase → Authentication → Users**, and the `ADMIN_USERNAME` /
`ADMIN_PASSWORD` pair will provision a fresh one on the next sign-in.

### 2.4 Run it

```bash
npm install
```

```bash
npm run dev
```

### 2.5 How sign-in works

Everyone signs in with a **username and password** — no email addresses.

Supabase Auth requires an email internally, so each account gets a synthetic,
non-deliverable one: `<username>@<AUTH_EMAIL_DOMAIN>`. Nothing is ever sent to
it; accounts are created pre-confirmed by an admin. At sign-in the app resolves
the username to that address through a `security definer` function
(`auth_email_for_username`) which returns nothing but the address itself.

Access control is enforced in two independent places:

- **Routing** — `src/proxy.ts` bounces signed-out visitors to `/login`, and
  `requireRole()` in each section's layout redirects anyone with the wrong role
  to their own home. Roles are read from the database on every request, so a
  change takes effect immediately without re-login.
- **Data** — Postgres Row Level Security. An MD cannot write orders or plans,
  a Line In-charge can only write plans and output for lines they are assigned
  to, and only admins can manage users, lines and shift timings. Even a crafted
  API call with a valid token cannot cross those lines.

Usernames are fixed after creation — delete and recreate to change one. Admins
can reset any password and deactivate any account; a deactivated user is signed
out and refused at the next attempt.

---

## 3. How the tracking works

**Assignment.** An order is assigned to a line *for a stage*
(`order_assignments`). That row carries the input method — `hourly` or `shift` —
and the **targets the admin sets**.

**The schedule.** The floor runs 08:30 to 20:00, but that is not 11 working
hours. There are **10 scheduled production hours**, and output is recorded at
the end of each one:

| | | | | | | | | | |
|---|---|---|---|---|---|---|---|---|---|
| 9:30 | 10:30 | 11:45 | 12:45 | 2:30 | 3:30 | 4:45 | 5:45 | 7:00 | 7:45 |

The gaps between some of those times are breaks — 15 min mid-morning, 45 min at
lunch, 15 min mid-afternoon, 1h15 in total. Every slot counts as exactly one
production hour regardless of how much clock time it spans, so *pieces per
hour* is a real number rather than a clock average. The whole schedule lives in
[`src/lib/schedule.ts`](src/lib/schedule.ts); change that list and entry times,
targets and every MD calculation follow.

Shift-based assignments use their configured shift template instead, with each
shift's clock span as its work span.

**Targets are set by the Admin and nowhere else.** On the order's stage tab,
each line gets an **Order target**: a *one day target* and a *one hour target*.
They are two views of one number — fill in either and the other is worked out
across the 10 production hours. This is the single source of truth: it is what
the in-charge sees on their entry screen, and what every MD figure is measured
against.

**The last entry of the day is made the next morning.** The in-charge is off
the floor by 7:45 PM, so that slot's window opens on the following working day.
The line screen shows it as a *Carried forward* card above today's entry. The
effect at the boundaries is exactly what the floor described: the first day
takes nine entries, every day after that takes ten (yesterday's last one, then
nine of today's), and the final day's last entry is made the morning after.
The output still counts against the day it was produced, so no figure moves.

**Entry.** The in-charge opens their line and records pieces for the slot that
is currently due. A slot cannot be filled before its scheduled time, and
**an entry is final once submitted** — there is no edit. Only an admin can
correct a mistake, and Row Level Security enforces that: line in-charges hold
insert permission on `production_entries` but not update or delete.

**Performance.** For any moment in the day the app computes what *should* have
been produced by now (prorated inside a running slot) and compares it to actual:

| Figure | Meaning |
|--------|---------|
| Planned by now | Target of completed slots + the elapsed fraction of the current one |
| Gap | `actual − planned-by-now`. Positive = gaining |
| Pace | `actual ÷ planned-by-now` |
| Achievement | `actual ÷ full-day target` |
| Forecast | `actual + (current rate × remaining production minutes)` |

**Profit / Loss** follows the pace: **Profit** at ≥102%, **Break-even** at
95–102%, **Loss** below 95%. Set a *rate per piece* on the order (and optionally
an hourly running cost on the line) and the same cards also show the figure in
currency.

---

## 4. Deploying to Vercel

1. Push the repository to GitHub.
2. **Vercel → Add New → Project**, import it. The framework preset is detected
   automatically; no build settings need changing.
3. Add the environment variables from §2.2 under
   **Settings → Environment Variables** (Production *and* Preview).
4. Deploy.

Supabase needs no deployment of its own, and there is no separate API server.

---

## 5. Branding

- **Logo:** save the original artwork as `public/logo.png`, then set `LOGO_SRC`
  in [`src/lib/brand.ts`](src/lib/brand.ts) to `"/logo.png"`. Sidebar, login
  screen, loader and favicon all read that one constant.
  `public/logo.svg` is a vector reconstruction of the UK Textiles mark, used so
  the app is never missing a logo — replace it whenever you have the original.
- **Company name / app name:** the other constants in the same file
  (`COMPANY_NAME`, `APP_NAME`). The sidebar and login show company over app.
- **Colours and type:** all tokens live in the `@theme` block of
  [`src/app/globals.css`](src/app/globals.css) — the four brand hues plus the
  derived 50–900 ramps. Components only ever reference tokens, so changing a
  hex there re-skins the whole app.

### The loader

Every data-fetching state uses one component,
[`src/components/ui/loader.tsx`](src/components/ui/loader.tsx): a bar that
sweeps brand-blue → logo-blue → sage → mint, throwing sparks off its leading
edge, with **UK Textiles** below lit by the same gradient on the same 1.9s
cycle. It is pure CSS, so it costs no JavaScript and works inside Server
Components.

| Export | Use it for |
|---|---|
| `<Loader />` | Inline, next to a control. `size="sm"`, `showWord={false}` for tight spots |
| `<LoaderRegion />` | Centred in a card body or a table that is still loading |
| `<LoaderScreen />` | Whole-page shells — what every `loading.tsx` renders |
| `<LoaderVeil />` | Over content being replaced in place; the parent needs `position: relative` |

Route-level `loading.tsx` files cover every section, so any navigation that
waits on the database shows it automatically. Under
`prefers-reduced-motion: reduce` the bar holds at full width and the sparks are
removed rather than animating.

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
