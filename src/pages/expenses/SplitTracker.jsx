import { useSearchParams } from 'react-router-dom'
import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'

const FACES = ['🙋', '👨🏻', '👨🏽', '👩🏻']
const LABEL = { settled: 'Settled', partial: 'Partly settled', pending: 'Pending' }
const M = PM.money

/** One card per unsettled split: a switch for each person, and one switch for everyone. */
function remind(s, person, phones) {
  const text = `Hi ${person}! Quick reminder from PocketMate: your share for “${s.name}” is ${PM.money(s.shares[person])}. Please pay when you can. Thanks! 🙏`
  window.open(`https://wa.me/${phones?.[person] || ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
}

function PendingCard({ s, people, highlight }) {
  const info = PM.splitInfo(s)
  const owedAmount = info.owers.filter((p) => !s.paid[p]).reduce((a, p) => a + s.shares[p], 0)
  return (
    <div className={`split-card ${highlight ? 'highlight' : ''}`}>
      <div className="split-card-top">
        <div><strong>{s.name}</strong><small>{PM.fdate(s.date, true)} · {M(s.total)} · paid by {s.paidBy}</small></div>
        <span className={`status-badge ${info.status}`}>{info.done} of {info.total} paid</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${info.total ? (info.done / info.total) * 100 : 100}%` }} /></div>
      <div className="owe-list">
        {info.owers.map((p) => {
          const paid = !!s.paid[p]
          const text = p === 'You' ? `you owe ${s.paidBy}` : `owes ${s.paidBy === 'You' ? 'you' : s.paidBy}`
          return (
            <div className={`owe-row ${paid ? 'paid' : ''}`} key={p}>
              <span className="avatar-mini">{FACES[(people.indexOf(p) + 4) % 4]}</span>
              <div className="who"><strong>{p}</strong><small>{paid ? `paid ${PM.fdate(s.paid[p])}` : text}</small></div>
              <b>{M(s.shares[p])}</b>
              {!paid && s.paidBy === 'You' && p !== 'You' && (
                <button type="button" className="remove-item" title={`Remind ${p} on WhatsApp`} aria-label={`Remind ${p} on WhatsApp`} onClick={() => remind(s, p, PM.phones())}><i className="ph ph-whatsapp-logo" /></button>
              )}
              <label className="switch">
                <input type="checkbox" role="switch" aria-label={`${p} has paid`} checked={paid} onChange={(e) => PM.setPaid(s.id, p, e.target.checked)} />
                <i /><span>{paid ? 'Settled' : 'Pending'}</span>
              </label>
            </div>
          )
        })}
        <div className="owe-row overall">
          <div className="who"><strong>Everyone has paid</strong><small>{M(owedAmount)} still pending</small></div>
          <label className="switch">
            <input type="checkbox" role="switch" aria-label={`Mark ${s.name} fully settled`} checked={info.status === 'settled'} onChange={(e) => PM.setAllPaid(s.id, e.target.checked)} />
            <i /><span>Overall</span>
          </label>
        </div>
      </div>
    </div>
  )
}

export default function SplitTracker() {
  const d = useData()
  const [params] = useSearchParams()
  const friend = params.get('friend')
  const totals = PM.splitTotals()
  const list = d.splits.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1))
  const pending = list.filter((s) => PM.splitInfo(s).status !== 'settled')

  const ui = useUI()
  const remove = async (s) => {
    if (await ui.confirm({ title: `Delete “${s.name}”?`, message: 'This also removes the expense it created in your history.', danger: true, confirmLabel: 'Delete' })) {
      PM.delSplit(s.id)
      ui.toast('Split deleted')
    }
  }

  return (
    <div className="panel split-tracker" id="splits">
      <div className="panel-header">
        <div><h3>Split Tracker</h3><small className="panel-subtitle">Mark who has paid. Pending amounts flow to your Dashboard.</small></div>
        <div id="splitStats" className="tracker-head-stats">
          <div className="tracker-chip owed"><small>To collect</small><b>{M(totals.toReceive)}</b></div>
          <div className="tracker-chip owe"><small>To pay</small><b>{M(totals.toPay)}</b></div>
          <div className="tracker-chip"><small>Pending splits</small><b>{totals.pending}</b></div>
        </div>
      </div>

      <div className="tracker-sub">Split history <small>{list.length} {list.length === 1 ? 'split' : 'splits'}</small></div>
      <div id="splitHistory" className="history-list">
        {list.map((s) => {
          const info = PM.splitInfo(s)
          const lastPaid = Object.values(s.paid).sort().pop()
          return (
            <div className="history-row" key={s.id}>
              <div>
                <strong>{s.name}</strong><br />
                <small>{PM.fdate(s.date, true)} · paid by {s.paidBy}{info.status === 'settled' && lastPaid ? ` · settled ${PM.fdate(lastPaid)}` : ''}</small>
              </div>
              <b>{M(s.total)}</b>
              <span className={`status-badge ${info.status}`}>{info.status === 'partial' ? `${info.done} of ${info.total} paid` : LABEL[info.status]}</span>
              <button className="remove-item" aria-label={`Delete ${s.name}`} onClick={() => remove(s)}>×</button>
            </div>
          )
        })}
        {!list.length && <p style={{ color: 'var(--muted)' }}>No splits yet. Use Split Expense to create one.</p>}
      </div>

      <div className="tracker-sub">Pending splits <small>{pending.length} open</small></div>
      <div id="splitPending" className="pending-grid">
        {pending.map((s) => <PendingCard key={s.id} s={s} people={d.people} highlight={!!friend && friend in s.shares} />)}
        {!pending.length && <p style={{ color: 'var(--muted)' }}>Nothing pending. Every split is settled. 🎉</p>}
      </div>
    </div>
  )
}
