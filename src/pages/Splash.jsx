import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePage } from '../hooks/usePage.js'

export default function Splash() {
  usePage('PocketMate', 'page-index')
  const navigate = useNavigate()
  const { user, loading } = useAuth()

  // Show the loader briefly, then route: signed-in students go to the dashboard, everyone else to the homepage.
  useEffect(() => {
    if (loading) return undefined // wait until we know whether a saved session exists
    const go = () => navigate(user ? '/dashboard' : '/home', { replace: true })
    const id = setTimeout(go, 5000)
    return () => clearTimeout(id)
  }, [navigate, user, loading])

  return (
    <main className="loading-screen">
      <img className="loading-background" src="/assets/images/loading.webp" alt="" />
      <section className="loading-container">
        <div className="logo">
          <img src="/assets/images/logo.webp" alt="PocketMate Logo" />
        </div>
        <h1 className="site-name">PocketMate</h1>
        <div className="loading-bar">
          <div className="loading-progress" />
        </div>
        <p className="loading-text">Loading your finances...</p>
      </section>
    </main>
  )
}
