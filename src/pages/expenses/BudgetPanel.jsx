import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'

export default function BudgetPanel() {
  const d = useData()
  const ui = useUI()
  const st = PM.stats()
  const M = PM.money

  const edit = async () => {
    const v = await ui.form({
      title: `Set your ${d.settings.budgetCycle} budget`,
      message: 'This is your spending guardrail for the cycle chosen in Settings.',
      fields: [{ name: 'amount', label: 'Budget amount', type: 'number', min: 1, step: '0.01', value: d.budget || '', required: true }],
      validate: (x) => (Number(x.amount) > 0 ? '' : 'Enter an amount greater than 0.'),
    })
    if (!v) return
    try {
      PM.setBudget(v.amount)
      ui.toast('Budget updated')
    } catch (err) {
      ui.error(err.message)
    }
  }

  return (
    <div className="panel" id="monthly-budget">
      <div className="panel-header">
        <div><h3>{d.settings.budgetCycle[0].toUpperCase() + d.settings.budgetCycle.slice(1)} Budget</h3><small className="panel-subtitle">Your spending guardrail</small></div>
        <span className="panel-icon orange-icon"><i className="ph ph-wallet" /></span>
      </div>
      <div className="budget-display"><span>Allocated budget</span><strong id="budgetValue">{st.budget ? M(st.budget) : 'Not set'}</strong></div>
      <div className="budget-visual">
        <div className="budget-track">
          <div id="budgetFill" style={{ width: `${Math.min(100, st.usage * 100)}%`, background: st.usage > 1 ? 'var(--coral)' : undefined }} />
        </div>
        <b id="budgetPercent">{st.budget ? `${Math.round(st.usage * 100)}%` : '–'}</b>
      </div>
      <div className="budget-split">
        <span>Spent<strong id="budgetSpent">{M(st.expense)}</strong></span>
        <span>Remaining<strong id="budgetLeft">{M(st.left)}</strong></span>
      </div>
      <button className="btn-soft" id="editBudgetButton" type="button" onClick={edit}>Edit Budget</button>
    </div>
  )
}
