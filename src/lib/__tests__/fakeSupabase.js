/** A tiny in-memory stand-in for the Supabase client: just the calls lib/sync.js makes. */
export function createFakeClient() {
  const tables = {}
  const stats = { upserts: 0, deletes: 0, selects: 0 }
  const fail = { next: null } // set fail.next = { message, code } to make the next call return an error
  const rows = (t) => (tables[t] ||= [])
  const same = (r, filters) => filters.every(([c, op, v]) => (op === 'eq' ? r[c] === v : v.includes(r[c])))

  const from = (table) => {
    const q = { op: null, filters: [], payload: null, opts: null }
    const b = {
      select() { q.op = 'select'; return b },
      upsert(payload, opts) { q.op = 'upsert'; q.payload = payload; q.opts = opts; return b },
      delete() { q.op = 'delete'; return b },
      eq(c, v) { q.filters.push([c, 'eq', v]); return b },
      in(c, v) { q.filters.push([c, 'in', v]); return b },
      then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject) },
    }
    function run() {
      if (fail.next) { const error = fail.next; fail.next = null; return { data: null, error } }
      if (q.op === 'select') { stats.selects++; return { data: rows(table).filter((r) => same(r, q.filters)).map((r) => ({ ...r })), error: null } }
      if (q.op === 'upsert') {
        stats.upserts++
        const keys = q.opts.onConflict.split(',')
        for (const r of q.payload) {
          const i = rows(table).findIndex((x) => keys.every((k) => x[k] === r[k]))
          if (i >= 0) rows(table)[i] = { ...rows(table)[i], ...r }; else rows(table).push({ ...r })
        }
        return { data: null, error: null }
      }
      stats.deletes++
      tables[table] = rows(table).filter((r) => !same(r, q.filters))
      return { data: null, error: null }
    }
    return b
  }
  return { from, tables, stats, fail }
}
