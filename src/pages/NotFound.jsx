import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePage } from '../hooks/usePage.js'

export default function NotFound() {
  usePage('PocketMate - Page not found', '')
  const { user } = useAuth()
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div style={{ maxWidth: 440 }}>
        <p style={{ fontSize: '4rem', margin: 0 }}>🧭</p>
        <h1>Page not found</h1>
        <p style={{ color: 'var(--text-muted, #666)' }}>That address does not exist in PocketMate.</p>
        <Link className="pm-btn pm-btn-primary" to={user ? '/dashboard' : '/home'}>{user ? 'Back to dashboard' : 'Back to home'}</Link>
      </div>
    </main>
  )
}
