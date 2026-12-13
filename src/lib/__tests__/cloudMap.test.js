import { describe, expect, it } from 'vitest'
import { PM } from '../pmCore.js'
import { diffRows, fromRows, snapshotOf, toRows } from '../cloudMap.js'

const user = { id: 'u1', name: 'Neha', accountType: 'Student account' }

function sample() {
  const d = PM.blank()
  d.budget = 8000
  d.settings = { currency: 'USD', budgetCycle: 'weekly', onboarded: true }
  d.catBudgets = { Food: 2500 }
  d.transactions = [
    { id: 't1', date: '2026-12-01', type: 'Expense', category: 'Food', amount: 120.5, description: 'Lunch', account: 'UPI' },
    { id: 't2', date: '2026-12-02', type: 'Expense', category: 'Others', amount: 40, description: 'Split: Cab', account: 'UPI', splitId: 's1' },
    { id: 't3', date: '2026-12-03', type: 'Expense', category: 'Subscription', amount: 199, description: 'Netflix', account: 'Autopay', billId: 'b1' },
  ]
  d.goals = [{ id: 'g1', name: 'Laptop', saved: 100, target: 1000, emoji: '💻' }]
  d.pools = [{ id: 'p1', name: 'Trip', saved: 50, target: 500, emoji: '✈️' }]
  d.bills = [{ id: 'b1', name: 'Netflix', amount: 199, day: 25, auto: true, icon: '▣', paidMonth: '2026-12' }, { id: 'b2', name: 'Wifi', amount: 500, day: 3, auto: false, icon: '▣' }]
  d.recurring = [{ id: 'r1', type: 'Income', category: 'Income', amount: 3000, description: 'Allowance', account: 'Bank', freq: 'monthly', day: 1, next: '2027-01-01' }]
  d.people = ['You', 'Rahul', 'Aman']
  d.splits = [{ id: 's1', date: '2026-12-02', name: 'Cab', total: 80, paidBy: 'You', shares: { You: 40, Rahul: 40 }, paid: { Rahul: '2026-12-05' } }]
  return d
}

describe('record <-> rows', () => {
  it('round-trips every kind of data without loss', () => {
    const d = sample()
    const back = fromRows(toRows(d, user), PM.blank())
    expect(back.budget).toBe(8000)
    expect(back.settings).toMatchObject({ currency: 'USD', budgetCycle: 'weekly', onboarded: true })
    expect(back.catBudgets).toEqual({ Food: 2500 })
    expect(back.categories).toEqual(d.categories)
    expect(back.transactions).toEqual(d.transactions)
    expect(back.goals).toEqual(d.goals)
    expect(back.pools).toEqual(d.pools)
    expect(back.bills).toEqual(d.bills)
    expect(back.recurring).toEqual(d.recurring)
    expect(back.people).toEqual(['You', 'Rahul', 'Aman'])
    expect(back.splits).toEqual(d.splits)
  })
  it('is stable: converting twice gives identical rows (no phantom changes)', () => {
    const rows = toRows(sample(), user)
    expect(toRows(fromRows(rows, PM.blank()), user)).toEqual(rows)
  })
  it('a brand-new account keeps the default categories', () => {
    const d = fromRows({ profile: [], categories: [] }, PM.blank())
    expect(d.categories.map((c) => c.name)).toContain('Others')
  })
  it('clamps values to the database limits', () => {
    const d = sample()
    d.transactions[0].description = 'x'.repeat(200)
    expect(toRows(d, { ...user, name: 'n'.repeat(300), accountType: 'Weird' }).transactions[0].description).toHaveLength(80)
    expect(toRows(d, { ...user, name: 'n'.repeat(300), accountType: 'Weird' }).profile[0]).toMatchObject({ account_type: 'Student account' })
  })
})

describe('diffRows', () => {
  it('finds nothing to do when nothing changed', () => {
    const rows = toRows(sample(), user)
    expect(diffRows(snapshotOf(rows), rows)).toEqual([])
  })
  it('upserts only what changed and deletes what disappeared', () => {
    const d = sample()
    const snap = snapshotOf(toRows(d, user))
    d.transactions[0].amount = 99
    d.transactions.push({ id: 't9', date: '2026-12-09', type: 'Income', category: 'Income', amount: 5, description: 'Gift', account: 'Cash' })
    d.bills = d.bills.filter((b) => b.id !== 'b2')
    d.people = d.people.filter((p) => p !== 'Aman')
    const ops = diffRows(snap, toRows(d, user))
    const up = ops.find((o) => o.table === 'transactions' && o.type === 'upsert')
    expect(up.rows.map((r) => r.id).sort()).toEqual(['t1', 't9'])
    expect(ops.find((o) => o.table === 'bills' && o.type === 'delete').pks).toEqual([['b2']])
    expect(ops.find((o) => o.table === 'people' && o.type === 'delete').pks).toEqual([['Aman']])
    expect(ops.some((o) => o.table === 'goals')).toBe(false)
  })
  it('never deletes the profile row', () => {
    const rows = toRows(sample(), user)
    expect(diffRows(snapshotOf(rows), { ...rows, profile: [] }).some((o) => o.table === 'profile')).toBe(false)
  })
})
