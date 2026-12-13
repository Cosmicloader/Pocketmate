import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { THEME_KEY, SIZE_KEY, readTheme, readSize } from './themeStore.js'

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readTheme)
  const [textSize, setTextSize] = useState(readSize)

  // Mirror state onto <html> so the CSS variables ([data-theme]) and --text-scale ([data-text-size]) react.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])
  useEffect(() => {
    document.documentElement.dataset.textSize = textSize
    localStorage.setItem(SIZE_KEY, textSize)
  }, [textSize])

  // First-paint entrance animation flag (removed after it has played once).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const root = document.documentElement
    root.classList.add('pm-intro')
    const id = setTimeout(() => root.classList.remove('pm-intro'), 1700)
    return () => clearTimeout(id)
  }, [])

  // Keep several tabs in sync.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === THEME_KEY) setTheme(readTheme())
      if (e.key === SIZE_KEY) setTextSize(readSize())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => ({ theme, setTheme, textSize, setTextSize }), [theme, textSize])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}
