/** Digits only, with country code. A 10-digit number is treated as Indian (+91). '' if unusable. */
export function cleanPhone(value) {
  const d = String(value || '').replace(/\D/g, '')
  if (d.length === 10) return `91${d}`
  return d.length >= 11 && d.length <= 15 ? d : ''
}
