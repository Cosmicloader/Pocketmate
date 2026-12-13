# Supabase setup and final check

Project URL and publishable key are already in `.env`. The one-time steps below prepare the database.

## 1. Create the tables (2 minutes)
1. Supabase dashboard, then **SQL Editor**, then **New query**.
2. Paste the whole of `supabase/schema.sql` and press **Run**. It is safe to run again.
3. Check **Table Editor**: `profiles`, `categories`, `transactions`, `savings`, `bills`, `recurring`, `people`, `splits`, `contact_messages` must exist, each showing "RLS enabled".

## 2. Authentication settings
* **Authentication, Sign In / Providers, Email**: keep **Confirm email** OFF (your decision for now).
* **Authentication, URL Configuration**:
  * Site URL: your Netlify address (use `http://localhost:5173` while developing).
  * Redirect URLs: add `http://localhost:5173/**`, `http://localhost:4173/**` and `https://YOUR-SITE.netlify.app/**`.
  The password-reset email links back to `/reset-password` on these addresses.
* Supabase's built-in email sender allows only a few emails per hour. Fine for a demo; for real use add your own SMTP under **Authentication, Emails, SMTP**.

## 3. Run it
```
npm install
npm run dev
```

## 4. Final live check (about 10 minutes)
Do these in order. Tick each box; anything that fails, tell me the step number and what you saw.

1. [ ] Open the site, create an account. You land on the dashboard and see the welcome dialog.
2. [ ] Fill the welcome dialog (budget 5000). In Supabase **Table Editor**, `profiles` shows your row with budget 5000 and `onboarded` true; `categories` has about 7 rows with your user id.
3. [ ] Press `N`, type `coffee 120 upi yesterday`, add it. `transactions` shows the row within a couple of seconds. The sidebar says "All changes saved".
4. [ ] Add a goal, a bill and a split with a friend. Rows appear in `savings`, `bills`, `splits`, `people`.
5. [ ] Delete the coffee transaction, then tap Undo. The row disappears from `transactions` and returns.
6. [ ] Reload the page. You stay signed in and the data is there.
7. [ ] Log out. Open the site in a private window, sign in with the same account. All data appears (this proves the database works across devices).
8. [ ] Turn off Wi-Fi, add a transaction. The sidebar says Offline. Turn Wi-Fi on and tap the message. The row appears in the table.
9. [ ] Settings: change the password (wrong current password is refused, correct one works), log out, sign in with the new one.
10. [ ] Sign-in page: type your email, tap **Forgot password?**, open the email link in the same browser, set a new password.
11. [ ] Contact page (logged out): send a message. A row appears in `contact_messages`.
12. [ ] Row-level security: create a second account in another browser. Its dashboard must be empty and must never show the first account's data.
13. [ ] Settings, Delete account. Authentication, Users no longer lists it, and its rows are gone from every table.

## 5. Deploying to Netlify
* `.env` is committed with public values, so the build works without extra settings. To keep the values out of the repository instead, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under Netlify, Site configuration, Environment variables.
* Build command `npm run build`, publish directory `dist`. `public/_redirects` already handles page refreshes on deep links, and `public/_headers` adds security headers. Add the Netlify address to the Supabase redirect URLs (step 2).
* Never put the `service_role` / secret key, or the database password, in this project.

## How the data layer works (for the viva)
* **localStorage** holds an instant copy of the signed-in user's data, so the app responds immediately and keeps working offline.
* **Supabase (PostgreSQL)** is the source of truth. After each change the app compares its rows with what the server last confirmed and sends only the differences (`src/lib/sync.js`, `src/lib/cloudMap.js`). Failed sends are kept and retried, even after a reload.
* **Row Level Security** in `supabase/schema.sql` guarantees each user can only read and write rows whose `user_id` is theirs, even if someone calls the API directly.
* **Supabase Auth** handles passwords (hashed server-side), sessions, and password-reset emails.
* Conflict rule: last write wins per account.
