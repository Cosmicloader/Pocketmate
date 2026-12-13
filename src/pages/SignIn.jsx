import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useUI } from '../context/UIContext.jsx'
import { usePage } from '../hooks/usePage.js'

const PREFILL = 'pm:v1:prefill' // set by Sign Up so the email is already filled in here
const PRIVATE_PAGES = ['/dashboard', '/expenses', '/reports', '/settings']

export default function SignIn() {
  usePage('Sign In | PocketMate', 'auth-page page-signin')
  const { user, login, sendReset } = useAuth()
  const ui = useUI()
  const [params] = useSearchParams()
  const registered = params.get('registered') === '1'
  const pwRef = useRef(null)
  useEffect(() => {
    if (registered) pwRef.current?.focus() // after sign-up the email is pre-filled, so jump to the password
  }, [registered])

  const [email, setEmail] = useState(() => (registered ? sessionStorage.getItem(PREFILL) || '' : ''))
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(
    registered ? { text: 'Account created. Check your email to confirm it, then sign in.', ok: true } : null,
  )

  useEffect(() => {
    sessionStorage.removeItem(PREFILL) // used once, then forgotten
  }, [])

  // Only our private pages are valid "next" targets (prevents open-redirect links).
  const next = params.get('next')
  const destination = next && PRIVATE_PAGES.some((p) => next.startsWith(p)) ? next : '/dashboard'
  if (user) return <Navigate to={destination} replace />

  const onSubmit = async (e) => {
    e.preventDefault()
    setMsg(null)
    setBusy(true)
    try {
      await login(email, password, remember) // AuthContext updates, then <Navigate> above takes over
    } catch (err) {
      setMsg({ text: err.message, ok: false })
      setBusy(false)
    }
  }

  const forgot = async (e) => {
    e.preventDefault()
    if (!email.trim()) return setMsg({ text: 'Type your email address above first, then tap “Forgot password?”.', ok: false })
    try {
      await sendReset(email)
      setMsg({ text: 'If an account exists for that email, a reset link is on its way. Open it in this browser.', ok: true })
      ui.toast('Reset link sent')
    } catch (err) {
      setMsg({ text: err.message, ok: false })
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-intro" aria-label="PocketMate introduction">
        <Link className="brand" to="/home">
          <img src="/assets/images/logo.webp" alt="PocketMate logo" />
          <span>PocketMate</span>
        </Link>
        <div className="intro-copy">
          <span className="tagline">SMART SPENDING FOR STUDENTS</span>
          <h1>Track.<br />Manage.<br />Achieve More.</h1>
          <p>Stay organized. Spend smarter.<br />Make every rupee count.</p>
        </div>
        <p className="intro-note">A calmer way to understand every rupee.</p>
      </section>
      <section className="auth-panel">
        <div className="form-wrap">
          <Link className="mobile-brand" to="/home">
            <img src="/assets/images/logo.webp" alt="PocketMate logo" />
            <span>PocketMate</span>
          </Link>
          <p className="form-kicker">WELCOME BACK</p>
          <h2>Sign in to your account</h2>
          <p className="form-subtitle">Pick up where you left off.</p>
          <form id="signin-form" onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="signin-email">Email address</label>
              <input type="email" id="signin-email" name="email" placeholder="you@example.com" autoComplete="email" required
                value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <div className="field-heading">
                <label htmlFor="signin-password">Password</label>
                <a href="/signin#forgot" onClick={forgot}>Forgot password?</a>
              </div>
              <input type="password" id="signin-password" name="password" placeholder="Enter your password" autoComplete="current-password" required
                value={password} onChange={(e) => setPassword(e.target.value)} ref={pwRef} />
            </div>
            <label className="checkbox-label">
              <input type="checkbox" id="signin-remember" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>Keep me signed in</span>
            </label>
            <p className="status-message" role="alert" style={{ color: msg?.ok ? 'var(--ok-ink, #0f7a5a)' : 'var(--coral)' }}>{msg?.text}</p>
            <button type="submit" className="submit-button" disabled={busy}>
              {busy ? 'Please wait…' : <>Sign In <span aria-hidden="true">→</span></>}
            </button>
          </form>
          <p className="switch-auth">New to PocketMate? <Link to="/signup">Create an account</Link></p>
          <Link className="back-link" to="/home"><span aria-hidden="true">←</span> Back to home</Link>
        </div>
      </section>
    </main>
  )
}
