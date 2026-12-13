// Theme and text size are device preferences, stored under their own keys (same keys as the original site).
export const THEME_KEY = 'pocketmate-theme'
export const SIZE_KEY = 'pocketmate-text-size'

export const readTheme = () => (localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light')
export const readSize = () => {
  const z = localStorage.getItem(SIZE_KEY)
  return z === 'compact' || z === 'large' ? z : 'comfortable'
}
