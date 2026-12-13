/* Maps PocketMate's in-memory record (one object per user) to database rows and back, and works out what changed.
   Pure functions only: no network, no storage. Tested in __tests__/cloudMap.test.js. */

/** One entry per database table. `pk` = columns that identify a row besides user_id; `conflict` = upsert key. */
export const TABLES = {
  profile: { name: 'profiles', pk: ['id'], conflict: 'id', owner: 'id' },
  categories: { name: 'categories', pk: ['name'], conflict: 'user_id,name', owner: 'user_id' },
  transactions: { name: 'transactions', pk: ['id'], conflict: 'user_id,id', owner: 'user_id' },
  savings: { name: 'savings', pk: ['id'], conflict: 'user_id,id', owner: 'user_id' },
  bills: { name: 'bills', pk: ['id'], conflict: 'user_id,id', owner: 'user_id' },
  recurring: { name: 'recurring', pk: ['id'], conflict: 'user_id,id', owner: 'user_id' },
  people: { name: 'people', pk: ['name'], conflict: 'user_id,name', owner: 'user_id' },
  splits: { name: 'splits', pk: ['id'], conflict: 'user_id,id', owner: 'user_id' },
}

const nz = (v) => (v === undefined || v === '' ? null : v)
const cut = (s, n) => String(s == null ? '' : s).slice(0, n)
const ACCOUNT_TYPES = ['Student account', 'Personal account']

/** Record -> { table: [row, ...] }. Key order inside each row is fixed so JSON comparison is reliable. */
export function toRows(db, user) {
  const uid = user.id
  const s = db.settings || {}
  return {
    profile: [{
      id: uid,
      name: cut(user.name, 100),
      account_type: ACCOUNT_TYPES.includes(user.accountType) ? user.accountType : 'Student account',
      currency: ['INR', 'USD', 'EUR', 'GBP'].includes(s.currency) ? s.currency : 'INR',
      budget_cycle: ['weekly', 'monthly', 'yearly'].includes(s.budgetCycle) ? s.budgetCycle : 'monthly',
      budget: Number(db.budget) || 0,
      onboarded: !!s.onboarded,
    }],
    categories: db.categories.map((c, i) => ({
      user_id: uid, name: cut(c.name, 20), emoji: cut(c.emoji || '🏷️', 8),
      budget_limit: (db.catBudgets || {})[c.name] || null, position: i,
    })),
    transactions: db.transactions.map((t) => ({
      user_id: uid, id: String(t.id), date: t.date, type: t.type, category: t.category, amount: t.amount,
      description: cut(t.description, 80), account: t.account || 'Cash',
      bill_id: nz(t.billId), split_id: nz(t.splitId), recurring_id: nz(t.recurringId),
    })),
    savings: [
      ...db.goals.map((g) => ({ user_id: uid, id: String(g.id), kind: 'goal', name: cut(g.name, 30), saved: g.saved, target: g.target, emoji: g.emoji || '🎯' })),
      ...db.pools.map((g) => ({ user_id: uid, id: String(g.id), kind: 'pool', name: cut(g.name, 30), saved: g.saved, target: g.target, emoji: g.emoji || '🤝' })),
    ],
    bills: db.bills.map((b) => ({
      user_id: uid, id: String(b.id), name: cut(b.name, 30), amount: b.amount, day: b.day, auto: !!b.auto, icon: b.icon || '▣', paid_month: nz(b.paidMonth),
    })),
    recurring: (db.recurring || []).map((r) => ({
      user_id: uid, id: String(r.id), type: r.type, category: r.category, amount: r.amount, description: cut(r.description, 80),
      account: r.account || 'Bank', freq: r.freq, day: r.day, next_date: r.next,
    })),
    people: db.people.filter((p) => p !== 'You').map((p, i) => ({ user_id: uid, name: cut(p, 24), position: i, phone: (db.phones || {})[p] || null })),
    splits: db.splits.map((s) => ({
      user_id: uid, id: String(s.id), date: s.date, name: cut(s.name, 100), total: s.total, paid_by: s.paidBy, shares: s.shares || {}, paid: s.paid || {},
    })),
  }
}

/** { table: [row, ...] } from the database -> record. `base` is a fresh blank record (supplies defaults). */
export function fromRows(rows, base) {
  const d = base
  const p = (rows.profile || [])[0]
  if (p) {
    d.budget = Number(p.budget) || 0
    d.settings = { ...d.settings, currency: p.currency, budgetCycle: p.budget_cycle, onboarded: !!p.onboarded }
  }
  const byPos = (a, b) => a.position - b.position
  if ((rows.categories || []).length) {
    const cats = rows.categories.slice().sort(byPos)
    d.categories = cats.map((c) => ({ name: c.name, emoji: c.emoji }))
    d.catBudgets = Object.fromEntries(cats.filter((c) => c.budget_limit != null).map((c) => [c.name, Number(c.budget_limit)]))
  }
  const opt = (o, k, v) => { if (v != null) o[k] = v }
  d.transactions = (rows.transactions || []).map((t) => {
    const o = { id: t.id, date: t.date, type: t.type, category: t.category, amount: Number(t.amount), description: t.description, account: t.account }
    opt(o, 'billId', t.bill_id); opt(o, 'splitId', t.split_id); opt(o, 'recurringId', t.recurring_id)
    return o
  })
  const sv = (rows.savings || []).map((g) => ({ kind: g.kind, id: g.id, name: g.name, saved: Number(g.saved), target: Number(g.target), emoji: g.emoji }))
  const strip = ({ kind: _kind, ...rest }) => rest
  d.goals = sv.filter((g) => g.kind === 'goal').map(strip)
  d.pools = sv.filter((g) => g.kind === 'pool').map(strip)
  d.bills = (rows.bills || []).map((b) => {
    const o = { id: b.id, name: b.name, amount: Number(b.amount), day: b.day, auto: !!b.auto, icon: b.icon }
    opt(o, 'paidMonth', b.paid_month)
    return o
  })
  d.recurring = (rows.recurring || []).map((r) => ({ id: r.id, type: r.type, category: r.category, amount: Number(r.amount), description: r.description, account: r.account, freq: r.freq, day: r.day, next: r.next_date }))
  d.people = ['You', ...(rows.people || []).slice().sort(byPos).map((x) => x.name)]
  const phones = (rows.people || []).filter((x) => x.phone).map((x) => [x.name, x.phone])
  if (phones.length) d.phones = Object.fromEntries(phones)
  d.splits = (rows.splits || []).map((s) => ({ id: s.id, date: s.date, name: s.name, total: Number(s.total), paidBy: s.paid_by, shares: s.shares || {}, paid: s.paid || {} }))
  return d
}

/* ---------- change detection ---------- */
const keyOf = (table, row) => TABLES[table].pk.map((c) => row[c]).join('\u0001')

/** rows -> { table: { key: json } }, the compact "what the server has" picture. */
export function snapshotOf(rows) {
  const snap = {}
  for (const table of Object.keys(TABLES)) {
    snap[table] = {}
    for (const row of rows[table] || []) snap[table][keyOf(table, row)] = JSON.stringify(row)
  }
  return snap
}

/**
 * Compares what the server has (snapshot) with what we have now (rows).
 * Returns operations to run: { table, type: 'upsert', rows, keys } or { table, type: 'delete', keys, pks }.
 */
export function diffRows(snapshot, rows) {
  const ops = []
  for (const table of Object.keys(TABLES)) {
    const old = snapshot[table] || {}
    const cur = {}
    const changed = []
    for (const row of rows[table] || []) {
      const k = keyOf(table, row), json = JSON.stringify(row)
      cur[k] = true
      if (old[k] !== json) changed.push({ row, k, json })
    }
    if (changed.length) ops.push({ table, type: 'upsert', rows: changed.map((c) => c.row), entries: Object.fromEntries(changed.map((c) => [c.k, c.json])) })
    if (table === 'profile') continue // a profile is never deleted by the app
    const gone = Object.keys(old).filter((k) => !cur[k])
    if (gone.length) ops.push({ table, type: 'delete', keys: gone, pks: gone.map((k) => k.split('\u0001')) })
  }
  return ops
}
