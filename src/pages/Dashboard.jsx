import { sliceTip } from '../lib/sliceTip.js'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { PM } from '../lib/pmCore.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useData } from '../hooks/useData.js'
import { useUI } from '../context/UIContext.jsx'
import Sf from '../components/Sf.jsx'
import { billIcon, monthsText } from '../lib/billIcon.js'
import { usePage } from '../hooks/usePage.js'
import CatDot from '../components/CatDot.jsx'
import Empty from '../components/Empty.jsx'

const PERIOD = { weekly: 'week', monthly: 'month', yearly: 'year' }
const TINT = ['pink-bg', 'blue-bg', 'purple-bg', 'orange-bg', 'green-bg']
const M = PM.money

/** "up 12% vs last month" label. `inverse` = lower is better (expenses). */
function Delta({ value, inverse, cycle }) {
  if (value == null) return <small>No earlier data</small>
  const good = inverse ? value <= 0 : value >= 0
  return (
    <small className={good ? 'up' : 'down'}>
      {value >= 0 ? '▲' : '▼'} {Math.abs(value)}% vs last {PERIOD[cycle]}
    </small>
  )
}

function Progress({ pct }) {
  return (
    <div className="progress-track">
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}

function Goal({ g, pace }) {
  const p = Math.min(100, Math.round((g.saved / g.target) * 100))
  const rem = g.target - g.saved
  return (
    <div className="goal">
      <div className="goal-top">
        <div className="goal-title">{g.emoji} <strong>{g.name}</strong></div>
        <b className="percent">{p}%</b>
      </div>
      <div className="amount">{M(g.saved)} <span>of {M(g.target)}</span></div>
      <Progress pct={p} />
      {rem <= 0 && <small className="hint">🎉 Goal reached</small>}
      {rem > 0 && pace > 0 && <small className="hint">💡 About {monthsText(Math.ceil(rem / pace))} left at your savings pace</small>}
    </div>
  )
}

function Pool({ p }) {
  const q = Math.min(100, Math.round((p.saved / p.target) * 100))
  return (
    <div className="pool">
      <div className="pool-top">
        <div className="pool-title">{p.emoji} <strong>{p.name}</strong></div>
        <b className="percent">{q}%</b>
      </div>
      <div className="amount">{M(p.saved)} <span>of {M(p.target)}</span></div>
      <Progress pct={q} />
    </div>
  )
}

/** Rule-based "score impact" shown next to each recent transaction. */
function impact(t, budget) {
  if (t.type === 'Income') return Math.min(5, Math.round((t.amount / Math.max(budget, 1)) * 10))
  return t.category === 'Education' ? 2 : -Math.min(5, Math.round((t.amount / Math.max(budget, 1)) * 30))
}

function Transaction({ t, i, budget }) {
  const inc = t.type === 'Income'
  const imp = impact(t, budget)
  return (
    <div className="transaction">
      <span className={`transaction-icon ${inc ? 'green-bg' : TINT[i % 4]}`}>{PM.emoji(t.category)}</span>
      <div className="transaction-info">
        <div className="transaction-head"><strong>{t.description}</strong><small>{PM.fdate(t.date)}</small></div>
        <div className="details"><span className="pill">{t.account || 'Cash'}</span><span className="pill tag">{t.category}</span></div>
      </div>
      <div className="transaction-meta">
        <b className={inc ? 'positive' : 'negative'}>{M(inc ? t.amount : -t.amount, 1)}</b>
        <small className={`${imp > 0 ? 'positive' : imp < 0 ? 'negative' : ''} impact`}>{imp > 0 ? '+' : ''}{imp} Score</small>
      </div>
    </div>
  )
}

export default function Dashboard() {
  usePage('PocketMate Dashboard', 'page-dashboard')
  const { user } = useAuth()
  const d = useData()
  const ui = useUI()
  const asked = useRef(false)

  // First visit of a brand-new account: a short setup dialog (currency, budget, first goal).
  useEffect(() => {
    if (asked.current || d.settings.onboarded || d.transactions.length) return
    asked.current = true
    ;(async () => {
      const v = await ui.form({
        title: `Welcome to PocketMate, ${user.name.split(' ')[0]}! 🎉`,
        message: 'Three quick choices to personalise your dashboard. You can change all of them later.',
        submitLabel: 'Start tracking',
        fields: [
          { name: 'currency', label: 'Currency', type: 'select', options: ['INR', 'USD', 'EUR', 'GBP'], value: d.settings.currency },
          { name: 'cycle', label: 'Budget cycle', type: 'select', options: ['monthly', 'weekly', 'yearly'], value: d.settings.budgetCycle },
          { name: 'budget', label: 'Budget for one cycle (optional)', type: 'number', min: 0, step: '0.01', placeholder: 'e.g. 8000' },
          { name: 'goal', label: 'A first savings goal (optional)', maxLength: 30, placeholder: 'e.g. New laptop' },
          { name: 'target', label: 'Goal target (optional)', type: 'number', min: 0, step: '0.01' },
        ],
      })
      try {
        if (v) {
          PM.setSetting('currency', v.currency)
          PM.setSetting('budgetCycle', v.cycle)
          if (Number(v.budget) > 0) PM.setBudget(v.budget)
          if (v.goal.trim() && Number(v.target) > 0) PM.addSaving('goals', v.goal, v.target)
        }
      } catch (err) {
        ui.error(err.message)
      }
      PM.setSetting('onboarded', true) // skipping counts too, so the dialog never nags
    })()
  }, [d, ui, user.name])

  // Autopay catch-up: book any autopay bill whose due day has passed this month.
  useEffect(() => {
    PM.processBills()
  }, [])

  const st = PM.stats()
  const h = PM.health(st)
  const c = st.cycle
  const cap = c[0].toUpperCase() + c.slice(1)
  const pace = PM.pace()
  const balances = Object.entries(PM.balances()).sort((a, z) => Math.abs(z[1]) - Math.abs(a[1])).slice(0, 3)
  const pct = Math.min(100, Math.round(st.usage * 100))
  const bills = d.bills.map((b) => ({ b, i: PM.dueInfo(b) })).sort((a, z) => a.i.diff - z.i.diff).slice(0, 3)
  const recent = PM.sorted().slice(0, 5)
  const topCats = st.byCat.slice(0, 6)
  const safe = PM.safeToSpend()
  const tips = PM.insights()

  return (
    <main className="main" id="app">
      <section className="welcome">
        <div>
          <h1>Hello, {user.name.split(' ')[0]} 👋</h1>
          <p>Track your expenses and achieve your financial goals.</p>
        </div>
        <div className="health">
          <div className="health-top">
            <div className="health-title"><i className="ph ph-heartbeat" /> Financial Health</div>
            <div className="score"><strong>{h.total}</strong><span>/100</span><b className="optimal">{h.label}</b></div>
          </div>
          <div className="health-track"><div className="health-fill" style={{ width: `${h.total}%` }} /></div>
        </div>
      </section>

      <section className="summary">
        <div className="summary-card income"><div className="card-icon">💼</div><div><p>Total Income</p><h2>{M(st.income)}</h2><Delta value={st.d.income} cycle={c} /></div></div>
        <div className="summary-card expense"><div className="card-icon">🛍️</div><div><p>Total Expenses</p><h2>{M(st.expense)}</h2><Delta value={st.d.expense} inverse cycle={c} /></div></div>
        <div className="summary-card saving"><div className="card-icon">⏱️</div><div><p>Total Savings</p><h2>{M(st.savings)}</h2><Delta value={st.d.savings} cycle={c} /></div></div>
        <div className="summary-card left"><div className="card-icon">💰</div><div><p>Budget Left</p><h2>{M(st.left)}</h2>{st.budget ? <Delta value={st.d.left} cycle={c} /> : <small>No budget set</small>}</div></div>
      </section>

      {(safe || tips.length > 0) && (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, margin: '0 0 18px' }}>
          {safe && (
            <div className="panel" id="safeToSpend">
              <div className="panel-head"><div><h3>Safe to spend today</h3><small className="sub">Budget left ÷ days left in the {PERIOD[c]}</small></div></div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: safe.over ? 'var(--coral)' : 'var(--primary)' }}>{safe.over ? M(0) : M(Math.floor(safe.perDay))}</div>
              <small style={{ color: 'var(--muted)' }}>{safe.over ? `You are ${M(-safe.left)} over budget.` : `${M(safe.left)} left for ${safe.daysLeft} day${safe.daysLeft > 1 ? 's' : ''}.`}</small>
              <div className="safe-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round(st.usage * 100))}%` }} /></div>
              <div className="safe-chips"><span>{Math.round(st.usage * 100)}% of budget used</span><span>{safe.daysLeft} day{safe.daysLeft > 1 ? 's' : ''} left</span></div>
            </div>
          )}
          {tips.length > 0 && (
            <div className="panel" id="insights">
              <div className="panel-head"><div><h3>Insights</h3><small className="sub">Spotted from your recent activity</small></div></div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
                {tips.map((t, i) => <li key={i} className={`tip ${t.tone}`}><span aria-hidden="true">{t.icon}</span><span>{t.text}</span></li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="row row-primary">
        <div className="panel spending">
          <div className="panel-head">
            <div><h3>Spending Overview</h3><small className="sub">Your {PERIOD[c]}ly expense mix</small></div>
            <b style={{ color: 'var(--primary)' }}>{M(st.expense)} <small style={{ color: 'var(--muted)' }}>Total</small></b>
          </div>
          {st.expense ? (
            <div className="spending-body">
              <div className="donut" onPointerMove={(e) => sliceTip(e, st.byCat, st.expense, M)} onPointerDown={(e) => sliceTip(e, st.byCat, st.expense, M)} style={{ background: `conic-gradient(${PM.gradient(st.byCat, st.expense)})` }}>
                <div className="donut-center"><strong>{M(st.expense)}</strong><span>Total</span></div>
              </div>
              <div className="legend">
                {st.byCat.map((x) => (
                  <Link className="legend-line" key={x.name} to={`/expenses?category=${encodeURIComponent(x.name)}#transaction-history`} title={`See ${x.name} transactions`} style={{ color: 'inherit', textDecoration: 'none' }}>
                    <CatDot name={x.name} color={PM.catColor(x.name)} />
                    <span>{x.name}</span>
                    <b>{x.pct}%<em>{M(x.amount)}</em></b>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <Empty>No expenses this {PERIOD[c]} yet. <Link to="/expenses">Add one</Link></Empty>
          )}
        </div>

        <div className="panel budget">
          <div className="panel-head"><div><h3>Budget Progress</h3><small className="sub">{cap} spending limit</small></div></div>
          <div className="budget-value"><span>{cap} Budget</span><strong>{st.budget ? M(st.budget) : 'Not set'}</strong></div>
          <Progress pct={pct} />
          <div className="budget-info">
            <span>Spent <strong>{M(st.expense)}</strong></span>
            <span>Left <strong>{M(st.left)}</strong></span>
            <b>{st.budget ? `${Math.round(st.usage * 100)}%` : '–'}</b>
          </div>
          <div className="status">
            {!st.budget ? 'Set a budget to start tracking' : st.usage <= 0.8 ? "✓ You're within your budget" : st.usage <= 1 ? '⚠ You are close to your limit' : `✕ Over budget by ${M(st.expense - st.budget)}`}
          </div>
          <Link className="outline" to="/expenses#monthly-budget">{st.budget ? 'View Details' : 'Set Budget'}</Link>
        </div>

        <div className="panel goals">
          <div className="panel-head"><div><h3>Goals</h3><small className="sub">Keep your plans moving</small></div><Link to="/expenses#goals">View All</Link></div>
          {d.goals.length ? d.goals.map((g) => <Goal key={g.id} g={g} pace={pace} />) : <Empty>No goals yet. <Link to="/expenses#goals">Create one</Link></Empty>}
        </div>
      </section>

      <section className="row row-secondary">
        <div className="panel transactions">
          <div className="panel-head"><div><h3>Recent Transactions</h3><small className="sub">Hover a row for account details</small></div><Link to="/expenses#transaction-history">View All</Link></div>
          {recent.length ? recent.map((t, i) => <Transaction key={t.id} t={t} i={i} budget={d.budget} />) : <Empty>No transactions yet. <Link to="/expenses">Add your first</Link></Empty>}
        </div>
        <div className="bills-pools">
          <div className="panel">
            <div className="panel-head"><div><h3>Upcoming Bills</h3><small className="sub">Never miss a payment</small></div><Link to="/expenses#upcoming-bills">View All</Link></div>
            <div className="bill-list">
              {bills.length ? bills.map(({ b, i }, k) => (
                <div className="bill" key={b.id}>
                  <span className={`bill-icon ${['pink-bg', 'purple-bg', 'green-bg'][k]}`}><i className={`ph ${billIcon(b.name)}`} /></span>
                  <strong>{b.name}</strong>
                  <small className={b.auto ? 'auto' : 'due'}>{i.text}</small>
                  <b>{M(b.amount)}</b>
                </div>
              )) : <Empty>No bills added.</Empty>}
            </div>
          </div>
          <div className="panel">
            <div className="panel-head"><div><h3>Pools</h3><small className="sub">Shared saving targets</small></div><Link to="/expenses#pools">View All</Link></div>
            <div className="pool-list">{d.pools.length ? d.pools.map((p) => <Pool key={p.id} p={p} />) : <Empty>No pools yet.</Empty>}</div>
          </div>
        </div>
      </section>

      <section className="friends-categories">
        <div className="panel">
          <div className="panel-head">
            <h3>Friends Summary</h3>
            <span><Link className="sf-link" to="/expenses#split-expense"><Sf name="plus" /> New Split</Link> &nbsp; <Link to="/expenses#splits">View All</Link></span>
          </div>
          <div className="friends">
            {balances.length ? balances.map(([name, v], i) => (
              <div className={`friend ${['rahul', 'aman', 'priya'][i]}`} key={name}>
                <div className="avatar">{['👨🏻', '👨🏻', '👩🏻'][i]}</div>
                <strong>{name}</strong>
                <small>{v > 0 ? 'Owes you' : v < 0 ? 'You owe' : 'Settled up'}</small>
                <b>{M(Math.abs(v))}</b>
                <Link className="outline" to={`/expenses?friend=${encodeURIComponent(name)}#splits`}>View Details</Link>
              </div>
            )) : <Empty>Split an expense to see balances here.</Empty>}
          </div>
        </div>
        <div className="panel categories-panel">
          <div className="panel-head"><h3>Explore Categories</h3><Link to="/expenses#categories">View All</Link></div>
          <div className="categories">
            {topCats.length ? topCats.map((x) => {
              const k = x.name.toLowerCase()
              return (
                <Link className="category" key={x.name} to={`/expenses?category=${encodeURIComponent(x.name)}#transaction-history`} style={{ color: 'inherit', textDecoration: 'none' }}>
                  <div className={`category-icon ${['food', 'education', 'transport', 'entertainment', 'health'].includes(k) ? k : 'others'}-t`}>{PM.emoji(x.name)}</div>
                  <strong>{x.name}</strong>
                  <b>{M(x.amount)}</b>
                </Link>
              )
            }) : <Empty>Spending categories appear here.</Empty>}
          </div>
        </div>
      </section>
    </main>
  )
}
