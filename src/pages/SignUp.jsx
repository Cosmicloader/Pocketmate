import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePage } from '../hooks/usePage.js'

const PREFILL = 'pm:v1:prefill'

export default function SignUp() {
  usePage('Sign Up | PocketMate', 'auth-page page-signup')
  const { user, signup } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', terms: false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/dashboard" replace />
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (form.password !== form.confirm) throw new Error('Passwords do not match.')
      const { signedIn } = await signup({ name: form.name, email: form.email, password: form.password })
      if (signedIn) return // signed in straight away: the guard above sends them to the dashboard
      // Email confirmation is switched on: the account exists, so go to Sign In (email pre-filled) until they confirm.
      sessionStorage.setItem(PREFILL, form.email.trim().toLowerCase())
      navigate('/signin?registered=1')
    } catch (err) {
      setError(err.message)
      setBusy(false)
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
          <p>One simple account for your expenses, budgets,<br />goals, and shared plans.</p>
        </div>
        <p className="intro-note">Your future self will thank you.</p>
      </section>
      <section className="auth-panel">
        <div className="form-wrap">
          <Link className="mobile-brand" to="/home">
            <img src="/assets/images/logo.webp" alt="PocketMate logo" />
            <span>PocketMate</span>
          </Link>
          <p className="form-kicker">GET STARTED</p>
          <h2>Create your account</h2>
          <p className="form-subtitle">It takes less than a minute.</p>
          <form id="signup-form" onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="signup-name">Full name</label>
              <input type="text" id="signup-name" name="name" placeholder="Your full name" autoComplete="name" required value={form.name} onChange={set('name')} />
            </div>
            <div className="field">
              <label htmlFor="signup-email">Email address</label>
              <input type="email" id="signup-email" name="email" placeholder="you@example.com" autoComplete="email" required value={form.email} onChange={set('email')} />
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="signup-password">Password</label>
                <input type="password" id="signup-password" name="password" placeholder="At least 8 characters" minLength={8} autoComplete="new-password" required value={form.password} onChange={set('password')} />
              </div>
              <div className="field">
                <label htmlFor="signup-confirm-password">Confirm password</label>
                <input type="password" id="signup-confirm-password" name="confirm-password" placeholder="Repeat password" minLength={8} autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} />
              </div>
            </div>
            <label className="checkbox-label terms-label">
              <input type="checkbox" id="signup-terms" name="terms" required checked={form.terms} onChange={set('terms')} />
              <span>I agree to the <a href="#terms">terms of service</a> and privacy policy.</span>
            </label>
            <p className="status-message" role="alert" style={{ color: 'var(--coral)' }}>{error}</p>
            <button type="submit" className="submit-button" disabled={busy}>
              {busy ? 'Please wait…' : <>Create Account <span aria-hidden="true">→</span></>}
            </button>
          </form>
          <p className="switch-auth">Already have an account? <Link to="/signin">Sign in</Link></p>
          <Link className="back-link" to="/home"><span aria-hidden="true">←</span> Back to home</Link>
        </div>
      </section>
    </main>
  )
}
