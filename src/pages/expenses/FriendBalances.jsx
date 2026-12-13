import { useSearchParams } from 'react-router-dom'
import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'
import Sf from '../../components/Sf.jsx'

export default function FriendBalances() {
  const d = useData()
  const ui = useUI()
  const [params] = useSearchParams()
  const highlighted = params.get('friend')
  const rows = Object.entries(PM.balances())

  const remove = async (name) => {
    if (!(await ui.confirm({ title: `Remove ${name}?`, message: 'They disappear from the friends list. This only works when they are in no splits.', danger: true, confirmLabel: 'Remove' }))) return
    try {
      PM.removePerson(name)
      ui.toast(`${name} removed`)
    } catch (err) {
      ui.error(err.message)
    }
  }

  const savePhone = (name, value) => {
    try {
      PM.setPhone(name, value)
    } catch (err) {
      ui.error(err.message)
    }
  }

  return (
    <div className="panel" id="friends">
      <div className="panel-header"><div><h3>Friend Balances</h3><small className="panel-subtitle">Pending amounts only</small></div></div>
      <div id="friendsList" className="goals-manager-list">
        {rows.map(([name, v]) => (
          <div className="goal-manager-item" key={name} style={highlighted === name ? { outline: '2px solid var(--primary)', borderRadius: 12 } : undefined}>
            <div className="goal-manager-title">
              <span className="row-icon"><i className="ph ph-user" /></span><strong>{name}</strong>
              <b>{v > 0 ? `owes you ${PM.money(v)}` : v < 0 ? `you owe ${PM.money(-v)}` : 'all settled'}</b>
              <button className="sf-btn rose" title="Remove" aria-label={`Remove ${name}`} onClick={() => remove(name)}><Sf name="xmark" /></button>
            </div>
            <input type="tel" aria-label={`WhatsApp number for ${name}`} placeholder="WhatsApp number (optional)" defaultValue={(d.phones || {})[name] || ''} onBlur={(e) => savePhone(name, e.target.value)} />
          </div>
        ))}
        {!rows.length && <p style={{ color: 'var(--muted)' }}>Add a friend in Split Expense to start tracking.</p>}
      </div>
    </div>
  )
}
