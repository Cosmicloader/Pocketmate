# PocketMate improvement log

## Done in 2.1
See "What's new in 2.1" in README.md. Verified with: `npm run lint` (0 problems, jsx-a11y enabled), `npm test` (25 passing), `npm run build`, and the Playwright smoke test (`npm run e2e`, 17 checks).

## Done in 3.0: database and authentication
Supabase Auth and PostgreSQL with row-level security, local-first sync with retry, multi-device sign-in, contact messages in the database. See SUPABASE_SETUP.md for the live check.

## Ideas that become easy now that there is a database
* Realtime updates across open devices (Supabase Realtime) instead of pulling when the tab regains focus.
* Per-row `updated_at` conflict resolution instead of last-write-wins.
* Email confirmation, custom SMTP, and Google sign-in.
* Scheduled server-side recurring transactions and bill reminders by email (Supabase Edge Functions + cron).
* Shared groups where friends with accounts see the same split.

## Still open from the original log
* Edit a transaction in a modal instead of scrolling to the form.
* Split the Expense Manager into tabs/routes (Transactions, Budgets, Splits, Goals & Bills).
* UPI deep link / QR for settling splits (needs payee UPI IDs from the profile).
* Account balances and transfers (Cash, UPI, Card, Bank are labels only).
* Installable PWA with offline support and bill notifications.
* Chart tooltips and a print / PDF report.
* Hindi / Punjabi interface and real currency conversion.
* Receipt photos with OCR.
