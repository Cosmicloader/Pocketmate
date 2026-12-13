import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'
import Sf from '../../components/Sf.jsx'

export default function RecurringPanel() {
  const d = useData()
  const ui = useUI()

  const add = async () => {
    const v = await ui.form({
      title: 'Add recurring transaction',
      message: 'Posted automatically every time its date arrives, e.g. monthly allowance or rent.',
      fields: [
        { name: 'type', label: 'Type', type: 'select', options: ['Expense', 'Income'], value: 'Expense' },
        { name: 'description', label: 'Description', maxLength: 80, required: true },
        { name: 'amount', label: 'Amount', type: 'number', min: 1, step: '0.01', required: true },
        { name: 'category', label: 'Category (expenses only)', type: 'select', options: d.categories.map((c) => c.name), value: d.categories[0]?.name },
        { name: 'freq', label: 'Repeats', type: 'select', options: ['monthly', 'weekly'], value: 'monthly' },
        { name: 'start', label: 'First date', type: 'date', value: PM.today(), required: true },
      ],
      validate: (x) => (x.description.trim() && Number(x.amount) > 0 && x.start ? '' : 'Enter a description, an amount above 0 and a start date.'),
    })
    if (!v) return
    try {
      PM.addRecurring({ ...v, account: 'Bank' })
      ui.toast('Recurring transaction added')
    } catch (err) {
      ui.error(err.message)
    }
  }
  const remove = async (r) => {
    if (await ui.confirm({ title: `Stop “${r.description}”?`, message: 'Transactions already posted stay in your history.', danger: true, confirmLabel: 'Stop' })) {
      PM.removeRecurring(r.id)
      ui.toast('Recurring transaction removed')
    }
  }

  return (
    <div className="panel" id="recurring">
      <div className="panel-header">
        <div><h3>Recurring</h3><small className="panel-subtitle">Allowance, rent and other repeats</small></div>
        <button className="add-inline-button" id="addRecurringButton" type="button" onClick={add}><Sf name="plus" /> Add</button>
      </div>
      <div className="goals-manager-list">
        {d.recurring.map((r) => (
          <div className="goal-manager-item" key={r.id}>
            <div className="goal-manager-title">
              <span className="row-icon"><i className="ph ph-arrows-clockwise" /></span><strong>{r.description}</strong>
              <b>{r.type === 'Income' ? '+' : '-'}{PM.money(r.amount)} · {r.freq} · next {PM.fdate(r.next)}</b>
              <button className="sf-btn rose" title="Stop" aria-label={`Stop ${r.description}`} onClick={() => remove(r)}><Sf name="xmark" /></button>
            </div>
          </div>
        ))}
        {!d.recurring.length && <p style={{ color: 'var(--muted)' }}>Nothing repeats yet.</p>}
      </div>
    </div>
  )
}
