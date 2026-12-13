/* Natural-language quick add ("coffee 120 upi yesterday") and category suggestions. Pure functions, no storage access. */
const KEYWORDS = {
  Food: ['lunch', 'dinner', 'breakfast', 'snack', 'coffee', 'tea', 'chai', 'pizza', 'burger', 'biryani', 'maggi', 'canteen', 'mess', 'swiggy', 'zomato', 'groceries', 'grocery', 'juice', 'samosa', 'food', 'restaurant', 'cafe', 'momos', 'dominos'],
  Transport: ['bus', 'metro', 'auto', 'cab', 'uber', 'ola', 'rapido', 'petrol', 'fuel', 'train', 'ticket', 'rickshaw', 'taxi', 'flight', 'parking'],
  Education: ['book', 'books', 'notes', 'stationery', 'tuition', 'course', 'exam', 'fees', 'fee', 'printout', 'xerox', 'pen', 'udemy', 'coaching', 'lab'],
  Entertainment: ['movie', 'cinema', 'game', 'games', 'party', 'concert', 'netflix', 'outing', 'trip', 'pub', 'bowling'],
  Subscription: ['subscription', 'spotify', 'prime', 'hotstar', 'youtube', 'icloud', 'recharge', 'wifi', 'internet', 'plan'],
  Health: ['medicine', 'pharmacy', 'doctor', 'hospital', 'clinic', 'gym', 'vitamin', 'checkup', 'dentist'],
}
const INCOME_WORDS = ['salary', 'income', 'received', 'stipend', 'allowance', 'pocket', 'freelance', 'refund', 'cashback', 'earned', 'got', 'scholarship']
const ACCOUNTS = { upi: 'UPI', gpay: 'UPI', phonepe: 'UPI', paytm: 'UPI', cash: 'Cash', card: 'Card', debit: 'Card', credit: 'Card', bank: 'Bank', neft: 'Bank', imps: 'Bank' }
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Best-guess category: the user's own history wins over the built-in keyword map. */
export function suggestCategory(description, categories, transactions) {
  const words = String(description).toLowerCase().match(/[a-z]+/g) || []
  if (!words.length) return null
  const names = new Set(categories.map((c) => c.name))
  const votes = {}
  for (const t of transactions) {
    if (t.type !== 'Expense' || !names.has(t.category)) continue
    const dw = String(t.description).toLowerCase().match(/[a-z]+/g) || []
    if (words.some((w) => w.length > 2 && dw.includes(w))) votes[t.category] = (votes[t.category] || 0) + 1
  }
  const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]
  if (best) return best[0]
  for (const [cat, list] of Object.entries(KEYWORDS)) if (names.has(cat) && words.some((w) => list.includes(w))) return cat
  return null
}

/**
 * "coffee 120 upi yesterday" -> { type, amount, description, category, account, date }.
 * Returns { error } when no amount can be found.
 */
export function parseQuick(text, { categories, transactions, now = new Date() }) {
  let rest = ` ${String(text).trim()} `
  if (!rest.trim()) return { error: 'Type something like “coffee 120 upi yesterday”.' }

  let date = iso(now)
  const ago = rest.match(/\s(\d+)\s+days?\s+ago\s/i)
  if (ago) { const d = new Date(now); d.setDate(d.getDate() - Number(ago[1])); date = iso(d); rest = rest.replace(ago[0], ' ') }
  else if (/\syesterday\s/i.test(rest)) { const d = new Date(now); d.setDate(d.getDate() - 1); date = iso(d); rest = rest.replace(/\syesterday\s/i, ' ') }
  else if (/\stoday\s/i.test(rest)) rest = rest.replace(/\stoday\s/i, ' ')
  else {
    const wd = WEEKDAYS.find((w) => new RegExp(`\\s(last\\s+)?${w}\\s`, 'i').test(rest))
    if (wd) {
      const d = new Date(now); let back = (d.getDay() - WEEKDAYS.indexOf(wd) + 7) % 7; if (back === 0) back = 7
      d.setDate(d.getDate() - back); date = iso(d); rest = rest.replace(new RegExp(`\\s(last\\s+)?${wd}\\s`, 'i'), ' ')
    }
  }

  const m = rest.match(/(?:₹|rs\.?\s*|inr\s*)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k\b)?/i)
  if (!m) return { error: 'I could not find an amount. Try “coffee 120”.' }
  let amount = Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1)
  rest = rest.replace(m[0], ' ')
  if (!(amount > 0)) return { error: 'The amount must be above 0.' }
  amount = Math.round(amount * 100) / 100

  let account = 'Cash'
  const words = rest.trim().split(/\s+/).filter(Boolean)
  const kept = []
  let acctFound = false
  for (const w of words) {
    const a = ACCOUNTS[w.toLowerCase().replace(/[^a-z]/g, '')]
    if (a && !acctFound) { account = a; acctFound = true } else if (!/^(on|via|using|by|with|paid|for|at|rs|inr|₹)$/i.test(w)) kept.push(w)
  }
  const description = kept.join(' ').slice(0, 80)
  const lower = description.toLowerCase().match(/[a-z]+/g) || []
  const income = lower.some((w) => INCOME_WORDS.includes(w))
  const type = income ? 'Income' : 'Expense'
  const category = income ? 'Income' : suggestCategory(description, categories, transactions) || (categories.some((c) => c.name === 'Others') ? 'Others' : categories[0]?.name)
  const pretty = description ? description[0].toUpperCase() + description.slice(1) : type === 'Income' ? 'Income' : 'Expense'
  return { type, amount, description: pretty, category, account, date }
}
