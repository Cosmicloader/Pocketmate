import { beforeEach, describe, expect, it } from 'vitest'
import { PM } from '../pmCore.js'

const D = PM.addDays, T = PM.today

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  // Sign-in is handled by Supabase (lib/auth.js); the core only needs to know who is signed in.
  PM.setUser({ id: `u${Math.random().toString(36).slice(2)}`, name: 'Test User', email: 'test@x.com', accountType: 'Student account' })
})

const tx = (o = {}) => PM.addTx({ type: 'Expense', category: 'Food', amount: 100, date: T(), description: 'Lunch', account: 'Cash', ...o })

describe('transactions', () => {
  it('validates amount, date and category', () => {
    expect(() => tx({ amount: 0 })).toThrow(/greater than 0/)
    expect(() => tx({ date: D(T(), 3) })).toThrow(/future/)
    expect(() => tx({ category: 'Nope' })).toThrow(/category/)
  })
  it('rounds to 2 decimals and totals correctly', () => {
    tx({ amount: '10.005' })
    tx({ type: 'Income', amount: 500, description: 'Pocket money' })
    const st = PM.stats('yearly')
    expect(st.income).toBe(500)
    expect(st.expense).toBeCloseTo(10.01, 2)
  })
  it('delete returns the record so it can be restored (undo)', () => {
    const t = tx()
    const gone = PM.delTx(t.id)
    expect(PM.db().transactions).toHaveLength(0)
    PM.restoreTx(gone)
    expect(PM.db().transactions).toHaveLength(1)
  })
})

describe('bills and integrity', () => {
  it('deleting a manual bill payment marks the bill unpaid again', () => {
    PM.addBill({ name: 'Wifi', amount: 500, day: 1, auto: false })
    const b = PM.db().bills[0]
    PM.payBill(b.id)
    expect(PM.db().bills[0].paidMonth).toBe(T().slice(0, 7))
    PM.delTx(PM.db().transactions.find((t) => t.billId === b.id).id)
    expect(PM.db().bills[0].paidMonth).toBeUndefined()
  })
  it('split-generated expenses cannot be edited or deleted directly', () => {
    PM.saveSplit({ name: 'Pizza', total: 300, paidBy: 'You', shares: { You: 150, Rahul: 150 } })
    const t = PM.db().transactions[0]
    expect(() => PM.delTx(t.id)).toThrow(/split/)
    expect(() => PM.updateTx(t.id, { type: 'Expense', category: 'Others', amount: 1, date: T() })).toThrow(/split/)
  })
})

describe('splits', () => {
  it('splitEqual always adds up to the exact total', () => {
    const s = PM.splitEqual(100, ['a', 'b', 'c'])
    expect(Math.round(Object.values(s).reduce((x, y) => x + y, 0) * 100)).toBe(10000)
  })
  it('tracks who owes whom and settles per person', () => {
    const rec = PM.saveSplit({ name: 'Cab', total: 300, paidBy: 'You', shares: { You: 100, Rahul: 100, Aman: 100 } })
    expect(PM.balances()).toMatchObject({ Rahul: 100, Aman: 100 })
    PM.setPaid(rec.id, 'Rahul', true)
    expect(PM.balances().Rahul).toBe(0)
    expect(PM.splitInfo(PM.db().splits[0]).status).toBe('partial')
    PM.setAllPaid(rec.id, true)
    expect(PM.splitTotals().pending).toBe(0)
  })
  it('refuses to remove a friend who is in a split', () => {
    PM.saveSplit({ name: 'Cab', total: 200, paidBy: 'You', shares: { You: 100, Rahul: 100 } })
    expect(() => PM.removePerson('Rahul')).toThrow(/split/)
    PM.addPerson('Zed')
    PM.removePerson('Zed')
    expect(PM.db().people).not.toContain('Zed')
  })
})

describe('budgets, limits and insights', () => {
  it('computes safe-to-spend from the budget left and days remaining', () => {
    expect(PM.safeToSpend()).toBeNull()
    PM.setBudget(3000)
    tx({ amount: 1000 })
    const s = PM.safeToSpend()
    expect(s.left).toBe(2000)
    expect(s.perDay).toBeCloseTo(2000 / s.daysLeft, 5)
  })
  it('tracks category limits and removes them with the category', () => {
    PM.setCategoryBudget('Food', 500)
    tx({ amount: 450 })
    expect(PM.catBudgetStatus('Food').pct).toBeCloseTo(0.9)
    PM.removeCategory('Food')
    expect(PM.db().catBudgets.Food).toBeUndefined()
  })
  it('warns when a category passes its limit', () => {
    PM.setCategoryBudget('Food', 100)
    tx({ amount: 150 })
    expect(PM.insights().some((i) => /over its/.test(i.text))).toBe(true)
  })
})

describe('savings', () => {
  it('top-up, withdraw and edit with validation', () => {
    PM.addSaving('goals', 'Laptop', 1000)
    const id = PM.db().goals[0].id
    PM.topUpSaving('goals', id, 400)
    expect(() => PM.withdrawSaving('goals', id, 500)).toThrow(/Only/)
    PM.withdrawSaving('goals', id, 150)
    expect(PM.db().goals[0].saved).toBe(250)
    PM.editSaving('goals', id, { name: 'MacBook', target: 2000 })
    expect(PM.db().goals[0]).toMatchObject({ name: 'MacBook', target: 2000 })
  })
})

describe('recurring transactions', () => {
  it('catches up every missed occurrence once and schedules the next', () => {
    PM.addRecurring({ type: 'Income', category: 'Income', amount: 5000, description: 'Allowance', freq: 'monthly', start: D(T(), -70), account: 'Bank' })
    const n = PM.db().transactions.filter((t) => t.recurringId).length
    expect(n).toBeGreaterThanOrEqual(3)
    expect(PM.db().recurring[0].next > T()).toBe(true)
    expect(PM.processRecurring()).toBe(0) // nothing is posted twice
  })
})

describe('backup, restore and CSV', () => {
  it('round-trips a full backup', () => {
    tx({ description: 'Chai' })
    PM.addSaving('goals', 'Trip', 900)
    const file = PM.exportAll()
    PM.resetData()
    expect(PM.db().transactions).toHaveLength(0)
    PM.importAll(file)
    expect(PM.db().transactions[0].description).toBe('Chai')
    expect(PM.db().goals[0].name).toBe('Trip')
  })
  it('rejects files that are not PocketMate backups', () => {
    expect(() => PM.importAll('not json')).toThrow(/JSON/)
    expect(() => PM.importAll('{"a":1}')).toThrow(/not a PocketMate/)
  })
  it('CSV export re-imports, skips duplicates and bad rows', () => {
    tx({ description: '=cmd()', amount: 20 })
    tx({ description: 'Tea, large', amount: 30 })
    const csv = PM.csv()
    expect(csv).toContain("'=cmd()") // formula injection is neutralised on export
    PM.resetData()
    expect(PM.importCsv(csv)).toEqual({ added: 2, skipped: 0 })
    expect(PM.db().transactions.map((t) => t.description).sort()).toEqual(['=cmd()', 'Tea, large'])
    expect(PM.importCsv(csv + '\n2026-01-01,Food,Bad,Expense,-5,Cash')).toEqual({ added: 0, skipped: 3 })
    expect(() => PM.importCsv('foo,bar\n1,2')).toThrow(/Date and Amount/)
  })
})

describe('per-user local copy', () => {
  it('keeps each user separate and reports whether a local copy exists', () => {
    const a = PM.user().id
    tx({ description: 'Mine' })
    expect(PM.hasLocal(a)).toBe(true)
    PM.setUser({ id: 'someone-else', name: 'B', email: 'b@x.com' })
    expect(PM.db().transactions).toHaveLength(0)
    PM.setUser({ id: a, name: 'Test User', email: 'test@x.com' })
    expect(PM.db().transactions[0].description).toBe('Mine')
    PM.clearLocal(a)
    expect(PM.hasLocal(a)).toBe(false)
  })
  it('replaceDb swaps the record without announcing a user change', () => {
    let commits = 0
    const f = () => commits++
    window.addEventListener('pm:commit', f)
    PM.replaceDb({ ...PM.blank(), budget: 777 })
    expect(PM.db().budget).toBe(777)
    expect(commits).toBe(0)
    tx()
    expect(commits).toBe(1)
    window.removeEventListener('pm:commit', f)
  })
})
