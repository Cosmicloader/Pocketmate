import { useState } from 'react'
import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'
import { suggestCategory } from '../../lib/quickAdd.js'

const ACCOUNTS = ['Cash', 'UPI', 'Card', 'Bank']

const blank = (categories) => ({ type: 'Expense', category: categories[0]?.name ?? 'Others', amount: '', date: PM.today(), description: '', account: 'Cash' })

/**
 * Add / edit a transaction. The parent gives this component a `key`, so switching between "new" and
 * "editing <id>" remounts it with fresh state (no effect needed to copy props into state).
 */
export default function TransactionForm({ editing, onDone }) {
  const d = useData()
  const ui = useUI()
  const [touchedCat, setTouchedCat] = useState(!!editing) // stop auto-suggesting once the user picks a category
  const [form, setForm] = useState(() =>
    editing ? { type: editing.type, category: editing.category, amount: String(editing.amount), date: editing.date, description: editing.description, account: editing.account || 'Cash' } : blank(d.categories),
  )
  const [msg, setMsg] = useState(editing ? { text: 'Editing: change the fields and save.' } : null)
  const pre = editing ? 'edit-' : '' // unique ids while the pop-up is open
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const setDescription = (e) => {
    const description = e.target.value
    const guess = !touchedCat && form.type === 'Expense' ? suggestCategory(description, d.categories, d.transactions) : null
    setForm({ ...form, description, category: guess || form.category })
  }
  const setCategory = (e) => {
    setTouchedCat(true)
    set('category')(e)
  }

  const limitWarning = (cat) => {
    const s = PM.catBudgetStatus(cat)
    if (!s) return
    if (s.pct >= 1) ui.toast(`${cat} is over its ${PM.money(s.limit)} limit`, { kind: 'bad' })
    else if (s.pct >= 0.8) ui.toast(`${cat} has used ${Math.round(s.pct * 100)}% of its limit`)
  }

  const onSubmit = (e) => {
    e.preventDefault()
    try {
      if (editing) PM.updateTx(editing.id, form)
      else PM.addTx(form)
      setMsg({ text: editing ? 'Transaction updated.' : 'Transaction added.' })
      ui.toast(editing ? 'Transaction updated' : 'Transaction added')
      if (form.type === 'Expense') limitWarning(form.category)
      if (editing) onDone()
      else { setForm(blank(d.categories)); setTouchedCat(false) }
    } catch (err) {
      setMsg({ text: err.message, bad: true })
    }
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <div><h3>{editing ? 'Edit Transaction' : 'Add Transaction'}</h3><small className="panel-subtitle">Keep your records current</small></div>
        <span className="panel-icon purple-icon"><i className="ph ph-plus" /></span>
      </div>
      <form id={pre + 'transactionForm'} className="settings-form" onSubmit={onSubmit}>
        <label>Type
          <select id={pre + 'transactionType'} value={form.type} onChange={set('type')}>
            <option>Expense</option>
            <option>Income</option>
          </select>
        </label>
        <label>Category
          <select id={pre + 'transactionCategory'} value={form.category} onChange={setCategory} disabled={form.type === 'Income'}>
            {d.categories.map((c) => <option key={c.name}>{c.name}</option>)}
          </select>
        </label>
        <label>Amount
          <div className="input-prefix">
            <span>{PM.money(0).replace(/\d.*/, '')}</span>
            <input id={pre + 'transactionAmount'} type="number" min="0" step=".01" placeholder="0.00" required value={form.amount} onChange={set('amount')} />
          </div>
        </label>
        <label>Date<input id={pre + 'transactionDate'} type="date" required max={PM.today()} value={form.date} onChange={set('date')} /></label>
        <label>Description<input id={pre + 'transactionDescription'} type="text" placeholder="Enter description" value={form.description} onChange={setDescription} /></label>
        <label>Account
          <select id={pre + 'transactionAccount'} value={form.account} onChange={set('account')}>
            {ACCOUNTS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <p id={pre + 'txMsg'} className="status-message" role="alert" style={{ color: msg?.bad ? 'var(--coral)' : undefined }}>{msg?.text}</p>
        <button className="btn-primary" type="submit">
          {editing ? 'Save changes ' : 'Add Transaction '}<i className="ph ph-arrow-right" />
        </button>
      </form>
    </div>
  )
}
