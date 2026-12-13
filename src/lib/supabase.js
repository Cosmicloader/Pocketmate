import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const configured = Boolean(url && key)

/**
 * Where Supabase keeps the login session. "Keep me signed in" ticked -> localStorage (survives closing the browser);
 * not ticked -> sessionStorage (gone when the tab closes). The PKCE code verifier always stays in localStorage so a
 * password-reset link opened in a new tab still works.
 */
const REMEMBER = 'pm:v1:remember'
export const setRemember = (yes) => localStorage.setItem(REMEMBER, yes ? '1' : '0')
const sessionOnly = (k) => localStorage.getItem(REMEMBER) === '0' && !k.includes('code-verifier')
const storage = {
  getItem: (k) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k, v) => {
    const [use, other] = sessionOnly(k) ? [sessionStorage, localStorage] : [localStorage, sessionStorage]
    use.setItem(k, v)
    other.removeItem(k)
  },
  removeItem: (k) => {
    sessionStorage.removeItem(k)
    localStorage.removeItem(k)
  },
}

export const supabase = configured
  ? createClient(url, key, { auth: { storage, storageKey: 'pm:v1:auth', flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null
