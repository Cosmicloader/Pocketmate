import ChartTip from './ChartTip.jsx'
import { useEffect } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { PM } from '../lib/pmCore.js'
import QuickAdd from './QuickAdd.jsx'
import SyncBadge from './SyncBadge.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const NAV = [
  ['/dashboard', 'ph-squares-four', 'Dashboard'],
  ['/expenses', 'ph-wallet', 'Expense Manager', 'Expenses'], // 4th item: short label for the phone tab bar
  ['/reports', 'ph-chart-pie-slice', 'Reports'],
  ['/settings', 'ph-gear', 'Settings'],
]

/** Frame of every private page: the dark sidebar plus the page's own <main>. */
export default function AppLayout() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  useEffect(() => {
    PM.processRecurring() // post any recurring transaction whose date has arrived
  }, [])
  const onLogout = async (e) => {
    e.preventDefault()
    await logout()
    navigate('/home', { replace: true })
  }
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <img src="/assets/images/logo.webp" alt="PocketMate Logo" />
          <h2>PocketMate</h2>
        </div>
        <nav className="navigation">
          {NAV.map(([to, icon, label, short]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <span className="nav-icon"><i className={`ph ${icon}`} /></span>
              <span className="nav-label">{short ? <><span className="full">{label}</span><span className="short">{short}</span></> : label}</span>
            </NavLink>
          ))}
          <a className="nav-item logout" href="/home" onClick={onLogout}>
            <span className="nav-icon"><i className="ph ph-sign-out" /></span>
            <span>Logout</span>
          </a>
        </nav>
        <SyncBadge />
      </aside>
      <Outlet />
      <QuickAdd />
      <ChartTip />
    </div>
  )
}
