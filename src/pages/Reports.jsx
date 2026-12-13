import { sliceTip } from '../lib/sliceTip.js'
import { useEffect, useState } from 'react'
import { PM } from '../lib/pmCore.js'
import { useData } from '../hooks/useData.js'
import { usePage } from '../hooks/usePage.js'
import CatDot from '../components/CatDot.jsx'

const PERIOD_KEY = 'pm:v1:reportPeriod'
const WORD = { weekly: 'week', monthly: 'month', yearly: 'year' }
const TITLE = { weekly: 'Weekly Expenses', monthly: 'Monthly Expenses', yearly: 'Yearly Expenses' }
const SUB = { weekly: 'Daily', monthly: 'Weekly', yearly: 'Monthly' }
const FILL = ['purple-fill', 'blue-fill', 'cyan-fill', 'orange-fill', 'pink-fill']
const M = PM.money

/** Rounds an axis maximum up to 1, 2, 4, 5 or 8 x a power of ten so the labels look clean. */
function niceMax(v) {
  if (v <= 0) return 4
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 8) * p
}

function Delta({ value, inverse, cycle }) {
  if (value == null) return <small>No earlier data</small>
  const good = inverse ? value <= 0 : value >= 0
  return (
    <small className={good ? 'increase' : 'decrease'}>
      {value >= 0 ? '↗' : '↘'} {Math.abs(value)}% vs last {WORD[cycle]}
    </small>
  )
}

function SummaryCard({ cls, icon, label, value, children }) {
  return (
    <div className={`summary-card ${cls}`}>
      <div className="card-icon">{icon}</div>
      <div><p>{label}</p><h2>{value}</h2>{children}</div>
    </div>
  )
}

function YAxis({ max }) {
  const symbol = M(0).replace(/\d.*/, '')
  return (
    <div className="report-y-axis">
      {[4, 3, 2, 1, 0].map((i) => <span key={i}>{symbol}{PM.kfmt((max / 4) * i)}</span>)}
    </div>
  )
}

export default function Reports() {
  usePage('PocketMate - Reports', 'app-body page-reports')
  useData() // re-render whenever the user's data changes
  const [period, setPeriod] = useState(() => localStorage.getItem(PERIOD_KEY) || 'monthly')
  const [off, setOff] = useState(0) // 0 = current period, -1 = the one before, ...

  useEffect(() => {
    PM.processBills()
  }, [])
  const choose = (e) => {
    setPeriod(e.target.value)
    setOff(0)
    localStorage.setItem(PERIOD_KEY, e.target.value)
  }

  const st = PM.stats(period, off)
  const bs = PM.stats() // Budget Left always follows the budget cycle chosen in Settings
  const h = PM.health(st)
  const bk = PM.buckets(period, off)
  const maxExpense = niceMax(Math.max(...bk.map((b) => b.expense), 0))
  const maxBar = niceMax(Math.max(...bk.flatMap((b) => [b.income, b.expense]), 0))
  const peak = Math.max(...bk.map((b) => b.expense), 0)
  const top = st.byCat[0] ? st.byCat[0].amount : 1

  // Line chart: one (x, y) point per bucket, joined with smooth Bezier curves.
  const pts = bk.map((b, i) => [bk.length > 1 ? 15 + (i * 420) / (bk.length - 1) : 225, Math.min(143, 150 - (b.expense / maxExpense) * 140)])
  const path = pts.length
    ? `M${pts[0].join(' ')}` + pts.slice(1).map((p, i) => { const q = pts[i]; const x = (q[0] + p[0]) / 2; return ` C${x} ${q[1]} ${x} ${p[1]} ${p[0]} ${p[1]}` }).join('')
    : ''

  return (
    <main className="main-content reports-enhanced" id="app">
      <section className="page-intro">
        <div><h1>Reports</h1><p>See patterns, momentum, and opportunities in your money.</p></div>
        <div className="period-nav">
          <div className="period-step">
            <button type="button" className="btn-soft" aria-label="Previous period" onClick={() => setOff(off - 1)}>←</button>
            <span className="label">{off === 0 ? `This ${WORD[period]}` : `${PM.fdate(st.range.from, true)} – ${PM.fdate(st.range.to, true)}`}</span>
            <button type="button" className="btn-soft" aria-label="Next period" disabled={off >= 0} onClick={() => setOff(off + 1)}>→</button>
          </div>
          <select className="time-filter" id="report-period" aria-label="Select report period" value={period} onChange={choose}>
            {['monthly', 'weekly', 'yearly'].map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)} Expenses</option>)}
          </select>
        </div>
      </section>

      <section className="summary-cards">
        <SummaryCard cls="income" icon="💼" label="Total Income" value={M(st.income)}><Delta value={st.d.income} cycle={period} /></SummaryCard>
        <SummaryCard cls="expense" icon="🛍️" label="Total Expenses" value={M(st.expense)}><Delta value={st.d.expense} inverse cycle={period} /></SummaryCard>
        <SummaryCard cls="savings" icon="⏱️" label="Total Savings" value={M(st.savings)}><Delta value={st.d.savings} cycle={period} /></SummaryCard>
        <SummaryCard cls="budget" icon="💰" label={`Budget Left (${bs.cycle})`} value={M(bs.left)}>
          {bs.budget ? <Delta value={bs.d.left} cycle={bs.cycle} /> : <small>No budget set</small>}
        </SummaryCard>
      </section>

      <section className="panel score-panel">
        <div className="panel-header">
          <div><h3>Financial Score Breakdown</h3><small className="panel-subtitle">{h.label}: a snapshot of your {WORD[period]}</small></div>
          <div className="health-score"><strong>{h.total}</strong><span>/100</span></div>
        </div>
        <div className="score-factors">
          {h.factors.map((f) => (
            <div className="factor-card" key={f.k}>
              <div className={`factor-icon ${f.cls}`}>{f.icon}</div>
              <div className="factor-info"><strong>{f.k}</strong><span>{f.note}</span></div>
              <b className="factor-pts">+{f.pts} pts</b>
            </div>
          ))}
        </div>
      </section>

      <section className="reports-chart-grid">
        <div className="panel">
          <div className="panel-header"><div><h3>Expenses by Category</h3><small className="panel-subtitle">{off === 0 ? 'This' : 'Selected'} {WORD[period]} · {M(st.expense)} total</small></div></div>
          {st.expense ? (
            <div className="category-chart-content">
              <div className="donut-chart-rich" onPointerMove={(e) => sliceTip(e, st.byCat, st.expense, M)} onPointerDown={(e) => sliceTip(e, st.byCat, st.expense, M)} style={{ background: `conic-gradient(${PM.gradient(st.byCat, st.expense)})` }}>
                <div className="donut-center"><strong>{M(st.expense)}</strong><span>Total</span></div>
              </div>
              <div className="category-legend">
                {st.byCat.map((x) => (
                  <div className="legend-item" key={x.name}>
                    <CatDot name={x.name} color={PM.catColor(x.name)} />
                    <span>{x.name}</span>
                    <b>{x.pct}%<em>{M(x.amount)}</em></b>
                  </div>
                ))}
              </div>
            </div>
          ) : <p style={{ padding: 16, color: 'var(--muted)' }}>No expenses in this period.</p>}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div><h3>{TITLE[period]}</h3><small className="panel-subtitle">{SUB[period]} trend</small></div>
            <span className="trend-summary">Peak {M(peak)}</span>
          </div>
          <div className="report-line-chart">
            <YAxis max={maxExpense} />
            <div className="report-chart-stage">
              <svg viewBox="0 0 450 150" preserveAspectRatio="none" role="img" aria-label={`${SUB[period]} expense trend. Peak ${M(peak)}. ${bk.map((b) => `${b.label} ${M(b.expense)}`).join(', ')}`}>
                {[10, 45, 80, 115].map((y) => <line key={y} x1="0" y1={y} x2="450" y2={y} className="grid-line" />)}
                <path className="report-line" pathLength="1" d={path} />
                {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="5" className="report-point" />)}
                {pts.map((p, i) => <circle key={`hit${i}`} cx={p[0]} cy={p[1]} r="14" style={{ fill: 'transparent', stroke: 'none' }} data-tip={`${bk[i].label}: ${M(bk[i].expense)}`} />)}
              </svg>
              <div className="report-x-axis">{bk.map((b) => <span key={b.from}>{b.label}</span>)}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="reports-chart-grid">
        <div className="panel">
          <div className="panel-header">
            <div><h3>Income vs Expenses</h3><small className="panel-subtitle">{SUB[period]} comparison</small></div>
            <div className="chart-indicators"><span><i className="bar-income-dot" /> Income</span><span><i className="bar-expense-dot" /> Expenses</span></div>
          </div>
          <div className="report-bar-chart" role="img" aria-label={`${SUB[period]} income versus expenses: ${bk.map((b) => `${b.label} income ${M(b.income)}, expenses ${M(b.expense)}`).join('; ')}`}>
            <YAxis max={maxBar} />
            <div className="report-bars">
              {bk.map((b) => (
                <div className="report-bar-group" key={b.from}>
                  <div className="report-bar-pair">
                    <i className="report-bar-income" data-tip={`${b.label} income: ${M(b.income)}`} style={{ height: `${Math.round((b.income / maxBar) * 110)}px` }} />
                    <i className="report-bar-expense" data-tip={`${b.label} expenses: ${M(b.expense)}`} style={{ height: `${Math.round((b.expense / maxBar) * 110)}px` }} />
                  </div>
                  <span>{b.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-header"><div><h3>Top Spending Categories</h3><small className="panel-subtitle">Ranked by this {WORD[period]}’s total</small></div></div>
          <div className="spending-bars-list">
            {st.byCat.length ? st.byCat.slice(0, 6).map((x, i) => (
              <div className="progress-row" key={x.name}>
                <div className="progress-meta"><span>{x.name}</span><b>{M(x.amount)} · {x.pct}%</b></div>
                <div className="bar-track"><div className={`bar-fill ${FILL[i % 5]}`} style={{ width: `${Math.round((x.amount / top) * 100)}%` }} /></div>
              </div>
            )) : <p style={{ padding: 16, color: 'var(--muted)' }}>Nothing to rank yet.</p>}
          </div>
        </div>
      </section>
    </main>
  )
}
