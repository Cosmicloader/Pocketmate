import { cleanPhone } from '../../lib/phone.js'
import { useState } from 'react'
import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'

const FACES = ['🙋', '👨🏻', '👨🏽', '👩🏻']
const M = PM.money

/** Split an expense equally or with custom amounts. Shares always add up to the exact total. */
export default function SplitForm() {
  const d = useData()
  const ui = useUI()
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState('You')
  const [personName, setPersonName] = useState('')
  const [personPhone, setPersonPhone] = useState('')
  const [left, setLeft] = useState([]) // friends currently left OUT of the split ("You" is always in)
  const [mode, setMode] = useState('equal')
  const [custom, setCustom] = useState({})
  const [result, setResult] = useState(null) // the calculated (not yet saved) split
  const [saved, setSaved] = useState('')

  const participants = d.people.filter((p) => p === 'You' || !left.includes(p))
  const payer = participants.includes(paidBy) ? paidBy : 'You'

  const toggle = (p) => {
    if (p === 'You') return
    setLeft(left.includes(p) ? left.filter((x) => x !== p) : [...left, p])
    setResult(null)
  }
  const addPerson = () => {
    if (personPhone.trim() && !cleanPhone(personPhone)) return ui.error('Enter a 10-digit number, or include the country code.')
    if (PM.addPerson(personName)) {
      const added = d.people[d.people.length - 1] // addPerson appends the trimmed name
      if (personPhone.trim()) PM.setPhone(added, personPhone)
      setPersonName('')
      setPersonPhone('')
    } else if (personName.trim()) ui.error('That name is empty or already in your list.')
  }

  const calculate = (e) => {
    e.preventDefault()
    const total = Math.round((Number(amount) || 0) * 100) / 100
    const title = name.trim()
    if (!title || !(total > 0)) return ui.error('Enter a name and an amount above 0.')
    if (participants.length < 2) return ui.error('Pick at least one friend to split with.')
    let shares
    if (mode === 'equal') shares = PM.splitEqual(total, participants)
    else {
      shares = Object.fromEntries(participants.map((p) => [p, Math.round((Number(custom[p]) || 0) * 100) / 100]))
      if (Math.round(Object.values(shares).reduce((a, b) => a + b, 0) * 100) !== Math.round(total * 100)) {
        return ui.error(`Custom amounts must add up to ${M(total)}.`)
      }
    }
    setSaved('')
    setResult({ name: title, total, paidBy: payer, shares, mode })
  }

  const save = () => {
    if (!result) return ui.error('Calculate the split first.')
    const rec = PM.saveSplit({ name: result.name, total: result.total, paidBy: result.paidBy, shares: result.shares })
    setSaved(`Saved “${rec.name}”. Track who has paid in the Split Tracker below.`)
    ui.toast(`Split “${rec.name}” saved`)
    setResult(null)
    setName('')
    setAmount('')
    setCustom({})
    setTimeout(() => document.getElementById('splits')?.scrollIntoView({ behavior: 'smooth' }), 150)
  }

  return (
    <div className="panel split-expense-panel" id="split-expense">
      <div className="panel-header">
        <div><h3>Split Expense</h3><small className="panel-subtitle">Equal or custom shared costs</small></div>
        <span className="panel-icon pink-icon"><i className="ph ph-users-three" /></span>
      </div>
      <form id="splitForm" className="settings-form" onSubmit={calculate}>
        <label>Expense Name
          <input id="splitName" type="text" placeholder="e.g. Pizza Party" required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>Total Amount
          <div className="input-prefix">
            <span>{M(0).replace(/\d.*/, '')}</span>
            <input id="splitAmount" type="number" placeholder="0" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
        </label>
        <label>Paid By
          <select id="paidBy" value={payer} onChange={(e) => setPaidBy(e.target.value)}>
            {participants.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <div className="participant-editor">
          <input id="personName" type="text" placeholder="Add a person" value={personName} onChange={(e) => setPersonName(e.target.value)} />
          <input type="tel" aria-label="WhatsApp number" placeholder="WhatsApp (optional)" value={personPhone} onChange={(e) => setPersonPhone(e.target.value)} />
          <button className="btn-soft" id="addPersonButton" type="button" onClick={addPerson}>Add</button>
        </div>
        <div id="participantsList" className="participants-list">
          {d.people.map((p, i) => {
            const on = participants.includes(p)
            return (
              <span
                key={p}
                className={`person-chip ${on ? 'is-on' : 'is-off'}`}
                data-toggle={p}
                role="button"
                tabIndex={p === 'You' ? undefined : 0}
                aria-pressed={on}
                title={p === 'You' ? 'You are always in the split' : 'Tap to include or leave out'}
                onClick={() => toggle(p)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(p) } }}
              >
                {FACES[i % 4]} {p}
              </span>
            )
          })}
        </div>
        <div className="split-options">
          <button type="button" className={mode === 'equal' ? 'active' : undefined} data-mode="equal" onClick={() => { setMode('equal'); setResult(null) }}>Equal Split</button>
          <button type="button" className={mode === 'custom' ? 'active' : undefined} data-mode="custom" onClick={() => { setMode('custom'); setResult(null) }}>Custom Split</button>
        </div>
        <div id="customAmounts">
          {mode === 'custom' && participants.map((p) => (
            <label className="settings-form" key={p}>
              <span>{p} custom amount</span>
              <input className="custom-person" type="number" min="0" step=".01" value={custom[p] ?? 0} onChange={(e) => setCustom({ ...custom, [p]: e.target.value })} />
            </label>
          ))}
        </div>
        <button className="btn-primary" type="submit">Calculate Split <i className="ph ph-calculator" /></button>
      </form>
      <div id="splitResult" className="split-result">
        {saved && <div className="split-result-title">{saved}</div>}
        {result && (
          <>
            <div className="split-result-title">{result.name} · {result.mode === 'equal' ? 'Equal' : 'Custom'} split</div>
            <div className="split-people">
              {participants.map((p, i) => (
                <div className="split-person" key={p}>
                  <i className="avatar-mini">{FACES[i % 4]}</i><span>{p}</span><b>{M(result.shares[p])}</b>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <button id="saveSplitButton" className="btn-soft" type="button" onClick={save}>Save Split</button>
    </div>
  )
}
