import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeSwitch from './ThemeSwitch.jsx'

const active = ({ isActive }) => (isActive ? 'active' : undefined)

export default function PublicHeader() {
  const { user } = useAuth()
  return (
    <header>
      <div className="brand-container">
        <div className="logo">
          <img src="/assets/images/logo.webp" alt="PocketMate logo" />
          <div className="logo-text"><h2>PocketMate</h2></div>
        </div>
        <ThemeSwitch variant="mobile" />
      </div>
      <nav className="top-nav">
        <NavLink to="/home" className={active}>Home</NavLink>
        <NavLink to="/about" className={active}>About Us</NavLink>
        <NavLink to="/contact" className={active}>Contact Us</NavLink>
      </nav>
      <div className="desktop-buttons">
        {user ? (
          <Link to="/dashboard" className="signin">Dashboard</Link>
        ) : (
          <>
            <Link to="/signin" className="signin">Sign In</Link>
            <Link to="/signup" className="signup">Sign Up</Link>
          </>
        )}
        <ThemeSwitch variant="desktop" />
      </div>
    </header>
  )
}
