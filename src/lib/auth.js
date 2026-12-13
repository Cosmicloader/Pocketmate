import { notify } from './notify.js'
import { supabase, setRemember } from './supabase.js'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const MIN_PASSWORD = 8

/** Supabase user -> the small object the app uses everywhere. */
export const mapUser = (u) => ({
  id: u.id,
  email: u.email,
  name: u.user_metadata?.name || (u.email || '').split('@')[0],
  accountType: u.user_metadata?.account_type || 'Student account',
  createdAt: u.created_at,
})

/** Turns Supabase/network errors into messages a student can act on. */
export function friendly(err) {
  const m = String(err?.message || err || '')
  if (/invalid login credentials/i.test(m)) return new Error('Incorrect email or password.')
  if (/already (registered|been registered)|already exists/i.test(m)) return new Error('An account with this email already exists. Sign in instead.')
  if (/email not confirmed/i.test(m)) return new Error('Please confirm your email first. Check your inbox for the link.')
  if (/rate limit|too many requests|over_email_send_rate_limit/i.test(m) || err?.status === 429) return new Error('Too many attempts. Please wait a few minutes and try again.')
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(m)) return new Error('Could not reach the server. Check your internet connection and try again.')
  if (/same password/i.test(m)) return new Error('Choose a password different from your current one.')
  if (/weak|at least \d+ characters/i.test(m)) return new Error(`Password must be at least ${MIN_PASSWORD} characters.`)
  return err instanceof Error ? err : new Error(m || 'Something went wrong. Please try again.')
}
const ok = ({ error, data }) => {
  if (error) throw friendly(error)
  return data
}

export async function signUp({ name, email, password }) {
  email = String(email).trim().toLowerCase(); name = String(name).trim()
  if (!name) throw new Error('Enter your full name.')
  if (!EMAIL_RE.test(email)) throw new Error('Enter a valid email address.')
  if (password.length < MIN_PASSWORD) throw new Error(`Password must be at least ${MIN_PASSWORD} characters.`)
  setRemember(true)
  const data = ok(await supabase.auth.signUp({ email, password, options: { data: { name: name.slice(0, 100), account_type: 'Student account' } } }))
  // With email confirmation on, Supabase hides duplicates by returning a user without identities.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('An account with this email already exists. Sign in instead.')
  return { signedIn: !!data.session }
}

export async function signIn(email, password, remember) {
  setRemember(!!remember)
  ok(await supabase.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password }))
}

export async function signOutRemote() {
  await supabase.auth.signOut()
}

export async function changePassword(current, next) {
  const { data } = await supabase.auth.getUser()
  const email = data?.user?.email
  if (!email) throw new Error('Not signed in.')
  if (next.length < MIN_PASSWORD) throw new Error(`New password must be at least ${MIN_PASSWORD} characters.`)
  const check = await supabase.auth.signInWithPassword({ email, password: current })
  if (check.error) throw /invalid login/i.test(check.error.message) ? new Error('Current password is incorrect.') : friendly(check.error)
  return ok(await supabase.auth.updateUser({ password: next }))
}

/** Returns { user, emailPending }. A changed email address must be confirmed from the new inbox. */
export async function updateProfile({ name, email, accountType }, currentEmail) {
  email = String(email).trim().toLowerCase()
  if (!String(name).trim()) throw new Error('Name cannot be empty.')
  if (!EMAIL_RE.test(email)) throw new Error('Enter a valid email address.')
  const patch = { data: { name: String(name).trim().slice(0, 100), account_type: accountType } }
  if (email !== currentEmail) patch.email = email
  const data = ok(await supabase.auth.updateUser(patch))
  return { user: data.user, emailPending: email !== currentEmail }
}

export async function sendReset(email) {
  email = String(email).trim().toLowerCase()
  if (!EMAIL_RE.test(email)) throw new Error('Enter a valid email address.')
  ok(await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }))
}

export async function setNewPassword(password) {
  if (password.length < MIN_PASSWORD) throw new Error(`Password must be at least ${MIN_PASSWORD} characters.`)
  return ok(await supabase.auth.updateUser({ password }))
}

export async function deleteAccountRemote() {
  ok(await supabase.rpc('delete_my_account'))
  await supabase.auth.signOut({ scope: 'local' })
}

export async function saveContact({ name, email, topic, message }) {
  const row = { name: String(name).trim().slice(0, 100), email: String(email).trim().slice(0, 254), topic: String(topic || '').slice(0, 60), message: String(message).trim().slice(0, 2000) }
  if (!row.name || !EMAIL_RE.test(row.email) || !row.message) throw new Error('Fill in your name, a valid email and a message.')
  ok(await supabase.from('contact_messages').insert(row))
  notify(row) // not awaited: the form should not wait for the email
}
