import { describe, expect, it } from 'vitest'
import { parseQuick, suggestCategory } from '../quickAdd.js'
import { parseCsv } from '../csv.js'

const categories = ['Food', 'Education', 'Transport', 'Entertainment', 'Subscription', 'Health', 'Others'].map((name) => ({ name }))
const now = new Date(2026, 11, 12) // Sat 12 Dec 2026
const run = (t, transactions = []) => parseQuick(t, { categories, transactions, now })

describe('parseQuick', () => {
  it('reads amount, account, category and date from a sentence', () => {
    expect(run('coffee 120 upi yesterday')).toMatchObject({ type: 'Expense', amount: 120, account: 'UPI', category: 'Food', date: '2026-12-11', description: 'Coffee' })
  })
  it('understands k suffix, rupee sign and weekdays', () => {
    expect(run('stipend ₹5k bank')).toMatchObject({ type: 'Income', amount: 5000, account: 'Bank', category: 'Income' })
    expect(run('metro 40 on monday')).toMatchObject({ date: '2026-12-07', category: 'Transport' })
    expect(run('books 2 days ago 450')).toMatchObject({ date: '2026-12-10', amount: 450, category: 'Education' })
  })
  it('falls back to Others and Cash, and reports a missing amount', () => {
    expect(run('mystery 75')).toMatchObject({ category: 'Others', account: 'Cash' })
    expect(run('just words').error).toBeTruthy()
    expect(run('   ').error).toBeTruthy()
  })
  it('handles thousands separators', () => {
    expect(run('laptop bag 1,250.50 card').amount).toBe(1250.5)
  })
})

describe('suggestCategory', () => {
  it('prefers the user history over built-in keywords', () => {
    const history = [{ type: 'Expense', category: 'Entertainment', description: 'Pizza night' }]
    expect(suggestCategory('pizza', categories, history)).toBe('Entertainment')
    expect(suggestCategory('pizza', categories, [])).toBe('Food')
  })
  it('returns null when nothing matches', () => {
    expect(suggestCategory('zzz', categories, [])).toBeNull()
  })
})

describe('parseCsv', () => {
  it('handles quotes, commas and newlines inside cells', () => {
    expect(parseCsv('a,b\n"x, y","he said ""hi"""\n"line1\nline2",z\n')).toEqual([['a', 'b'], ['x, y', 'he said "hi"'], ['line1\nline2', 'z']])
  })
  it('ignores blank lines and a BOM', () => {
    expect(parseCsv('\uFEFFa,b\r\n\r\n1,2\r\n')).toEqual([['a', 'b'], ['1', '2']])
  })
})
