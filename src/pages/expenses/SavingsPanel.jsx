import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'
import Sf from '../../components/Sf.jsx'
import { monthsText } from '../../lib/billIcon.js'

const M = PM.money

/** Goals (personal) and Pools (shared) share the same behaviour, so one component serves both. */
export default function SavingsPanel({ kind }) {
  const d = useData()
  const ui = useUI()
  const isGoal = kind === 'goals'
  const word = isGoal ? 'Goal' : 'Pool'
  const list = d[kind]
  const pace = isGoal ? PM.pace() : 0
  const cls = isGoal ? 'goal' : 'pool'

  const run = (fn, ok) => {
    try {
      fn()
      if (ok) ui.toast(ok)
    } catch (err) {
      ui.error(err.message)
    }
  }
  const add = async () => {
    const v = await ui.form({
      title: `Add ${word.toLowerCase()}`,
      fields: [
        { name: 'name', label: `${word} name`, maxLength: 30, required: true },
        { name: 'target', label: 'Target amount', type: 'number', min: 1, step: '0.01', value: 10000, required: true },
      ],
      validate: (x) => (x.name.trim() && Number(x.target) > 0 ? '' : 'Enter a name and a target above 0.'),
    })
    if (v) run(() => PM.addSaving(kind, v.name, v.target), `${word} added`)
  }
  const edit = async (it) => {
    const v = await ui.form({
      title: `Edit ${it.name}`,
      fields: [
        { name: 'name', label: 'Name', value: it.name, maxLength: 30, required: true },
        { name: 'target', label: 'Target amount', type: 'number', min: 1, step: '0.01', value: it.target, required: true },
      ],
      validate: (x) => (x.name.trim() && Number(x.target) > 0 ? '' : 'Enter a name and a target above 0.'),
    })
    if (v) run(() => PM.editSaving(kind, it.id, v), `${word} updated`)
  }
  const move = async (it, withdraw) => {
    const v = await ui.form({
      title: `${withdraw ? 'Withdraw from' : 'Add money to'} ${it.name}`,
      message: withdraw ? `Saved so far: ${M(it.saved)}` : `${M(it.target - it.saved > 0 ? it.target - it.saved : 0)} left to reach the target.`,
      fields: [{ name: 'amount', label: 'Amount', type: 'number', min: 0.01, step: '0.01', required: true }],
      validate: (x) => (Number(x.amount) > 0 ? '' : 'Enter an amount greater than 0.'),
      submitLabel: withdraw ? 'Withdraw' : 'Add',
    })
    if (!v) return
    run(() => (withdraw ? PM.withdrawSaving(kind, it.id, v.amount) : PM.topUpSaving(kind, it.id, v.amount)), withdraw ? 'Withdrawn' : 'Money added')
  }
  const remove = async (it) => {
    if (await ui.confirm({ title: `Remove “${it.name}”?`, message: `${M(it.saved)} saved here will no longer be tracked.`, danger: true, confirmLabel: 'Remove' })) {
      PM.removeSaving(kind, it.id)
      ui.toast(`${word} removed`)
    }
  }

  return (
    <div className={`panel ${isGoal ? 'goals-panel' : 'pools-panel'}`} id={kind}>
      <div className="panel-header">
        <div><h3>{isGoal ? 'Goals' : 'Pools'}</h3><small className="panel-subtitle">{isGoal ? 'Your personal targets' : 'Shared saving targets'}</small></div>
        <button id={`add${word}Button`} className="add-inline-button" type="button" onClick={add}><Sf name="plus" /> Add {word}</button>
      </div>
      <div id={`${kind}List`} className={isGoal ? 'goals-manager-list' : 'pools-manager-list'}>
        {list.map((g) => {
          const p = Math.min(100, (g.saved / g.target) * 100)
          const rem = g.target - g.saved
          return (
            <div className={`${cls}-manager-item`} key={g.id}>
              <div className={`${cls}-manager-title`}>
                <span className="row-icon">{g.emoji}</span><strong>{g.name}</strong><b>{M(g.saved)} / {M(g.target)}</b>
                <button className="sf-btn mint" title="Add money" aria-label={`Add money to ${g.name}`} onClick={() => move(g, false)}><Sf name="plus" /></button>
                <button className="sf-btn butter" title="Withdraw" aria-label={`Withdraw from ${g.name}`} onClick={() => move(g, true)}><Sf name="minus" /></button>
                <button className="sf-btn sky" title="Edit" aria-label={`Edit ${g.name}`} onClick={() => edit(g)}><Sf name="pencil" /></button>
                <button className="sf-btn rose" title="Remove" aria-label={`Remove ${g.name}`} onClick={() => remove(g)}><Sf name="xmark" /></button>
              </div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${p}%` }} /></div>
              {isGoal && <small style={{ color: 'var(--muted)' }}>{rem <= 0 ? '🎉 Reached' : pace > 0 ? `About ${monthsText(Math.ceil(rem / pace))} at your pace` : ''}</small>}
            </div>
          )
        })}
        {!list.length && <p style={{ color: 'var(--muted)' }}>Nothing here yet.</p>}
      </div>
    </div>
  )
}
