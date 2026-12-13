import { describe, it, expect } from 'vitest'
import { demoRecord } from '../../../scripts/demoData.mjs'
import { toRows } from '../cloudMap.js'

describe('demo data', () => {
  const now = new Date(2026, 0, 2)
  const d = demoRecord(now)
  const rows = toRows(d, { id: 'u', name: 'Demo' })
  it('has unique ids and no future transactions', () => {
    expect(new Set(rows.transactions.map((t) => t.id)).size).toBe(rows.transactions.length)
    expect(rows.transactions.every((t) => t.date <= '2026-01-02')).toBe(true)
  })
  it('has splits whose shares add up', () => {
    for (const s of d.splits) expect(Object.values(s.shares).reduce((a, b) => a + b, 0)).toBe(s.total)
  })
})
