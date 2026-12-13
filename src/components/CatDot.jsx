const KNOWN = ['Food', 'Education', 'Transport', 'Entertainment', 'Others']

/** Coloured legend dot. Known categories use the original CSS classes; custom ones use their theme colour. */
export default function CatDot({ name, color }) {
  return KNOWN.includes(name) ? <i className={`dot ${name.toLowerCase()}`} /> : <i className="dot" style={{ background: color }} />
}
