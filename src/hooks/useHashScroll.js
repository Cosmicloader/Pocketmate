import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** Scrolls to the element named by the URL hash (e.g. /expenses#splits) after the page renders. */
export function useHashScroll() {
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    const el = document.getElementById(hash.slice(1))
    if (el) el.scrollIntoView()
  }, [hash])
}
