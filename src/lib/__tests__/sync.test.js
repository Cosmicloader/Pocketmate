import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PM } from '../pmCore.js'
import { createSync } from '../sync.js'
import { createFakeClient } from './fakeSupabase.js'

const user = { id: 'u1', name: 'Neha', email: 'n@x.com', accountType: 'Student account' }
let client, sync

const make = () => createSync({ client, pm: PM, debounceMs: 5, retryBaseMs: 20 })
const settle = (ms = 60) => new Promise((r) => setTimeout(r, ms))
const tx = (o = {}) => PM.addTx({ type: 'Expense', category: 'Food', amount: 50, date: PM.today(), description: 'Chai', account: 'Cash', ...o })

beforeEach(() => {
  localStorage.clear()
  client = createFakeClient()
  PM.setUser(user)
  sync = make()
})
afterEach(() => sync.stop())

describe('first sign-in on a new account', () => {
  it('uploads the default categories and profile', async () => {
    await sync.start(user.id)
    await settle()
    expect(client.tables.categories.map((c) => c.name)).toContain('Others')
    expect(client.tables.profiles[0]).toMatchObject({ id: 'u1', name: 'Neha', currency: 'INR' })
    expect(sync.getStatus()).toBe('synced')
  })
})

describe('saving changes', () => {
  it('sends a new transaction, then an edit, then a delete', async () => {
    await sync.start(user.id); await settle()
    const t = tx()
    await settle()
    expect(client.tables.transactions).toHaveLength(1)
    expect(client.tables.transactions[0]).toMatchObject({ user_id: 'u1', id: t.id, amount: 50, description: 'Chai' })
    PM.updateTx(t.id, { type: 'Expense', category: 'Food', amount: 75, date: PM.today(), description: 'Chai', account: 'Cash' })
    await settle()
    expect(client.tables.transactions[0].amount).toBe(75)
    PM.delTx(t.id)
    await settle()
    expect(client.tables.transactions).toHaveLength(0)
  })
  it('batches rapid edits into a single request', async () => {
    await sync.start(user.id); await settle()
    const before = client.stats.upserts
    tx({ description: 'a' }); tx({ description: 'b' }); tx({ description: 'c' })
    await settle()
    expect(client.tables.transactions).toHaveLength(3)
    expect(client.stats.upserts - before).toBeLessThanOrEqual(2) // the transactions request, plus at most one more table
  })
  it('keeps changes and retries after a network failure', async () => {
    await sync.start(user.id); await settle()
    client.fail.next = { message: 'Failed to fetch' }
    tx()
    await settle(15)
    expect(['offline', 'error']).toContain(sync.getStatus())
    expect(sync.isDirty()).toBe(true)
    await settle(120)
    expect(client.tables.transactions).toHaveLength(1)
    expect(sync.isDirty()).toBe(false)
    expect(sync.getStatus()).toBe('synced')
  })
  it('stops retrying on a constraint error and reports it', async () => {
    await sync.start(user.id); await settle()
    client.fail.next = { message: 'violates check constraint', code: '23514' }
    tx()
    await settle(100)
    expect(sync.getStatus()).toBe('error')
    expect(sync.getError()).toMatch(/constraint/)
  })
})

describe('signing in on another device', () => {
  it('downloads the account before showing the app', async () => {
    await sync.start(user.id); await settle()
    tx({ description: 'From phone' })
    PM.setBudget(4321)
    await settle()
    sync.stop()
    PM.clearLocal(user.id); localStorage.clear() // a different browser: nothing stored locally
    PM.setUser(null); PM.setUser(user)
    const other = make()
    await other.start(user.id)
    expect(PM.db().transactions[0].description).toBe('From phone')
    expect(PM.db().budget).toBe(4321)
    other.stop()
  })
  it('pushes unsent changes before pulling, so nothing is lost', async () => {
    await sync.start(user.id); await settle()
    client.fail.next = { message: 'Failed to fetch' }
    tx({ description: 'Offline edit' })
    await settle(15)
    sync.stop() // the tab closes while the change is still unsent
    const again = make()
    await again.start(user.id)
    await settle(80)
    expect(client.tables.transactions.map((t) => t.description)).toContain('Offline edit')
    expect(PM.db().transactions.map((t) => t.description)).toContain('Offline edit')
    again.stop()
  })
  it('flush() sends pending changes immediately', async () => {
    await sync.start(user.id); await settle()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    tx({ description: 'Last second' })
    vi.useRealTimers()
    expect(await sync.flush()).toBe(true)
    expect(client.tables.transactions.map((t) => t.description)).toContain('Last second')
  })
})
