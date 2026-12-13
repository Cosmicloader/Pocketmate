/** Label for the donut slice at `turn` (0..1, clockwise from the top). */
export function sliceAt(list, total, turn, money) {
  let end = 0
  for (const x of list) {
    end += x.amount / total
    if (turn <= end) return `${x.name}: ${money(x.amount)} (${Math.round((x.amount / total) * 100)}%)`
  }
  return ''
}

export function sliceTip(e, list, total, money) {
  const r = e.currentTarget.getBoundingClientRect()
  const angle = Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY)
  const text = total ? sliceAt(list, total, (angle / (2 * Math.PI) + 1) % 1, money) : ''
  if (text) e.currentTarget.dataset.tip = text
  else delete e.currentTarget.dataset.tip
}
