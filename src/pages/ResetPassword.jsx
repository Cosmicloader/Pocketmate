import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useUI } from '../context/UIContext.jsx'
import { usePage } from '../hooks/usePage.js'

/** Opened from the reset link in the email. Supabase signs the person in with the link; here they choose a new password. */
export default function ResetPassword() {
  usePage('Reset password | PocketMate', 'auth-page page-signin')
  const { user, loading, setNewPassword } = useAuth()
  const ui = useUI()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) return setError('Passwords do not match.')
    setBusy(true)
    try {
      await setNewPassword(password)
      ui.toast('Password updated')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-intro" aria-label="PocketMate introduction">
        <Link className="brand" to="/home"><img src="/assets/images/logo.webp" alt="PocketMate logo" /><span>PocketMate</span></Link>
        <div className="intro-copy">
          <span className="tagline">SMART SPENDING FOR STUDENTS</span>
          <h1>A fresh<br />start.</h1>
          <p>Choose a new password and you are back in.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="form-wrap">
          <p className="form-kicker">ACCOUNT RECOVERY</p>
          <h2>Choose a new password</h2>
          {loading ? (
            <p className="form-subtitle">Checking your reset link…</p>
          ) : !user ? (
            <>
              <p className="form-subtitle">This reset link is invalid or has expired. Request a new one from the sign-in page, and open it in the same browser.</p>
              <Link className="submit-button" to="/signin" style={{ display: 'inline-block', textAlign: 'center' }}>Back to sign in</Link>
            </>
          ) : (
            <form id="reset-form" onSubmit={onSubmit}>
              <div className="field">
                <label htmlFor="reset-password">New password</label>
                <input type="password" id="reset-password" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="reset-confirm">Confirm new password</label>
                <input type="password" id="reset-confirm" minLength={8} autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              <p className="status-message" role="alert" style={{ color: 'var(--coral)' }}>{error}</p>
              <button type="submit" className="submit-button" disabled={busy}>{busy ? 'Please wait…' : 'Update password'}</button>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}
