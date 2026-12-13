import { useTheme } from '../context/ThemeContext.jsx'

/** The light/dark switch used in the public header (one for desktop, one for the mobile bar). */
export default function ThemeSwitch({ variant }) {
  const { theme, setTheme } = useTheme()
  return (
    <label className={`theme-switch ${variant}-theme-switch`} aria-label="Toggle Theme">
      <input
        type="checkbox"
        id={`${variant}-theme-toggle`}
        checked={theme === 'dark'}
        onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
      />
      <span className="slider">
        <i className="ph ph-moon" />
        <i className="ph ph-sun" />
      </span>
    </label>
  )
}
