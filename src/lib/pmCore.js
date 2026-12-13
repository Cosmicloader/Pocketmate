/* PocketMate core (ES module): auth, sessions, per-user store, calculations. Local "backend" (localStorage) behind a clean API
 so every function can later be swapped for a fetch() call. */
import { cleanPhone } from './phone.js';
import { parseCsv } from './csv.js';
const DAY = 864e5, SYM = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
const K = { data: (i) => 'pm:v1:data:' + i };
const rd = (s, k, d) => { try { const v = JSON.parse(s.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const wr = (s, k, v) => s.setItem(k, JSON.stringify(v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CATS = [['Food', '🍔'], ['Education', '🎓'], ['Transport', '🚌'], ['Entertainment', '🎬'], ['Subscription', '💳'], ['Health', '❤️'], ['Others', '🏷️']];
const blank = () => ({ budget: 0, categories: CATS.map(([name, emoji]) => ({ name, emoji })), transactions: [], goals: [], pools: [], people: ['You'], splits: [], settlements: [], bills: [], messages: [], recurring: [], catBudgets: {}, settings: { currency: 'INR', budgetCycle: 'monthly', onboarded: false } });

/* ---------- current user + per-user store ----------
   Sign-in itself lives in lib/auth.js (Supabase). This core only needs to know WHO is signed in (setUser) so it can keep
   that person's record in memory and in localStorage (the instant, offline copy that lib/sync.js mirrors to the database). */
let _db = null, _user = null;
const session = () => (_user ? { uid: _user.id } : null);
const user = () => _user;
function setUser(u) { if ((_user && _user.id) !== (u && u.id)) _db = null; _user = u || null; }
const hasLocal = (id) => localStorage.getItem(K.data(id)) != null;
function clearLocal(id) { try { localStorage.removeItem(K.data(id)); } catch (e) { /* ignore */ } if (_user && _user.id === id) _db = null; }
function db() {
  if (!_db) { const s = session(); if (!s) return null; _db = rd(localStorage, K.data(s.uid), null) || blank(); if (migrate(_db)) save(); }
  return _db;
}
function save() {
  const s = session(); if (!s || !_db) return;
  try { wr(localStorage, K.data(s.uid), _db); } catch (e) { window.dispatchEvent(new CustomEvent('pm:error', { detail: 'Storage is full or blocked. Download a backup in Settings and free some space.' })); }
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { // another tab changed this user's local copy
    if (e.key && e.key.indexOf('pm:v1:data:') === 0) { _db = null; window.dispatchEvent(new Event('pm:data')); }
  });
}
const onData = (fn) => window.addEventListener('pm:data', fn);
const commit = () => { save(); window.dispatchEvent(new Event('pm:data')); window.dispatchEvent(new Event('pm:commit')); };
function replaceDb(d) { migrate(d); _db = d; save(); window.dispatchEvent(new Event('pm:data')); } // used by sync (not a user change)
function resetData() { _db = blank(); commit(); }

/* ---------- formatting ---------- */
const cur = () => ((db() || {}).settings || {}).currency || 'INR';
function money(v, sign) {
  const c = cur(), n = Math.abs(v).toLocaleString(c === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: Number.isInteger(+v) ? 0 : 2, maximumFractionDigits: 2 });
  return (v < 0 ? '-' : sign && v > 0 ? '+' : '') + SYM[c] + n;
}
const kfmt = (v) => (v >= 1000 ? +(v / 1000).toFixed(1) + 'k' : String(Math.round(v)));
const fdate = (s, y) => parse(s).toLocaleDateString('en-IN', y ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: '2-digit', month: 'short' });
const emoji = (c) => { const x = (db().categories.find((k) => k.name === c) || {}).emoji; return x || (c === 'Income' ? '💵' : '🏷️'); };

/* ---------- transactions ---------- */
function validTx(o) {
  const d = db(), a = Math.round(Number(o.amount) * 100) / 100;
  if (!(a > 0) || a > 1e8) throw new Error('Enter an amount greater than 0.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date) || isNaN(parse(o.date))) throw new Error('Pick a valid date.');
  if (o.date > today()) throw new Error('Date cannot be in the future.');
  if (!['Expense', 'Income'].includes(o.type)) throw new Error('Invalid type.');
  const cat = o.type === 'Income' ? 'Income' : o.category;
  if (cat !== 'Income' && !d.categories.some((c) => c.name === cat)) throw new Error('Pick a category.');
  return { date: o.date, type: o.type, category: cat, amount: a, description: String(o.description || '').trim().slice(0, 80) || (o.type === 'Income' ? 'Income' : 'Expense'), account: o.account || 'Cash' };
}
function addTx(o, extra) { const t = { id: uid(), ...validTx(o), ...(extra || {}) }; db().transactions.push(t); commit(); return t; }
const splitLock = (t) => { if (t.splitId) throw new Error(`This expense came from the split “${((db().splits.find((s) => s.id === t.splitId)) || {}).name || 'split'}”. Edit or delete the split instead.`); };
function updateTx(id, o) { const d = db(), i = d.transactions.findIndex((t) => t.id === id); if (i < 0) throw new Error('Transaction not found.'); splitLock(d.transactions[i]); d.transactions[i] = { ...d.transactions[i], ...validTx(o) }; commit(); }
function delTx(id) { // returns the removed transaction so the UI can offer Undo
  const d = db(), t = d.transactions.find((x) => x.id === id); if (!t) return null; splitLock(t);
  d.transactions = d.transactions.filter((x) => x.id !== id);
  if (t.billId) { const b = d.bills.find((x) => x.id === t.billId); if (b && !b.auto && b.paidMonth === t.date.slice(0, 7)) delete b.paidMonth; } // manual bill shows as unpaid again
  commit(); return t;
}
function restoreTx(t) {
  const d = db(); if (!t || d.transactions.some((x) => x.id === t.id)) return;
  d.transactions.push(t);
  if (t.billId) { const b = d.bills.find((x) => x.id === t.billId); if (b && !b.auto) b.paidMonth = t.date.slice(0, 7); }
  commit();
}
const sorted = () => db().transactions.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1));

/* ---------- periods + analytics ---------- */
function range(cycle, off) {
  off = off || 0; const n = new Date();
  if (cycle === 'weekly') { const d = new Date(n); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + off * 7); const f = iso(d); return { from: f, to: addDays(f, 6) }; }
  if (cycle === 'yearly') { const y = n.getFullYear() + off; return { from: y + '-01-01', to: y + '-12-31' }; }
  return { from: iso(new Date(n.getFullYear(), n.getMonth() + off, 1)), to: iso(new Date(n.getFullYear(), n.getMonth() + off + 1, 0)) };
}
const inR = (x, r) => x.date >= r.from && x.date <= r.to;
const sum = (l, t) => l.filter((x) => x.type === t).reduce((s, x) => s + x.amount, 0);
const delta = (c, p) => (p ? Math.round(((c - p) / Math.abs(p)) * 100) : null);
function byCat(list) {
  const m = {}; list.filter((x) => x.type === 'Expense').forEach((x) => (m[x.category] = (m[x.category] || 0) + x.amount));
  const tot = Object.values(m).reduce((a, b) => a + b, 0);
  return Object.entries(m).map(([name, amount]) => ({ name, amount, pct: tot ? Math.round((amount / tot) * 100) : 0 })).sort((a, b) => b.amount - a.amount);
}
function stats(cycle, off = 0) {
  const d = db(), c = cycle || d.settings.budgetCycle, r = range(c, off), p = range(c, off - 1), l = d.transactions;
  const cu = l.filter((x) => inR(x, r)), pr = l.filter((x) => inR(x, p));
  const income = sum(cu, 'Income'), expense = sum(cu, 'Expense'), pi = sum(pr, 'Income'), pe = sum(pr, 'Expense'), b = d.budget;
  const left = Math.max(0, b - expense), pleft = Math.max(0, b - pe);
  return { cycle: c, range: r, cur: cu, income, expense, savings: income - expense, budget: b, left, usage: b ? expense / b : 0, byCat: byCat(cu),
    d: { income: delta(income, pi), expense: delta(expense, pe), savings: delta(income - expense, pi - pe), left: b ? delta(left, pleft) : null } };
}
function health(st) {
  const d = db(), rate = st.income > 0 ? (st.income - st.expense) / st.income : 0, u = st.usage, has = d.transactions.length > 0;
  const sv = has ? Math.round(Math.max(0, Math.min(1, rate / 0.3)) * 35) : 0;
  const sp = !has ? 0 : Math.round(!st.budget ? 15 : u <= 0.8 ? 30 : u <= 1 ? 30 - ((u - 0.8) / 0.2) * 15 : Math.max(0, 15 - (u - 1) * 50));
  const cf = !has ? 0 : st.income >= st.expense ? 20 : Math.round((20 * st.income) / st.expense);
  const avg = d.goals.length ? d.goals.reduce((s, g) => s + Math.min(1, g.saved / g.target), 0) / d.goals.length : null;
  const gl = !has ? 0 : avg == null ? 7 : Math.round(avg * 15), total = sv + sp + cf + gl;
  return { total, has, label: !has ? 'No data yet' : total >= 80 ? 'Optimal' : total >= 60 ? 'Good' : total >= 40 ? 'Fair' : 'Needs attention',
    factors: [
      { k: 'Savings', pts: sv, max: 35, note: !has ? 'Add income and expenses' : rate >= 0.3 ? 'Strong savings rate' : rate > 0 ? 'Steady growth' : 'Not saving yet', icon: '💰', cls: 'blue-fill' },
      { k: 'Smart Spending', pts: sp, max: 30, note: !st.budget ? 'Set a budget' : u <= 0.8 ? 'Within budget' : u <= 1 ? 'Near your limit' : 'Over budget', icon: '🛍️', cls: 'purple-fill' },
      { k: 'Cash Flow', pts: cf, max: 20, note: !has ? 'No activity' : st.income >= st.expense ? 'Positive balance' : 'Spending exceeds income', icon: '↔', cls: 'cyan-fill' },
      { k: 'Goals', pts: gl, max: 15, note: avg == null ? 'No goals yet' : Math.round(avg * 100) + '% average progress', icon: '🎯', cls: 'orange-fill' }] };
}
function buckets(period, off = 0) {
  const r = range(period, off), l = db().transactions; const b = [];
  if (period === 'weekly') for (let i = 0; i < 7; i++) { const f = addDays(r.from, i); b.push({ label: parse(f).toLocaleDateString('en-IN', { weekday: 'short' }), from: f, to: f }); }
  else if (period === 'yearly') { const y = +r.from.slice(0, 4); for (let m = 0; m < 12; m++) b.push({ label: new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'short' }), from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) }); }
  else { const last = +r.to.slice(8), ym = r.from.slice(0, 8), mon = parse(r.from).toLocaleDateString('en-IN', { month: 'short' }); [1, 8, 15, 22, 29].forEach((s, i) => { if (s > last) return; b.push({ label: s + ' ' + mon, from: ym + pad(s), to: ym + pad(i === 4 ? last : s + 6) }); }); }
  return b.map((x) => { const t = l.filter((y) => inR(y, x)); return { ...x, income: sum(t, 'Income'), expense: sum(t, 'Expense') }; });
}
function pace() { // average monthly net savings over the last 3 months
  const l = db().transactions; let n = 0; for (let m = -2; m <= 0; m++) { const r = range('monthly', m), t = l.filter((x) => inR(x, r)); n += sum(t, 'Income') - sum(t, 'Expense'); } return n / 3;
}

/* ---------- bills ---------- */
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
function dueInfo(b) {
  const n = new Date(); let y = n.getFullYear(), m = n.getMonth();
  if (b.paidMonth === today().slice(0, 7)) { m++; if (m > 11) { m = 0; y++; } }
  const due = iso(new Date(y, m, Math.min(b.day, dim(y, m)))), diff = Math.round((parse(due) - parse(today())) / DAY);
  return { due, diff, text: b.auto ? 'autopay on ' + b.day + (['th', 'st', 'nd', 'rd'][(b.day % 100 > 10 && b.day % 100 < 14) || b.day % 10 > 3 ? 0 : b.day % 10]) : diff < 0 ? 'overdue by ' + -diff + 'd' : diff === 0 ? 'due today' : diff === 1 ? 'due tomorrow' : 'due in ' + diff + ' days' };
}
function payBill(id, date) {
  const d = db(), b = d.bills.find((x) => x.id === id); if (!b) return;
  d.transactions.push({ id: uid(), date: date || today(), type: 'Expense', category: d.categories.some((c) => c.name === 'Subscription') ? 'Subscription' : 'Others', amount: b.amount, description: b.name, account: b.auto ? 'Autopay' : 'UPI', billId: b.id });
  b.paidMonth = (date || today()).slice(0, 7); commit();
}
function processBills() { // autopay catch-up: post any auto bill whose day has passed this month
  const d = db(), n = new Date(), ym = today().slice(0, 7); let c = 0;
  d.bills.filter((b) => b.auto && b.paidMonth !== ym).forEach((b) => { const day = Math.min(b.day, dim(n.getFullYear(), n.getMonth())); if (n.getDate() >= day) { payBill(b.id, ym + '-' + pad(day)); c++; } });
  return c;
}

/* ---------- friends / splits (per-person settled state) ---------- */
// split = { id, date, name, total, paidBy, shares:{person:amount}, paid:{person:'YYYY-MM-DD'} }
// Everyone except the payer owes the payer their share until marked paid. Toggling never creates a transaction:
// your own share was already booked as an expense when the split was saved.
const owers = (s) => Object.keys(s.shares).filter((p) => p !== s.paidBy);
function splitInfo(s) { const o = owers(s), n = o.filter((p) => s.paid && s.paid[p]).length; return { owers: o, done: n, total: o.length, status: n === o.length ? 'settled' : n ? 'partial' : 'pending' }; }
function setPhone(name, value) {
  const d = db(), n = cleanPhone(value);
  if (String(value || '').trim() && !n) throw new Error('Enter a 10-digit number, or include the country code.');
  d.phones = { ...d.phones }; if (n) d.phones[name] = n; else delete d.phones[name]; commit();
}
function migrate(d) {
  let ch = false;
  if (!Array.isArray(d.recurring)) { d.recurring = []; ch = true; }
  if (!d.catBudgets || typeof d.catBudgets !== 'object') { d.catBudgets = {}; ch = true; }
  if (!d.settings) { d.settings = { currency: 'INR', budgetCycle: 'monthly' }; ch = true; }
  if (d.settings.onboarded === undefined) { d.settings.onboarded = d.transactions.length > 0 || d.budget > 0; ch = true; }
  (d.splits || []).forEach((s) => { if (!s.paid) { s.paid = {}; ch = true; } });
  if (d.settlements && d.settlements.length) { // legacy lump-sum settlements -> per-split flags
    d.settlements.forEach((x) => { let rem = x.amount; d.splits.forEach((s) => { const who = x.dir === 'received' ? x.person : 'You', a = s.shares[who]; if (a != null && (x.dir === 'received' ? s.paidBy === 'You' : s.paidBy === x.person) && !s.paid[who] && rem >= a - 0.005) { s.paid[who] = x.date || today(); rem -= a; } }); });
    d.settlements = []; ch = true;
  }
  return ch;
}
function balances() { // pending amounts only: positive = they owe you, negative = you owe them
  const d = db(), o = {}; d.people.filter((p) => p !== 'You').forEach((p) => (o[p] = 0));
  d.splits.forEach((s) => {
    if (s.paidBy === 'You') owers(s).forEach((p) => { if (!s.paid[p] && p in o) o[p] += s.shares[p]; });
    else if (s.shares.You && !s.paid.You && s.paidBy in o) o[s.paidBy] -= s.shares.You;
  });
  Object.keys(o).forEach((k) => (o[k] = Math.round(o[k] * 100) / 100)); return o;
}
function splitTotals() { const b = Object.values(balances()); return { toReceive: b.filter((v) => v > 0).reduce((a, v) => a + v, 0), toPay: -b.filter((v) => v < 0).reduce((a, v) => a + v, 0), pending: db().splits.filter((s) => splitInfo(s).status !== 'settled').length }; }
function splitEqual(total, names) { const c = Math.round(total * 100), n = names.length, b = Math.floor(c / n), r = c - b * n; return Object.fromEntries(names.map((p, i) => [p, (b + (i < r ? 1 : 0)) / 100])); }
function saveSplit(s) {
  const d = db(), rec = { id: uid(), date: today(), ...s, paid: {} }; d.splits.push(rec);
  Object.keys(s.shares).concat(s.paidBy).forEach((p) => { if (!d.people.includes(p)) d.people.push(p); });
  if (s.shares.You) d.transactions.push({ id: uid(), date: today(), type: 'Expense', category: 'Others', amount: s.shares.You, description: 'Split: ' + s.name, account: s.paidBy === 'You' ? 'UPI' : 'Owed', splitId: rec.id });
  commit(); return rec;
}
function setPaid(id, person, val) { const s = db().splits.find((x) => x.id === id); if (!s || person === s.paidBy || !(person in s.shares)) return; if (val) s.paid[person] = today(); else delete s.paid[person]; commit(); }
function setAllPaid(id, val) { const s = db().splits.find((x) => x.id === id); if (!s) return; s.paid = {}; if (val) owers(s).forEach((p) => (s.paid[p] = today())); commit(); }
function delSplit(id) { const d = db(); d.splits = d.splits.filter((s) => s.id !== id); d.transactions = d.transactions.filter((t) => t.splitId !== id); commit(); }

/* ---------- category colours (same theme variables the original CSS used, so dark mode follows) ---------- */
const CC = { Food: 'var(--coral)', Education: 'var(--sky)', Transport: 'var(--gold)', Entertainment: 'var(--mint)', Others: 'var(--lav)', Health: 'var(--teal)', Subscription: 'var(--peach)' };
const XC = ['var(--teal)', 'var(--peach)', 'var(--primary)', 'var(--green)', 'var(--yellow)', 'var(--blue)'];
const catColor = (n) => CC[n] || XC[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % XC.length];
const dot = (n) => (['Food', 'Education', 'Transport', 'Entertainment', 'Others'].includes(n) ? `<i class="dot ${n.toLowerCase()}"></i>` : `<i class="dot" style="background:${catColor(n)}"></i>`);
const gradient = (list, total) => { let a = 0; return list.map((x) => { const f = a; a += (x.amount / total) * 100; return `${catColor(x.name)} ${f}% ${a}%`; }).join(','); };

/* ---------- UI helpers ---------- */
function download(content, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 500); }
function csv() {
  const q = (v) => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return ['Date,Category,Description,Type,Amount,Account'].concat(sorted().map((t) => [t.date, t.category, t.description, t.type, t.amount, t.account || ''].map(q).join(','))).join('\n');
}

/* ---------- budget, categories, goals/pools, bills, friends, settings (validated mutations) ---------- */
const money2 = (v) => Math.round(Number(v) * 100) / 100;
function setBudget(v) {
  const n = money2(v); if (!(n > 0) || n > 1e8) throw new Error('Enter an amount greater than 0.');
  db().budget = n; commit();
}
function categoryUsage(name) { return db().transactions.filter((t) => t.category === name).length; }
function addCategory(name, emoji) {
  const n = String(name || '').trim().slice(0, 20); if (!n) throw new Error('Enter a category name.');
  if (db().categories.some((c) => c.name.toLowerCase() === n.toLowerCase()) || n.toLowerCase() === 'income') throw new Error('That category already exists.');
  db().categories.push({ name: n, emoji: String(emoji || '').trim().slice(0, 4) || '🏷️' }); commit();
}
function removeCategory(name) { // transactions using it move to "Others"
  const d = db(); if (name === 'Others') throw new Error('“Others” is the fallback category and cannot be removed.');
  if (!d.categories.some((x) => x.name === 'Others')) d.categories.push({ name: 'Others', emoji: '🏷️' });
  d.transactions.forEach((t) => { if (t.category === name) t.category = 'Others'; });
  d.categories = d.categories.filter((c) => c.name !== name);
  (d.recurring || []).forEach((r) => { if (r.category === name) r.category = 'Others'; }); if (d.catBudgets) delete d.catBudgets[name]; commit();
}
function addSaving(kind, name, target) { // kind: 'goals' | 'pools'
  const n = String(name || '').trim().slice(0, 30), t = money2(target); if (!n) throw new Error('Enter a name.');
  if (!(t > 0 && t <= 1e9)) throw new Error('Enter a valid target.');
  db()[kind].push({ id: uid(), name: n, saved: 0, target: t, emoji: kind === 'goals' ? '🎯' : '🤝' }); commit();
}
function topUpSaving(kind, id, amount) {
  const it = db()[kind].find((x) => x.id === id), a = money2(amount); if (!it) return;
  if (!(a > 0 && a <= 1e9)) throw new Error('Enter an amount greater than 0.');
  it.saved = money2(it.saved + a); commit();
}
function removeSaving(kind, id) { db()[kind] = db()[kind].filter((x) => x.id !== id); commit(); }
function addBill({ name, amount, day, auto }) {
  const n = String(name || '').trim().slice(0, 30), a = money2(amount), dd = Math.round(Number(day));
  if (!n || !(a > 0 && a <= 1e9) || !(dd >= 1 && dd <= 31)) throw new Error('Enter a valid name, amount and day.');
  db().bills.push({ id: uid(), name: n, amount: a, day: dd, auto: !!auto, icon: '▣' }); processBills(); commit();
}
function removeBill(id) { db().bills = db().bills.filter((b) => b.id !== id); commit(); }
function addPerson(name) {
  const n = String(name || '').trim().slice(0, 24), d = db();
  if (!n || n.toLowerCase() === 'you' || d.people.some((p) => p.toLowerCase() === n.toLowerCase())) return false;
  d.people.push(n); commit(); return true;
}
function setSetting(key, value) { db().settings[key] = value; commit(); }


/* ---------- v2 additions: savings edit/withdraw, bills edit, friends, category limits, recurring, insights, backup ---------- */
function editSaving(kind, id, { name, target }) {
  const it = db()[kind].find((x) => x.id === id); if (!it) return;
  const n = String(name || '').trim().slice(0, 30), t = money2(target);
  if (!n) throw new Error('Enter a name.'); if (!(t > 0 && t <= 1e9)) throw new Error('Enter a valid target.');
  it.name = n; it.target = t; commit();
}
function withdrawSaving(kind, id, amount) {
  const it = db()[kind].find((x) => x.id === id), a = money2(amount); if (!it) return;
  if (!(a > 0)) throw new Error('Enter an amount greater than 0.');
  if (a > it.saved) throw new Error(`Only ${money(it.saved)} is saved here.`);
  it.saved = money2(it.saved - a); commit();
}
function updateBill(id, { name, amount, day, auto }) {
  const b = db().bills.find((x) => x.id === id); if (!b) throw new Error('Bill not found.');
  const n = String(name || '').trim().slice(0, 30), a = money2(amount), dd = Math.round(Number(day));
  if (!n || !(a > 0 && a <= 1e9) || !(dd >= 1 && dd <= 31)) throw new Error('Enter a valid name, amount and day.');
  Object.assign(b, { name: n, amount: a, day: dd, auto: !!auto }); commit();
}
function removePerson(name) {
  const d = db(); if (name === 'You') throw new Error('You cannot remove yourself.');
  const n = d.splits.filter((s) => name in s.shares || s.paidBy === name).length;
  if (n) throw new Error(`${name} is part of ${n} split${n > 1 ? 's' : ''}. Delete those splits first.`);
  d.people = d.people.filter((p) => p !== name); if (d.phones) delete d.phones[name]; commit();
}
function setCategoryBudget(name, v) {
  const d = db(); if (!d.categories.some((c) => c.name === name)) throw new Error('Unknown category.');
  const n = money2(v); if (!(n >= 0) || n > 1e8) throw new Error('Enter 0 (no limit) or a positive amount.');
  if (n === 0) delete d.catBudgets[name]; else d.catBudgets[name] = n; commit();
}
function catBudgetStatus(name) { // spending against a category limit in the current budget cycle
  const d = db(), lim = (d.catBudgets || {})[name]; if (!lim) return null;
  const r = range(d.settings.budgetCycle), spent = d.transactions.filter((t) => t.type === 'Expense' && t.category === name && inR(t, r)).reduce((a, t) => a + t.amount, 0);
  return { limit: lim, spent, pct: spent / lim };
}

/* recurring transactions (allowance, salary, rent...): posted automatically once their date has arrived */
function advance(r) {
  if (r.freq === 'weekly') return addDays(r.next, 7);
  const p = parse(r.next), y = p.getFullYear(), m = p.getMonth() + 1;
  return iso(new Date(y, m, Math.min(r.day, dim(y, m))));
}
function addRecurring({ type, category, amount, description, freq, start, account }) {
  const d = db(); if (!['weekly', 'monthly'].includes(freq)) throw new Error('Pick weekly or monthly.');
  const first = start || today(); if (!/^\d{4}-\d{2}-\d{2}$/.test(first) || isNaN(parse(first))) throw new Error('Pick a valid start date.');
  const v = validTx({ type, category, amount, description, account, date: today() }); // reuse the normal rules
  d.recurring.push({ id: uid(), type: v.type, category: v.category, amount: v.amount, description: v.description, account: v.account, freq, day: parse(first).getDate(), next: first });
  processRecurring(); commit();
}
function removeRecurring(id) { const d = db(); d.recurring = d.recurring.filter((r) => r.id !== id); commit(); }
function processRecurring() {
  const d = db(); if (!d) return 0; let c = 0;
  d.recurring.forEach((r) => { let guard = 0; while (r.next <= today() && guard++ < 60) { d.transactions.push({ id: uid(), date: r.next, type: r.type, category: r.category, amount: r.amount, description: r.description, account: r.account, recurringId: r.id }); r.next = advance(r); c++; } });
  if (c) commit(); return c;
}

/* "safe to spend", forecast and rule-based insights */
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
function safeToSpend() {
  const d = db(); if (!d.budget) return null;
  const st = stats(), left = d.budget - st.expense, daysLeft = Math.max(1, daysBetween(today(), st.range.to) + 1);
  return { left, daysLeft, perDay: Math.max(0, left) / daysLeft, over: left < 0, cycle: st.cycle };
}
function forecast() {
  const st = stats(), total = daysBetween(st.range.from, st.range.to) + 1, elapsed = Math.min(total, Math.max(1, daysBetween(st.range.from, today()) + 1));
  return { projected: (st.expense / elapsed) * total, elapsed, total, budget: st.budget };
}
function insights() {
  const d = db(), out = [], st = stats(), fc = forecast(), word = { weekly: 'week', monthly: 'month', yearly: 'year' }[st.cycle];
  if (!d.transactions.length) return out;
  if (st.budget && fc.elapsed >= 3 && st.expense > 0) {
    if (fc.projected > st.budget * 1.05) out.push({ tone: 'warn', icon: '📈', text: `At this pace you will spend about ${money(Math.round(fc.projected))} this ${word}, ${money(Math.round(fc.projected - st.budget))} over your budget.` });
    else out.push({ tone: 'good', icon: '✅', text: `On track: about ${money(Math.round(fc.projected))} projected against your ${money(st.budget)} budget.` });
  }
  const prev = byCat(d.transactions.filter((x) => inR(x, range(st.cycle, -1)))), pm = Object.fromEntries(prev.map((x) => [x.name, x.amount]));
  const jump = st.byCat.map((x) => ({ ...x, was: pm[x.name] || 0 })).filter((x) => x.was > 0 && x.amount > x.was * 1.2 && x.amount - x.was >= 100).sort((a, b) => b.amount - b.was - (a.amount - a.was))[0];
  if (jump) out.push({ tone: 'warn', icon: '🍽️', text: `${jump.name} is up ${Math.round(((jump.amount - jump.was) / jump.was) * 100)}% compared with last ${word} (${money(jump.amount)} vs ${money(jump.was)}).` });
  const hot = d.categories.map((c) => ({ c, s: catBudgetStatus(c.name) })).filter((x) => x.s && x.s.pct >= 0.8).sort((a, b) => b.s.pct - a.s.pct)[0];
  if (hot) out.push({ tone: hot.s.pct >= 1 ? 'bad' : 'warn', icon: hot.c.emoji, text: hot.s.pct >= 1 ? `${hot.c.name} is over its ${money(hot.s.limit)} limit.` : `${hot.c.name} has used ${Math.round(hot.s.pct * 100)}% of its ${money(hot.s.limit)} limit.` });
  let streak = 0; const spent = new Set(d.transactions.filter((t) => t.type === 'Expense').map((t) => t.date));
  for (let i = 0; i < 60 && !spent.has(addDays(today(), -i)); i++) streak++;
  if (streak >= 2 && spent.size) out.push({ tone: 'good', icon: '🔥', text: `${streak}-day no-spend streak. Keep it going!` });
  if (st.income > 0 && (st.income - st.expense) / st.income >= 0.2) out.push({ tone: 'good', icon: '💰', text: `You are saving ${Math.round(((st.income - st.expense) / st.income) * 100)}% of your income this ${word}.` });
  return out.slice(0, 4);
}

/* ---------- backup, restore, CSV import ---------- */
function exportAll() { return JSON.stringify({ app: 'PocketMate', version: 2, exportedAt: new Date().toISOString(), data: db() }, null, 2); }
function importAll(text) { // replaces the signed-in user's data with a backup file (validated)
  let o; try { o = JSON.parse(text); } catch (e) { throw new Error('That file is not valid JSON.'); }
  const data = o && o.app === 'PocketMate' ? o.data : null;
  if (!data || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) throw new Error('This is not a PocketMate backup file.');
  const base = blank(), arr = (v) => (Array.isArray(v) ? v : []);
  const clean = { ...base, ...data, settings: { ...base.settings, ...(data.settings || {}) }, categories: arr(data.categories).filter((c) => c && c.name).map((c) => ({ name: String(c.name).slice(0, 20), emoji: String(c.emoji || '🏷️').slice(0, 4) })) };
  clean.transactions = data.transactions.filter((t) => t && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && Number(t.amount) > 0 && ['Expense', 'Income'].includes(t.type))
    .map((t) => ({ ...t, id: t.id || uid(), amount: money2(t.amount), description: String(t.description || '').slice(0, 80), category: String(t.category || 'Others') }));
  ['goals', 'pools', 'splits', 'bills', 'recurring', 'messages', 'settlements'].forEach((k) => { clean[k] = arr(data[k]); });
  clean.people = arr(data.people).length ? data.people : ['You'];
  if (!clean.people.includes('You')) clean.people.unshift('You');
  clean.transactions.forEach((t) => { if (t.category !== 'Income' && !clean.categories.some((c) => c.name === t.category)) clean.categories.push({ name: t.category, emoji: '🏷️' }); });
  clean.phones = data.phones && typeof data.phones === 'object' ? data.phones : {};
  migrate(clean); clean.settings.onboarded = true; _db = clean; commit();
  return { transactions: clean.transactions.length };
}
function importCsv(text) { // adds rows from a CSV (same columns as the export); returns counts
  const rows = parseCsv(text); if (rows.length < 2) throw new Error('The file has no data rows.');
  const head = rows[0].map((h) => h.trim().toLowerCase()), ix = (n) => head.indexOf(n);
  if (ix('date') < 0 || ix('amount') < 0) throw new Error('The CSV needs at least Date and Amount columns.');
  const d = db(), seen = new Set(d.transactions.map((t) => [t.date, t.amount, t.type, t.description].join('|')));
  let added = 0, skipped = 0;
  rows.slice(1).forEach((r) => {
    const get = (n) => (ix(n) >= 0 ? String(r[ix(n)] || '').trim().replace(/^'(?=[=+\-@])/, '') : '');
    const type = /^inc/i.test(get('type')) ? 'Income' : 'Expense', cat = get('category'), cats = d.categories;
    try {
      const t = validTx({ date: get('date'), type, amount: get('amount').replace(/[₹$€£,\s]/g, ''), description: get('description'), account: get('account') || 'Cash', category: type === 'Income' ? 'Income' : cats.some((c) => c.name === cat) ? cat : 'Others' });
      const key = [t.date, t.amount, t.type, t.description].join('|');
      if (seen.has(key)) { skipped++; return; }
      seen.add(key); d.transactions.push({ id: uid(), ...t }); added++;
    } catch (e) { skipped++; }
  });
  if (added) commit(); return { added, skipped };
}

export const PM = { phones: () => db().phones, setPhone, setBudget, categoryUsage, addCategory, removeCategory, addSaving, topUpSaving, removeSaving, addBill, removeBill, addPerson, setSetting, editSaving, withdrawSaving, updateBill, removePerson, setCategoryBudget, catBudgetStatus, addRecurring, removeRecurring, processRecurring, safeToSpend, forecast, insights, exportAll, importAll, importCsv, restoreTx, K, esc, iso, parse, today, addDays, uid, session, user, setUser, hasLocal, clearLocal, replaceDb, db, save, commit, onData, resetData, money, kfmt, fdate, emoji, catColor, dot, gradient, addTx, updateTx, delTx, sorted, range, stats, health, buckets, pace, byCat, dueInfo, payBill, processBills, balances, splitInfo, splitTotals, splitEqual, saveSplit, setPaid, setAllPaid, delSplit, download, csv, SYM, blank };
