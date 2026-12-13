import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

const UIContext = createContext(null)
let seq = 0

/**
 * App-wide dialogs and toasts. Replaces window.alert / confirm / prompt with promise-based helpers:
 *   const ok = await ui.confirm({ title, message, danger })       -> true / false
 *   const v  = await ui.form({ title, fields, submitLabel })      -> { field: value } or null
 *   ui.toast('Saved')  |  ui.toast('Deleted', { action: { label: 'Undo', run } })
 */
export function UIProvider({ children }) {
  const [dialog, setDialog] = useState(null)
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts((l) => l.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (text, opts = {}) => {
      const id = ++seq
      setToasts((l) => [...l.slice(-3), { id, text, kind: opts.kind || 'ok', action: opts.action }])
      timers.current.set(id, setTimeout(() => dismiss(id), opts.action ? 6500 : 3500))
      return id
    },
    [dismiss],
  )

  // The data core reports storage failures with a window event (it has no access to React).
  useEffect(() => {
    const onErr = (e) => toast(e.detail, { kind: 'bad' })
    window.addEventListener('pm:error', onErr)
    return () => window.removeEventListener('pm:error', onErr)
  }, [toast])

  const open = useCallback((spec) => new Promise((resolve) => setDialog({ ...spec, resolve })), [])
  const close = useCallback((value) => {
    setDialog((d) => {
      d?.resolve(value)
      return null
    })
  }, [])

  const value = useMemo(
    () => ({
      toast,
      error: (text) => toast(text, { kind: 'bad' }),
      confirm: (o) => open({ type: 'confirm', ...o }),
      form: (o) => open({ type: 'form', ...o }),
    }),
    [toast, open],
  )

  return (
    <UIContext.Provider value={value}>
      {children}
      {dialog && <Dialog dialog={dialog} close={close} />}
      <div className="pm-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pm-toast ${t.kind}`}>
            <span>{t.text}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="x" aria-label="Dismiss" onClick={() => dismiss(t.id)}>×</button>
          </div>
        ))}
      </div>
    </UIContext.Provider>
  )
}

function Dialog({ dialog, close }) {
  const ref = useRef(null)
  const [values, setValues] = useState(() => Object.fromEntries((dialog.fields || []).map((f) => [f.name, f.value ?? (f.type === 'checkbox' ? false : f.type === 'select' ? f.options[0] : '')])))
  const [err, setErr] = useState('')
  const isForm = dialog.type === 'form'

  // Escape closes; focus goes to the first field (or the confirm button) and Tab stays inside the dialog.
  useEffect(() => {
    const prev = document.activeElement
    const el = ref.current
    el?.querySelector('input:not([type=checkbox]), select, textarea, button[type=submit]')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') close(isForm ? null : false)
      if (e.key !== 'Tab' || !el) return
      const f = [...el.querySelectorAll('button, input, select, textarea')].filter((x) => !x.disabled)
      if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [close, isForm])

  const submit = (e) => {
    e.preventDefault()
    if (isForm && dialog.validate) {
      const msg = dialog.validate(values)
      if (msg) return setErr(msg)
    }
    close(isForm ? values : true)
  }

  return (
    <div className="pm-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && close(isForm ? null : false)}>
      <form className="pm-dialog" role="dialog" aria-modal="true" aria-label={dialog.title} ref={ref} onSubmit={submit}>
        <h3>{dialog.title}</h3>
        {dialog.message && <p className="pm-dialog-msg">{dialog.message}</p>}
        {isForm &&
          dialog.fields.map((f) =>
            f.type === 'checkbox' ? (
              <label className="pm-check" key={f.name}>
                <input type="checkbox" checked={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.checked })} />
                <span>{f.label}</span>
              </label>
            ) : (
              <label className="pm-field" key={f.name}>
                {f.label}
                {f.type === 'select' ? (
                  <select value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}>
                    {f.options.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : (
                  <input
                    type={f.type || 'text'}
                    value={values[f.name]}
                    placeholder={f.placeholder}
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    maxLength={f.maxLength}
                    required={f.required}
                    onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                  />
                )}
              </label>
            ),
          )}
        {err && <p className="pm-dialog-err" role="alert">{err}</p>}
        <div className="pm-dialog-actions">
          <button type="button" className="pm-btn pm-btn-soft" onClick={() => close(isForm ? null : false)}>Cancel</button>
          <button type="submit" className={`pm-btn ${dialog.danger ? 'pm-btn-danger' : 'pm-btn-primary'}`}>
            {dialog.submitLabel || dialog.confirmLabel || (isForm ? 'Save' : 'Confirm')}
          </button>
        </div>
      </form>
    </div>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUI() {
  const ctx = useContext(UIContext)
  if (!ctx) throw new Error('useUI must be used inside <UIProvider>')
  return ctx
}
