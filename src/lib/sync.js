/* Local-first sync between the browser copy (localStorage, instant) and Supabase (the database, shared across devices).
 *
 *  - Every change is written to localStorage immediately, so the UI never waits for the network.
 *  - The core fires "pm:commit"; shortly after, we diff the current rows against what the server last confirmed
 *    (the "synced" snapshot) and send only the differences (upsert changed rows, delete removed ones).
 *  - On sign-in we pull the account from the server. If this browser has unsent changes we push them first.
 *  - If the network fails we keep the changes (a "dirty" flag survives reloads) and retry with a growing delay.
 *  - Conflict rule: last write wins per account; edits made while a pull is in flight are kept and pushed.
 */
import { TABLES, diffRows, fromRows, snapshotOf, toRows } from './cloudMap.js'
import { supabase } from './supabase.js'
import { PM } from './pmCore.js'

const kSynced = (u) => `pm:v1:synced:${u}`
const kDirty = (u) => `pm:v1:dirty:${u}`
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const permanent = (e) => /^(22|23)/.test(String(e?.code || '')) // data / constraint errors will not fix themselves

export function createSync({ client, pm, storage = localStorage, win = window, debounceMs = 700, retryBaseMs = 4000 }) {
  let uid = null, synced = {}, dirty = false, version = 0
  let timer = null, retryTimer = null, retries = 0, lastPull = 0, lastError = ''
  let status = 'idle'
  let chain = Promise.resolve()
  const subs = new Set()

  const set = (s) => {
    if (s !== status) { status = s; subs.forEach((f) => f()) }
  }
  const serial = (fn) => {
    const p = chain.then(fn)
    chain = p.catch(() => {})
    return p
  }
  const persist = () => {
    if (!uid) return
    try {
      storage.setItem(kSynced(uid), JSON.stringify(synced))
      if (dirty) storage.setItem(kDirty(uid), '1'); else storage.removeItem(kDirty(uid))
    } catch { /* storage full: the next push still works from memory */ }
  }
  const rowsNow = () => toRows(pm.db(), pm.user())

  async function runOp(op) {
    const def = TABLES[op.table]
    if (op.type === 'upsert') {
      for (const part of chunk(op.rows, 200)) {
        const { error } = await client.from(def.name).upsert(part, { onConflict: def.conflict })
        if (error) throw error
      }
      synced[op.table] = { ...(synced[op.table] || {}), ...op.entries }
    } else {
      const col = def.pk[0]
      if (col === 'id') {
        for (const part of chunk(op.pks.map((p) => p[0]), 100)) {
          const { error } = await client.from(def.name).delete().eq('user_id', uid).in('id', part)
          if (error) throw error
        }
      } else {
        for (const [name] of op.pks) {
          const { error } = await client.from(def.name).delete().eq('user_id', uid).eq(col, name)
          if (error) throw error
        }
      }
      for (const k of op.keys) delete synced[op.table][k]
    }
    persist()
  }

  /** Sends every difference to the server; repeats if the user edited again meanwhile. */
  async function push() {
    for (let guard = 0; guard < 5; guard++) {
      const mine = version
      const ops = diffRows(synced, rowsNow())
      for (const op of ops) await runOp(op)
      if (version === mine) { dirty = false; persist(); return }
    }
  }

  async function pull() {
    const mine = version
    const id = uid
    const entries = await Promise.all(Object.entries(TABLES).map(async ([key, def]) => {
      const { data, error } = await client.from(def.name).select('*').eq(def.owner, id)
      if (error) throw error
      return [key, data || []]
    }))
    if (uid !== id) return
    const rows = Object.fromEntries(entries)
    if (version !== mine) { schedule(0); return } // the user edited while we were fetching: keep their edit and push it
    const isNew = rows.categories.length === 0 // a brand-new account has nothing on the server yet
    const db = fromRows(rows, pm.blank())
    pm.replaceDb(db)
    synced = isNew ? {} : snapshotOf(toRows(db, pm.user()))
    dirty = isNew
    persist()
    lastPull = Date.now()
    if (isNew) schedule(0)
  }

  const cycle = async () => { // send our unsent changes (if any), then fetch the latest from the server
    set('syncing')
    if (dirty) await push()
    await pull()
    retries = 0; lastError = ''
    set('synced')
  }
  const pushCycle = async () => {
    set('syncing')
    await push()
    retries = 0; lastError = ''
    set('synced')
  }

  function fail(e) {
    lastError = String(e?.message || e || 'Sync failed')
    if (permanent(e)) { set('error'); return }
    set(win.navigator && win.navigator.onLine === false ? 'offline' : 'error')
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => serial(cycle).catch(fail), Math.min(60000, retryBaseMs * 2 ** retries++))
  }

  function schedule(ms = debounceMs) {
    clearTimeout(timer)
    timer = setTimeout(() => serial(pushCycle).catch(fail), ms)
  }

  const onCommit = () => { version++; dirty = true; persist(); schedule() }
  const onOnline = () => { if (uid) serial(cycle).catch(fail) }
  const onOffline = () => { if (uid) set('offline') }
  const onVisible = () => {
    if (uid && win.document.visibilityState === 'visible' && !dirty && Date.now() - lastPull > 30000) serial(pull).catch(() => {})
  }
  const listen = (on) => {
    const f = on ? 'addEventListener' : 'removeEventListener'
    win[f]('pm:commit', onCommit); win[f]('online', onOnline); win[f]('offline', onOffline); win.document[f]('visibilitychange', onVisible)
  }

  return {
    /** Resolves when the screen can be shown: at once if this browser already has the account, else after the first pull. */
    async start(id) {
      this.stop()
      uid = id; version = 0; retries = 0
      try { synced = JSON.parse(storage.getItem(kSynced(id)) || '{}') } catch { synced = {} }
      dirty = storage.getItem(kDirty(id)) === '1'
      listen(true)
      if (pm.hasLocal(id)) {
        serial(cycle).catch(fail)
        return
      }
      set('syncing')
      try { await serial(pull); set('synced') } catch (e) { fail(e); throw e }
    },
    stop() {
      listen(false)
      clearTimeout(timer); clearTimeout(retryTimer)
      uid = null; synced = {}; dirty = false
      set('idle')
    },
    /** Tell the engine something changed that the core does not know about (e.g. the profile name). */
    touch() { if (uid) onCommit() },
    retry() { if (uid) serial(cycle).catch(fail) },
    /** Best-effort: send pending changes now (used before sign-out). Returns true when nothing is left unsent. */
    async flush(timeoutMs = 4000) {
      if (!uid || !dirty) return true
      clearTimeout(timer)
      await Promise.race([serial(pushCycle).catch(fail), sleep(timeoutMs)])
      return !dirty
    },
    isDirty: () => dirty,
    clearLocal(id) {
      try { storage.removeItem(kSynced(id)); storage.removeItem(kDirty(id)) } catch { /* ignore */ }
      pm.clearLocal(id)
    },
    getStatus: () => status,
    getError: () => lastError,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn) },
  }
}

export const sync = createSync({ client: supabase, pm: PM })
