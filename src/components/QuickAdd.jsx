import { useEffect, useMemo, useRef, useState } from 'react'
import { PM } from '../lib/pmCore.js'
import { parseQuick } from '../lib/quickAdd.js'
import { useData } from '../hooks/useData.js'
import { useUI } from '../context/UIContext.jsx'
import Sf from './Sf.jsx'

/**
 * Floating "+" button (also the N key) on every signed-in page. Type a sentence such as
 * "coffee 120 upi yesterday" and the transaction is parsed, previewed and saved in one step.
 */
export default function QuickAdd() {
  const d = useData()
  const ui = useUI()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [cat, setCat] = useState('') // manual category override
  const input = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      const el = document.activeElement
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
      if (e.key.toLowerCase() === 'n' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('.pm-overlay')) {
        e.preventDefault()
        setOpen(true)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  const parsed = useMemo(() => (text.trim() ? parseQuick(text, { categories: d.categories, transactions: d.transactions }) : null), [text, d.categories, d.transactions])
  const final = parsed && !parsed.error ? { ...parsed, category: parsed.type === 'Income' ? 'Income' : cat || parsed.category } : null

  const close = () => {
    setOpen(false)
    setText('')
    setCat('')
  }
  const submit = (e) => {
    e.preventDefault()
    if (!final) return ui.error(parsed?.error || 'Type something like “coffee 120 upi”.')
    try {
      PM.addTx(final)
      ui.toast(`${final.type === 'Income' ? 'Income' : 'Expense'} of ${PM.money(final.amount)} added`)
      const s = final.type === 'Expense' ? PM.catBudgetStatus(final.category) : null
      if (s && s.pct >= 0.8) ui.toast(`${final.category} has used ${Math.round(s.pct * 100)}% of its limit`, { kind: s.pct >= 1 ? 'bad' : 'ok' })
      close()
    } catch (err) {
      ui.error(err.message)
    }
  }

  return (
    <>
      <button type="button" className="pm-fab" aria-label="Quick add a transaction (N)" title="Quick add (N)" onClick={() => setOpen(true)}><Sf name="plus" bare /></button>
      {open && (
        <div className="pm-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <form className="pm-dialog" role="dialog" aria-modal="true" aria-label="Quick add" onSubmit={submit}>
            <h3>Quick add</h3>
            <p className="pm-dialog-msg">Type it the way you would say it, e.g. <em>coffee 120 upi yesterday</em> or <em>stipend 5000 bank</em>.</p>
            <input ref={input} className="pm-quick-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="lunch 180 cash" aria-label="Describe the transaction" />
            {parsed?.error && <p className="pm-dialog-err" role="alert">{parsed.error}</p>}
            {final && (
              <div className="pm-preview" aria-live="polite">
                <b className={final.type === 'Income' ? 'positive' : 'negative'}>{final.type === 'Income' ? '+' : '-'}{PM.money(final.amount)}</b>
                <span>{final.description}</span>
                <span className="pill">{final.account}</span>
                <span className="pill">{PM.fdate(final.date, true)}</span>
                {final.type === 'Expense' ? (
                  <select value={final.category} onChange={(e) => setCat(e.target.value)} aria-label="Category">
                    {d.categories.map((c) => <option key={c.name}>{c.name}</option>)}
                  </select>
                ) : <span className="pill">Income</span>}
              </div>
            )}
            <div className="pm-dialog-actions">
              <button type="button" className="pm-btn pm-btn-soft" onClick={close}>Cancel</button>
              <button type="submit" className="pm-btn pm-btn-primary" disabled={!final}>Add transaction</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
