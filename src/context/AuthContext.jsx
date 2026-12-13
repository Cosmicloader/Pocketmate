import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { PM } from '../lib/pmCore.js'
import { supabase } from '../lib/supabase.js'
import { sync } from '../lib/sync.js'
import * as auth from '../lib/auth.js'

const AuthContext = createContext(null)

/**
 * Who is signed in (Supabase Auth) and whether their data is ready on screen.
 *   loading  - checking for a saved session when the app opens
 *   data     - 'loading' | 'ready' | 'error' for the signed-in person's account data (see lib/sync.js)
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState('loading')
  const uidRef = useRef(null)

  const hydrate = useCallback(async (u) => {
    setData('loading')
    try {
      await sync.start(u.id)
      if (uidRef.current === u.id) setData('ready')
    } catch (e) {
      console.error('Could not load account data', e)
      if (uidRef.current === u.id) setData('error')
    }
  }, [])

  const apply = useCallback(
    (session) => {
      if (!session) {
        uidRef.current = null
        PM.setUser(null)
        sync.stop()
        setUser(null)
        setLoading(false)
        setData('ready')
        return
      }
      const u = auth.mapUser(session.user)
      PM.setUser(u)
      setUser(u)
      setLoading(false)
      if (uidRef.current !== u.id) {
        uidRef.current = u.id
        hydrate(u)
      }
    },
    [hydrate],
  )

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data: d }) => alive && apply(d.session))
    // Do not call Supabase inside this callback (it can deadlock); defer the work instead.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => alive && apply(session), 0)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [apply])

  const value = useMemo(
    () => ({
      user,
      loading,
      dataState: data,
      retryData: () => user && hydrate(user),
      signup: auth.signUp,
      login: auth.signIn,
      sendReset: auth.sendReset,
      setNewPassword: auth.setNewPassword,
      changePassword: auth.changePassword,
      async updateProfile(form) {
        const r = await auth.updateProfile(form, user.email)
        const u = auth.mapUser(r.user)
        PM.setUser(u)
        setUser(u)
        sync.touch() // the profile row is part of the synced data
        return r
      },
      async logout() {
        const id = uidRef.current
        await sync.flush() // send anything still pending while we are signed in
        if (id && !sync.isDirty()) sync.clearLocal(id) // shared computers: do not leave the account behind
        await auth.signOutRemote()
      },
      async deleteAccount() {
        const id = uidRef.current
        await auth.deleteAccountRemote()
        sync.stop()
        if (id) sync.clearLocal(id)
      },
    }),
    [user, loading, data, hydrate],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
