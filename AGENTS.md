# Handover

React + Vite + Supabase. Check with `npm run check`; browser test with `npm run e2e`. Live setup: SUPABASE_SETUP.md.

## Done in this pass
* `npm run demo:seed`: creates/resets a private demo account and checks tables + RLS. Login lands in `.env.demo.local` (git-ignored; never share or commit it).
* Expense Manager split into tabs (`?`/`#hash` picks the tab), floating "Split a bill" button.
* Editing a transaction opens a pop-up.
* PWA: manifest, icons, service worker.
* Long button labels: README says already fixed; not rechecked visually.

## To do
1. Owner: run SUPABASE_SETUP.md step 1, then `npm run demo:seed`, then the step 4 checklist. Never run against live yet.
2. Deploy to Netlify (SUPABASE_SETUP.md step 5), then add a custom domain/subdomain there and in Supabase redirect URLs.
3. Check chart tooltips in a browser (Reports and Dashboard).
4. Add e2e coverage for tabs and the edit pop-up.

Last check: lint, unit tests, build pass. e2e, live Supabase and visual check NOT run.
