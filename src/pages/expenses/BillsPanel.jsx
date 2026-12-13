import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'
import Sf from '../../components/Sf.jsx'
import { billIcon } from '../../lib/billIcon.js'

const fields = (b = {}) => [
  { name: 'name', label: 'Bill name', value: b.name ?? '', maxLength: 30, required: true },
  { name: 'amount', label: 'Amount', type: 'number', min: 1, step: '0.01', value: b.amount ?? '', required: true },
  { name: 'day', label: 'Due day of month (1-31)', type: 'number', min: 1, max: 31, value: b.day ?? 1, required: true },
  { name: 'auto', label: 'Autopay (book it automatically on the due day)', type: 'checkbox', value: !!b.auto },
]
const check = (x) => (x.name.trim() && Number(x.amount) > 0 && Number(x.day) >= 1 && Number(x.day) <= 31 ? '' : 'Enter a name, an amount above 0 and a day from 1 to 31.')

export default function BillsPanel() {
  const d = useData()
  const ui = useUI()
  const bills = d.bills.map((b) => ({ b, i: PM.dueInfo(b) })).sort((a, z) => a.i.diff - z.i.diff)

  const save = async (b) => {
    const v = await ui.form({ title: b ? `Edit ${b.name}` : 'Add bill', fields: fields(b), validate: check })
    if (!v) return
    try {
      if (b) PM.updateBill(b.id, v)
      else PM.addBill(v)
      ui.toast(b ? 'Bill updated' : 'Bill added')
    } catch (err) {
      ui.error(err.message)
    }
  }
  const remove = async (b) => {
    if (await ui.confirm({ title: `Remove ${b.name}?`, message: 'Past payments stay in your transaction history.', danger: true, confirmLabel: 'Remove' })) {
      PM.removeBill(b.id)
      ui.toast('Bill removed')
    }
  }
  const pay = (b) => {
    PM.payBill(b.id)
    ui.toast(`${b.name} marked paid`)
  }

  return (
    <div className="panel" id="upcoming-bills">
      <div className="panel-header">
        <div><h3>Upcoming Bills</h3><small className="panel-subtitle">Recurring payments</small></div>
        <button id="addBillButton" className="add-inline-button" type="button" onClick={() => save()}><Sf name="plus" /> Add Bill</button>
      </div>
      <div id="billsList" className="goals-manager-list">
        {bills.map(({ b, i }) => (
          <div className="goal-manager-item" key={b.id}>
            <div className="goal-manager-title">
              <span className="row-icon"><i className={`ph ${billIcon(b.name)}`} /></span><strong>{b.name}</strong><b>{PM.money(b.amount)} · {i.text}</b>
              <button className="sf-btn mint" title="Mark paid" aria-label={`Mark ${b.name} paid`} onClick={() => pay(b)}><Sf name="check" /></button>
              <button className="sf-btn sky" title="Edit" aria-label={`Edit ${b.name}`} onClick={() => save(b)}><Sf name="pencil" /></button>
              <button className="sf-btn rose" title="Remove" aria-label={`Remove ${b.name}`} onClick={() => remove(b)}><Sf name="xmark" /></button>
            </div>
          </div>
        ))}
        {!bills.length && <p style={{ color: 'var(--muted)' }}>No bills yet.</p>}
      </div>
    </div>
  )
}
