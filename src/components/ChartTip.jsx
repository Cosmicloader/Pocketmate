import { useEffect, useState } from 'react'

/** One floating tooltip for any element with data-tip. Works with mouse hover and touch taps. */
export default function ChartTip() {
  const [tip, setTip] = useState(null)
  useEffect(() => {
    const show = (e) => {
      const el = e.target.closest?.('[data-tip]')
      setTip(el ? { text: el.dataset.tip, x: e.clientX, y: e.clientY } : null)
    }
    const hide = () => setTip(null)
    document.addEventListener('pointermove', show)
    document.addEventListener('pointerdown', show)
    window.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('pointermove', show)
      document.removeEventListener('pointerdown', show)
      window.removeEventListener('scroll', hide, true)
    }
  }, [])
  if (!tip) return null
  const x = Math.min(Math.max(tip.x, 90), window.innerWidth - 90)
  return <div className="chart-tip" role="tooltip" style={{ left: x, top: tip.y - 12 }}>{tip.text}</div>
}
