/**
 * Small filled-circle icons in the style of Apple's SF Symbols (plus.circle.fill, checkmark.circle.fill, ...).
 * Inline SVG, so there is nothing extra to download. Colours come from CSS variables:
 *   --sf-bg  the circle (defaults to the surrounding text colour)
 *   --sf-fg  the symbol inside it (defaults to white)
 * `bare` draws only the symbol (for buttons that already have their own round background).
 */
const GLYPHS = {
  plus: 'M12 7v10M7 12h10',
  minus: 'M7 12h10',
  check: 'M7.6 12.4l3 3 5.8-6.4',
  xmark: 'M8.6 8.6l6.8 6.8M15.4 8.6l-6.8 6.8',
  pencil: 'M8.2 15.8l.5-2.6 5.7-5.7a1.4 1.4 0 012 0l.1.1a1.4 1.4 0 010 2l-5.7 5.7-2.6.5zM13.2 8.7l2.1 2.1',
}

export default function Sf({ name, bare = false }) {
  return (
    <svg className={`sf${bare ? ' bare' : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {!bare && <circle cx="12" cy="12" r="10.5" />}
      <path d={GLYPHS[name]} />
    </svg>
  )
}
