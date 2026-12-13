/* End-to-end smoke test (Playwright) against the built app, with a fake Supabase standing in for the network.
 *   npm run build && npm run preview        (terminal 1, serves http://localhost:4173)
 *   npx playwright install chromium         (once)
 *   npm run e2e                             (terminal 2)
 * PM_CHROME=/path/to/chrome uses an existing browser. PM_BASE tests another URL. */
const { chromium } = require('playwright')
const { createFake } = require('./fakeSupabase.cjs')
const B = process.env.PM_BASE || 'http://localhost:4173'
let fail = 0
const t = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fail++ }
const txt = (pg, s) => pg.locator(s).first().innerText()
const until = async (fn, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)) } return false }

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PM_CHROME || undefined })
  const fake = createFake()
  const S = fake.state
  const newDevice = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await fake.install(ctx)
    const pg = await ctx.newPage()
    pg.errs = []; pg.native = 0
    pg.on('pageerror', (e) => pg.errs.push(String(e)))
    pg.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text()) && pg.errs.push(m.text()))
    pg.on('dialog', (d) => { pg.native++; d.dismiss() })
    return pg
  }
  const pg = await newDevice()
  const email = 'neha@x.com', pw1 = 'password1', pw2 = 'newpass-222'

  // ---- public pages and guards ----
  await pg.goto(B + '/nope')
  t('unknown URL shows the 404 page', (await txt(pg, 'body')).includes('Page not found'))
  await pg.goto(B + '/dashboard'); await pg.waitForURL('**/signin?next=*').catch(() => {})
  t('signed-out /dashboard redirects to sign in', pg.url().includes('/signin?next=%2Fdashboard'))
  await pg.goto(B + '/home'); t('home page is browsable without an account', (await txt(pg, 'body')).length > 100)

  // ---- contact form works for anonymous visitors ----
  await pg.goto(B + '/contact')
  await pg.fill('#contactName', 'Visitor'); await pg.fill('#contactEmail', 'v@x.com'); await pg.selectOption('#contactTopic', 'Feedback'); await pg.fill('#contactMessage', 'Nice app!')
  await pg.click('#contactForm button[type=submit]')
  t('contact message reaches the database', await until(() => S.tables.contact_messages?.some((m) => m.message === 'Nice app!' && m.user_id === null)))

  // ---- sign up (email confirmation off: signed in immediately) ----
  await pg.goto(B + '/signup')
  await pg.fill('#signup-name', 'Neha Sharma'); await pg.fill('#signup-email', email); await pg.fill('#signup-password', pw1); await pg.fill('#signup-confirm-password', pw1)
  await pg.check('#signup-terms'); await pg.click('#signup-form .submit-button')
  await pg.waitForURL('**/dashboard')
  await pg.waitForSelector('.pm-dialog')
  t('sign-up lands on the dashboard with the onboarding dialog', (await txt(pg, '.pm-dialog h3')).startsWith('Welcome'))
  await pg.locator('.pm-dialog input[type=number]').first().fill('5000')
  await pg.click('.pm-dialog button[type=submit]')
  const uid = S.users[0].id
  t('profile + budget saved to the database', await until(() => S.tables.profiles?.find((p) => p.id === uid)?.budget === 5000 && S.tables.profiles[0].onboarded === true))
  t('default categories uploaded', await until(() => (S.tables.categories || []).filter((c) => c.user_id === uid).length >= 7))

  // ---- quick add -> database ----
  await pg.keyboard.press('n'); await pg.fill('.pm-quick-input', 'coffee 120 upi yesterday'); await pg.waitForTimeout(150)
  await pg.click('.pm-dialog button[type=submit]')
  t('new transaction reaches the database', await until(() => S.tables.transactions?.some((x) => x.user_id === uid && x.amount === 120 && x.description === 'Coffee' && x.account === 'UPI')))
  t('sync badge shows everything saved', await until(async () => (await txt(pg, '.sync-badge')).includes('All changes saved')))

  // ---- reload keeps the session; data comes from the local copy instantly ----
  await pg.reload(); await pg.waitForSelector('.summary-card.expense')
  t('reload keeps the user signed in with their data', (await txt(pg, '.summary-card.expense')).includes('120'))

  // ---- delete + undo are synced ----
  await pg.goto(B + '/expenses'); await pg.waitForSelector('#transactionRows tr')
  await pg.click('button[aria-label^="Delete Coffee"]'); await pg.click('.pm-dialog button[type=submit]')
  t('deleting removes the database row', await until(() => !S.tables.transactions?.some((x) => x.description === 'Coffee')))
  await pg.click('.pm-toast button:has-text("Undo")')
  t('undo puts the row back in the database', await until(() => S.tables.transactions?.some((x) => x.description === 'Coffee')))

  // ---- offline: changes are kept and sent later ----
  S.offline = true
  await pg.fill('#transactionAmount', '60'); await pg.fill('#transactionDescription', 'Offline snack'); await pg.click('#transactionForm button[type=submit]')
  t('while offline the sync badge asks for a retry', await until(async () => /Could not save|Offline/.test(await txt(pg, '.sync-badge')), 8000))
  t('offline edit is not on the server yet', !S.tables.transactions.some((x) => x.description === 'Offline snack'))
  S.offline = false
  await pg.click('.sync-badge:not([disabled])')
  t('after reconnecting the change is saved', await until(() => S.tables.transactions.some((x) => x.description === 'Offline snack'), 8000))

  // ---- sign out removes the local copy ----
  await pg.goto(B + '/settings'); await pg.waitForSelector('#logoutButton')
  await pg.click('#logoutButton'); await pg.click('.pm-dialog button[type=submit]')
  await pg.waitForURL('**/home')
  t('sign-out clears the account from this browser', await pg.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('pm:v1:data:'))))

  // ---- a second device sees the same account ----
  const phone = await newDevice()
  await phone.goto(B + '/signin')
  await phone.fill('#signin-email', email); await phone.fill('#signin-password', 'wrong-password'); await phone.click('#signin-form .submit-button')
  t('wrong password is rejected with a clear message', await until(async () => (await txt(phone, '#signin-form .status-message')).includes('Incorrect email or password')))
  await phone.fill('#signin-password', pw1); await phone.click('#signin-form .submit-button')
  await phone.waitForURL('**/dashboard'); await phone.waitForSelector('.summary-card.expense')
  t('second device loads the account from the database', (await txt(phone, '.summary-card.expense')).includes('180'))
  await phone.goto(B + '/expenses'); await phone.waitForSelector('#transactionRows tr')
  t('second device shows both transactions', (await txt(phone, '#transactionRows')).includes('Coffee') && (await txt(phone, '#transactionRows')).includes('Offline snack'))

  // ---- password change + reset email ----
  await phone.goto(B + '/settings'); await phone.waitForSelector('#pwForm')
  await phone.fill('#pwCur', 'not-my-password'); await phone.fill('#pwNew', pw2); await phone.click('#pwForm button[type=submit]')
  t('wrong current password is refused', await until(async () => (await txt(phone, '#pwStatus')).includes('incorrect')))
  await phone.fill('#pwCur', pw1); await phone.click('#pwForm button[type=submit]')
  t('password can be changed', await until(async () => (await txt(phone, '#pwStatus')).includes('Password changed')))
  t('server stored the new password', S.users[0].password === pw2)
  await phone.fill('#profileName', 'Neha S.'); await phone.click('#profileForm button[type=submit]')
  t('profile name is saved to the database', await until(() => S.tables.profiles[0].name === 'Neha S.'))
  await phone.click('#logoutButton'); await phone.click('.pm-dialog button[type=submit]'); await phone.waitForURL('**/home')
  await phone.goto(B + '/signin'); await phone.fill('#signin-email', email)
  await phone.click('text=Forgot password?')
  t('forgot password asks Supabase to email a reset link', await until(() => S.resets.some((r) => r.email === email && r.redirect.endsWith('/reset-password'))))

  // ---- delete the account ----
  await phone.fill('#signin-password', pw2); await phone.click('#signin-form .submit-button'); await phone.waitForURL('**/dashboard')
  await phone.goto(B + '/settings'); await phone.waitForSelector('#deleteAccount')
  await phone.click('#deleteAccount'); await phone.click('.pm-dialog button[type=submit]')
  await phone.waitForURL('**/home')
  t('deleting the account removes the user and all rows', S.users.length === 0 && !['profiles', 'transactions', 'categories'].some((tb) => (S.tables[tb] || []).length))

  t('no native alert/confirm/prompt dialogs were used', pg.native + phone.native === 0)
  const errs = [...pg.errs, ...phone.errs]
  t('no console or page errors', errs.length === 0)
  if (errs.length) console.log(errs.slice(0, 6))
  await browser.close()
  console.log(fail ? `${fail} FAILED` : 'All checks passed')
  process.exit(fail ? 1 : 0)
})()
