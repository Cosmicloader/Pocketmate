/* global console */
// Creates or resets the private demo account, and doubles as the live Supabase check.  npm run demo:seed
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { TABLES, toRows } from '../src/lib/cloudMap.js'
import { demoRecord } from './demoData.mjs'

const read = (f) => Object.fromEntries(readFileSync(f, 'utf8').split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
const SECRET = '.env.demo.local' // git-ignored (*.local) and never bundled into the site
if (!existsSync(SECRET)) writeFileSync(SECRET, `DEMO_EMAIL=abhinavkhare971@gmail.com\nDEMO_PASSWORD=${randomBytes(12).toString('base64url')}\n`)
const env = read('.env'), cred = read(SECRET)
const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } })
const must = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data }
const login = { email: cred.DEMO_EMAIL, password: cred.DEMO_PASSWORD }

let { data } = await sb.auth.signInWithPassword(login)
if (!data.session) data = must(await sb.auth.signUp({ ...login, options: { data: { name: 'Demo Student', account_type: 'Student account' } } }), 'sign up')
if (!data.session) throw new Error('No session. Turn "Confirm email" OFF in Supabase, delete the demo user, and run again.')
const rows = toRows(demoRecord(), { id: data.user.id, name: 'Demo Student', accountType: 'Student account' })
for (const [key, t] of Object.entries(TABLES)) {
  if (key !== 'profile') must(await sb.from(t.name).delete().eq('user_id', data.user.id), `clear ${t.name}`)
  if (rows[key].length) must(await sb.from(t.name).upsert(rows[key], { onConflict: t.conflict }), `write ${t.name}`)
  const back = must(await sb.from(t.name).select('*'), `read ${t.name}`)
  if (back.length !== rows[key].length) throw new Error(`${t.name}: expected ${rows[key].length} rows, saw ${back.length} (check RLS)`)
  console.log(`ok  ${t.name} (${back.length})`)
}
await sb.auth.signOut()
const anon = await sb.from('transactions').select('id')
if (anon.data?.length) throw new Error('SECURITY: signed-out visitors can read transactions. Re-run supabase/schema.sql.')
console.log(`ok  signed-out visitors see no transactions\nDemo login is in ${SECRET}`)
