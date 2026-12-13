# PocketMate (React)

Student expense tracker, budget planner and bill splitter. This is the **React + Vite** version of the
original HTML/CSS/JavaScript site: same look (the original stylesheets are reused unchanged), same features,
rebuilt as components, hooks and routes. Written in **JavaScript + JSX** and linted with **ESLint**.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run lint       # ESLint (flat config + jsx-a11y) - must report 0 problems
npm test           # Vitest unit tests for the data core (44 tests)
npm run check      # lint + test + build in one go
npm run build      # production build in dist/
npm run preview    # serve the production build
```

Sign-in uses **Supabase** (see `SUPABASE_SETUP.md`: run `supabase/schema.sql`, then follow the live check). New accounts start empty; the first dashboard visit offers a short setup dialog.

Browser end-to-end test (uses a built-in fake Supabase, no network needed): `npm run build && npm run preview`, then in another terminal `npx playwright install chromium` (once) and `npm run e2e`.

**Demo account:** put `DEMO_EMAIL` and `DEMO_PASSWORD` in `.env.demo.local` (git-ignored), create that user in Supabase with Auto Confirm, then run `npm run demo:seed`. This **replaces** all of that account's data with sample data.

**Email:** sign-up confirmation is on and needs custom SMTP set in Supabase. Contact messages are stored in `contact_messages` and emailed through Web3Forms (`src/lib/notify.js`).

## Tech stack

React 19 · React Router 6 (`BrowserRouter`, `Routes`, `Route`, `NavLink`, `Navigate`) · Vite · ESLint 9
(`eslint-plugin-react`, `react-hooks`, `react-refresh`) · Phosphor Icons · CSS custom properties · `localStorage`
· Supabase (PostgreSQL, Auth, row-level security). No UI library, no chart library (charts are SVG + CSS).

## Project structure

```
index.html                  # single HTML host page with <div id="root">
vite.config.js  eslint.config.js  package.json
public/                     # assets/images/*, _redirects (SPA fallback for Netlify)
e2e/smoke.cjs               # Playwright browser test (see Quick start), e2e/fakeSupabase.cjs = stand-in backend
supabase/schema.sql         # tables, constraints, row-level security (run once in the SQL Editor)
.github/workflows/ci.yml    # lint + test + build on every push
src/
  main.jsx                  # entry: waits for PM.ready (a Promise), then renders <App/>
  App.jsx                   # route table
  lib/pmCore.js             # business logic (accounts, sessions, validation, analytics, splits) - no React in it
  lib/quickAdd.js           # natural-language quick add + category suggestion (pure functions)
  lib/csv.js                # CSV parser used by import
  lib/cloudMap.js           # record <-> database rows, change detection
  lib/sync.js               # local-first sync with Supabase (queue, retry, offline)
  lib/auth.js, supabase.js  # Supabase Auth helpers and client
  lib/__tests__/            # Vitest unit tests
  context/                  # ThemeContext, AuthContext (current user), UIContext (dialogs + toasts), themeStore
  hooks/                    # useData (re-render on data change), usePage (title + body class), useHashScroll
  components/               # PublicLayout/Header/Footer/BottomNav, AppLayout (sidebar), RequireAuth,
                            # ThemeSwitch, ContactForm, ContactDock (portal), QuickAdd, ErrorBoundary, CatDot, Empty
  pages/                    # Splash, Home, About, Contact, SignIn, SignUp, Dashboard, ExpenseManager,
                            # Reports, Settings
  pages/expenses/           # TransactionForm, BudgetPanel, CategoriesPanel, TransactionHistory, SplitForm,
                            # SavingsPanel (goals + pools), BillsPanel, RecurringPanel, FriendBalances, SplitTracker
  styles/                   # styles.css (original), polish.css (outlines, shadows, motion)
```

## Routes

| Path | Page | Access |
|---|---|---|
| `/` | Splash (routes to `/dashboard` or `/home`) | public |
| `/home` `/about` `/contact` | marketing pages (shared header/footer) | public |
| `/signin` `/signup` | authentication | public |
| `/dashboard` `/expenses` `/reports` `/settings` | the app (shared sidebar) | **signed-in only** (`RequireAuth`) |

Unknown URLs show a 404 page. Signed-out visits to a private page go to `/signin?next=<page>` and return there after sign-in
(only the four private paths are accepted as `next`, which prevents open redirects).

## How the pieces fit (useful for the viva)

* **Components and props** - every screen is a function component; `SavingsPanel kind="goals|pools"` is one component used twice.
* **State (`useState`)** - forms are *controlled components* (value + `onChange`), e.g. `SignIn`, `TransactionForm`, `SplitForm`.
* **Effects (`useEffect`)** - autopay catch-up on page load, first-paint animation flag, cross-tab theme sync, Escape-to-close.
* **Context** - `ThemeContext` (dark/light, text size) and `AuthContext` (current user) avoid passing props through every level.
* **External store** - `useData` uses `useSyncExternalStore`: the core fires a `pm:data` event after every change and React re-renders.
* **Routing** - `react-router-dom`; layout routes with `<Outlet/>`; `<Navigate>` for redirects; `NavLink` for active menu items.
* **Portal** - `ContactDock` renders into `document.body` with `createPortal`.
* **Keys and lists** - every `.map()` renders with a stable `key` (ids or names).
* **Promises / async** - `PM.ready` (the app mounts after it resolves) and the Supabase calls in `lib/auth.js`.
* **Immutability** - UI components never mutate data; they call validated functions in `pmCore.js` (`PM.addTx`, `PM.setPaid`, ...).

## What changed from the vanilla version

| Vanilla JS | React |
|---|---|
| 10 HTML files | one `index.html` + routes |
| `innerHTML` template strings | JSX (React escapes text, so XSS-safe by default) |
| `PM.ready.then(...)` on every page | `PM.ready` once in `main.jsx` |
| `PM.guard()` redirect | `<RequireAuth>` route wrapper |
| `PM.initTheme/wireNav` | `ThemeContext`, `PublicHeader` using `useAuth()` |
| `document.getElementById` handlers | state + event props |
| `PM.onData(draw)` | `useData()` hook |

The business logic and every calculation are the same as the tested vanilla core; only the UI layer was rewritten.

## Deploying (Netlify)

Build command `npm run build`, publish directory `dist`. `public/_redirects` (`/* /index.html 200`) makes deep links such as `/dashboard` work.

## What's new in 3.4

Expense Manager tabs, edit pop-up, chart tooltips, installable app (PWA), demo account script, optional WhatsApp numbers for friends, email and chat links, 5-second loader.

## What's new in 3.1 (visual polish)

The core look (purple brand, dark sidebar, cards) is unchanged; this release adds colour and fixes small breaks.

* **More pastel colour:** goals (lavender), pools (sky), bills (peach), friends (rose) and recurring items (butter) get tinted rows with matching icon tiles. "Safe to spend" and "Insights" cards have soft gradients, and insight tips are colour-coded (green, amber, rose). Dark mode has matching translucent versions.
* **Apple-style icons:** add buttons and row actions use filled-circle icons in the style of SF Symbols (`components/Sf.jsx`, inline SVG, nothing extra to download). Bills show proper icons chosen from their name (music, TV, lightning, Wi-Fi, ...) instead of text glyphs.
* **Phone layout:** a bottom tab bar replaces the narrow side rail; transactions become cards with the amount always visible; the Reports page no longer scrolls sideways; the Reports period picker no longer wraps awkwardly; a "sort by" menu replaces the hidden column headers.
* **Small fixes:** "1 month" / "20 months" wording, the single pool now fills its row, the sync status appears as a small pill above the tab bar on phones, and long button labels no longer wrap.

## What's new in 3.0 (database and accounts)

* **Supabase PostgreSQL database** with nine tables, CHECK constraints and **row-level security**: each user can only read and write their own rows.
* **Supabase Auth** replaces the client-side login: real password hashing, sessions, "keep me signed in", password change with verification, **forgot-password email**, account deletion that removes every row.
* **Local-first sync**: localStorage stays as the instant, offline copy; changes are sent to the database in the background and retried after failures or reloads. A sidebar status shows "All changes saved / Offline / Retry".
* **Multi-device**: sign in anywhere and the same data appears.
* The contact form now stores messages in the `contact_messages` table.
* No demo account and no sample data: every account is configured by its owner. Public pages are open to everyone; the app itself needs an account.

## Earlier in 2.1

* **Dialogs and toasts** (`UIContext`) replace every `prompt()`, `confirm()` and `alert()`. Deleting a transaction offers **Undo**.
* **Quick add**: press `N` (or the + button) on any signed-in page and type `coffee 120 upi yesterday`.
* **Dashboard**: "Safe to spend today", rule-based insights (forecast, category jumps, no-spend streak), clickable categories, first-run setup dialog.
* **Budgets**: per-category limits with 80% / 100% warnings; **recurring transactions** (weekly or monthly).
* **Transactions table**: sortable columns, date range, pagination, category auto-suggestion from the description.
* **Reports**: browse previous weeks, months and years; charts have text alternatives.
* **Data safety**: full JSON backup and restore, CSV import (duplicates skipped), integrity fixes (bill payments, split expenses), edit goals and bills, withdraw from goals, remove friends.
* **Splits**: WhatsApp reminder button for friends who owe you.
* **Quality**: lazy-loaded routes, error boundary, 404 page, WebP images (3.3 MB down to about 80 KB), jsx-a11y lint rules, 25 unit tests, Playwright smoke test, GitHub Actions CI, meta tags and Netlify security headers.

## Known limits

Last write wins per account if the same account is edited on two devices at the same moment. Currency changes the symbol only (no exchange-rate conversion). The About page social icons are plain icons until real URLs are passed to `<Social href>`.
