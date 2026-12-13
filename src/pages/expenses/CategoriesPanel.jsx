import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'
import Sf from '../../components/Sf.jsx'

const KNOWN_BG = ['food', 'education', 'transport', 'entertainment', 'subscription', 'health']
const bgClass = (name) => `${KNOWN_BG.includes(name.toLowerCase()) ? name.toLowerCase() : 'subscription'}-bg`

export default function CategoriesPanel() {
  const d = useData()
  const ui = useUI()
  const share = Object.fromEntries(PM.stats().byCat.map((x) => [x.name, x.pct]))

  const add = async () => {
    const v = await ui.form({
      title: 'Add category',
      fields: [
        { name: 'name', label: 'Name', maxLength: 20, required: true },
        { name: 'emoji', label: 'Emoji', value: '🏷️', maxLength: 4 },
      ],
      validate: (x) => (x.name.trim() ? '' : 'Enter a category name.'),
    })
    if (!v) return
    try {
      PM.addCategory(v.name, v.emoji)
      ui.toast(`Added “${v.name.trim()}”`)
    } catch (err) {
      ui.error(err.message)
    }
  }
  const remove = async (c) => {
    const used = PM.categoryUsage(c.name)
    if (used) {
      const ok = await ui.confirm({ title: `Remove “${c.name}”?`, message: `${used} transaction(s) use it. They will move to Others.`, danger: true, confirmLabel: 'Remove' })
      if (!ok) return
    }
    try {
      PM.removeCategory(c.name)
      ui.toast(`Removed “${c.name}”`)
    } catch (err) {
      ui.error(err.message)
    }
  }
  const limit = async (c) => {
    const v = await ui.form({
      title: `${c.emoji} ${c.name} limit`,
      message: `Spending limit for each ${d.settings.budgetCycle.replace('ly', '')} cycle. Enter 0 to remove the limit. You get a warning at 80% and 100%.`,
      fields: [{ name: 'amount', label: 'Limit', type: 'number', min: 0, step: '0.01', value: d.catBudgets?.[c.name] ?? '' }],
      validate: (x) => (Number(x.amount) >= 0 && x.amount !== '' ? '' : 'Enter 0 or a positive amount.'),
    })
    if (!v) return
    try {
      PM.setCategoryBudget(c.name, v.amount)
      ui.toast(Number(v.amount) ? `Limit set for ${c.name}` : `Limit removed for ${c.name}`)
    } catch (err) {
      ui.error(err.message)
    }
  }

  return (
    <div className="panel" id="categories">
      <div className="panel-header">
        <div><h3>Categories</h3><small className="panel-subtitle">Organise your spending and set limits</small></div>
        <span className="panel-icon blue-icon"><i className="ph ph-squares-four" /></span>
      </div>
      <div id="categoryList" className="category-manager-list">
        {d.categories.map((c) => {
          const s = PM.catBudgetStatus(c.name)
          return (
            <div key={c.name}>
              <span className={`category-badge ${bgClass(c.name)}`}>{c.emoji}</span>
              <span>
                {c.name}
                {s && (
                  <small style={{ display: 'block', color: s.pct >= 1 ? 'var(--coral)' : s.pct >= 0.8 ? 'var(--peach)' : 'var(--muted)' }}>
                    {PM.money(s.spent)} of {PM.money(s.limit)}
                  </small>
                )}
              </span>
              <b>{share[c.name] || 0}%</b>
              <button className="remove-category" aria-label={`Set limit for ${c.name}`} title="Set spending limit" onClick={() => limit(c)}><i className="ph ph-gauge" /></button>
              <button className="remove-category" aria-label={`Remove ${c.name}`} onClick={() => remove(c)}><i className="ph ph-trash" /></button>
            </div>
          )
        })}
      </div>
      <button className="add-inline-button" id="addCategoryButton" onClick={add}><Sf name="plus" /> Add Category</button>
    </div>
  )
}
