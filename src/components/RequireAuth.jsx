import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const Center = ({ children }) => (
  <div role="status" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', color: 'var(--muted, #706585)' }}>
    <div>{children}</div>
  </div>
)

/** Route guard: private pages need a signed-in user whose data has loaded; otherwise Sign In (and back again after). */
export default function RequireAuth({ children }) {
  const { user, loading, dataState, retryData } = useAuth()
  const { pathname, search, hash } = useLocation()
  if (loading) return <Center>Checking your session…</Center>
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(pathname + search + hash)}`} replace />
  if (dataState === 'loading') return <Center>Loading your data…</Center>
  if (dataState === 'error') {
    return (
      <Center>
        <h2 style={{ color: 'var(--text, #261c3b)' }}>Could not load your data</h2>
        <p>Check your internet connection and try again.</p>
        <button className="pm-btn pm-btn-primary" onClick={retryData}>Try again</button>
      </Center>
    )
  }
  return children
}
