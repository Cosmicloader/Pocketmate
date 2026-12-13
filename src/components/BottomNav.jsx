import { NavLink } from 'react-router-dom'

const ITEMS = [
  ['/home', 'ph-house', 'Home'],
  ['/about', 'ph-info', 'About'],
  ['/contact', 'ph-phone', 'Contact'],
  ['/signin', 'ph-user', 'Sign In'],
  ['/signup', 'ph-user-plus', 'Sign Up'],
]

/** Floating bottom dock shown on phones. */
export default function BottomNav() {
  return (
    <nav className="bottom-nav">
      {ITEMS.map(([to, icon, label]) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
          <span className="icon"><i className={`ph ${icon}`} /></span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
