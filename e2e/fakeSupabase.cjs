/* A small in-memory imitation of Supabase (Auth + PostgREST), served through Playwright request interception.
 * It lets the browser test exercise sign-up, sign-in, sync, delete-account, etc. without a network or a real project.
 * It mirrors the real service's behaviour where the app depends on it (JWT-style tokens, row ownership, upsert/delete filters).
 * It is NOT a substitute for the final check against your real project (see SUPABASE_SETUP.md). */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const PK = { profiles: ['id'], categories: ['user_id', 'name'], transactions: ['user_id', 'id'], savings: ['user_id', 'id'], bills: ['user_id', 'id'], recurring: ['user_id', 'id'], people: ['user_id', 'name'], splits: ['user_id', 'id'], contact_messages: ['id'] }
const OWNER = { profiles: 'id' }

function createFake() {
  const st = { users: [], tables: {}, sessions: {}, offline: false, log: [], resets: [], failNext: 0 }
  const rows = (t) => (st.tables[t] ||= [])
  let n = 0
  const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
  const now = () => Math.floor(Date.now() / 1000)

  const publicUser = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, created_at: u.created_at, updated_at: u.created_at, user_metadata: u.meta, app_metadata: { provider: 'email' }, identities: [{ id: u.id }] })
  const makeSession = (u) => {
    const exp = now() + 3600
    const access = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email: u.email, role: 'authenticated', aud: 'authenticated', exp })}.sig`
    const refresh = `r_${u.id}_${++n}`
    st.sessions[access] = u.id; st.sessions[refresh] = u.id
    return { access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: refresh, user: publicUser(u) }
  }
  const userFor = (req) => {
    const t = (req.headers()['authorization'] || '').replace(/^Bearer /, '')
    const id = st.sessions[t]
    return id ? st.users.find((u) => u.id === id) : null
  }
  const parseIn = (v) => v.slice(1, -1).match(/"[^"]*"|[^,]+/g).map((x) => x.replace(/^"|"$/g, ''))
  const filtersOf = (url) => [...url.searchParams].filter(([k]) => !['select', 'on_conflict', 'order', 'limit', 'columns'].includes(k)).map(([k, v]) => (v.startsWith('in.') ? [k, 'in', parseIn(v.slice(3))] : [k, 'eq', v.replace(/^eq\./, '')]))
  const match = (r, fs) => fs.every(([c, op, v]) => (op === 'eq' ? String(r[c]) === v : v.includes(String(r[c]))))

  async function handle(route) {
    const req = route.request(), url = new URL(req.url()), path = url.pathname, method = req.method()
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
    const send = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: body === undefined ? '' : JSON.stringify(body) })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (st.offline || st.failNext > 0) { if (st.failNext > 0) st.failNext--; return route.abort('internetdisconnected') }
    const body = req.postData() ? JSON.parse(req.postData()) : null
    st.log.push(`${method} ${path}${url.search}`)

    // ---------- Auth ----------
    if (path === '/auth/v1/signup') {
      if (st.users.some((u) => u.email === body.email)) return send(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' })
      const u = { id: uuid(), email: body.email, password: body.password, meta: body.data || {}, created_at: new Date().toISOString() }
      st.users.push(u)
      if (!rows('profiles').some((p) => p.id === u.id)) rows('profiles').push({ id: u.id, name: u.meta.name || '', account_type: u.meta.account_type || 'Student account', currency: 'INR', budget_cycle: 'monthly', budget: 0, onboarded: false })
      return send(200, makeSession(u))
    }
    if (path === '/auth/v1/token') {
      const grant = url.searchParams.get('grant_type')
      if (grant === 'password') {
        const u = st.users.find((x) => x.email === body.email && x.password === body.password)
        return u ? send(200, makeSession(u)) : send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      }
      const id = st.sessions[body.refresh_token], u = st.users.find((x) => x.id === id)
      return u ? send(200, makeSession(u)) : send(400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' })
    }
    if (path === '/auth/v1/user') {
      const u = userFor(req)
      if (!u) return send(401, { code: 401, msg: 'invalid JWT' })
      if (method === 'PUT') {
        if (body.password) u.password = body.password
        if (body.data) u.meta = { ...u.meta, ...body.data }
        if (body.email) u.pendingEmail = body.email
      }
      return send(200, publicUser(u))
    }
    if (path === '/auth/v1/logout') return route.fulfill({ status: 204, headers: cors })
    if (path === '/auth/v1/recover') { st.resets.push({ email: body.email, redirect: url.searchParams.get('redirect_to') }); return send(200, {}) }

    // ---------- REST (needs a signed-in user, like row-level security) ----------
    if (path.startsWith('/rest/v1/')) {
      const name = path.replace('/rest/v1/', '')
      const u = userFor(req)
      if (name === 'rpc/delete_my_account') {
        if (!u) return send(401, { message: 'JWT required' })
        st.users = st.users.filter((x) => x.id !== u.id)
        for (const t of Object.keys(st.tables)) st.tables[t] = st.tables[t].filter((r) => (r.user_id || r.id) !== u.id)
        return route.fulfill({ status: 204, headers: cors })
      }
      if (name === 'contact_messages' && method === 'POST') {
        const r = { id: uuid(), user_id: u ? u.id : null, created_at: new Date().toISOString(), ...body }
        if (!r.message || !r.name) return send(400, { code: '23514', message: 'violates check constraint' })
        rows(name).push(r)
        return route.fulfill({ status: 201, headers: cors })
      }
      if (!u) return send(401, { code: '42501', message: 'permission denied' })
      const owner = OWNER[name] || 'user_id'
      if (method === 'GET') return send(200, rows(name).filter((r) => r[owner] === u.id && match(r, filtersOf(url))))
      if (method === 'POST') {
        const keys = (url.searchParams.get('on_conflict') || PK[name].join(',')).split(',')
        for (const r of body) {
          if (r[owner] !== u.id) return send(403, { code: '42501', message: 'new row violates row-level security policy' })
          const i = rows(name).findIndex((x) => keys.every((k) => x[k] === r[k]))
          if (i >= 0) rows(name)[i] = { ...rows(name)[i], ...r }; else rows(name).push({ ...r })
        }
        return route.fulfill({ status: 201, headers: cors })
      }
      if (method === 'DELETE') {
        const fs = filtersOf(url)
        st.tables[name] = rows(name).filter((r) => !(r[owner] === u.id && match(r, fs)))
        return route.fulfill({ status: 204, headers: cors })
      }
    }
    return send(404, { message: `fake supabase: no route for ${method} ${path}` })
  }
  return { state: st, handle, install: (ctx) => ctx.route(/supabase\.co/, handle), rows }
}
module.exports = { createFake }
