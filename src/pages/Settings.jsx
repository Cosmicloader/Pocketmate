import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PM } from '../lib/pmCore.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { useData } from '../hooks/useData.js'
import { useUI } from '../context/UIContext.jsx'
import { usePage } from '../hooks/usePage.js'
import ContactDock from '../components/ContactDock.jsx'

const focusField = (id) => document.getElementById(id)?.focus()
const bad = (m) => ({ text: m, bad: true })
const Status = ({ msg, id }) => <p id={id} className="status-message" style={{ color: msg?.bad ? 'var(--coral)' : undefined }}>{msg?.text}</p>

function ProfileForm() {
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({ name: user.name, email: user.email, accountType: user.accountType || 'Student account' })
  const [msg, setMsg] = useState(null)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const memberSince = new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const onSubmit = async (e) => {
    e.preventDefault()
    try {
      const r = await updateProfile(form)
      setMsg({ text: r.emailPending ? 'Saved. We sent a confirmation link to your new email address; the change applies once you open it.' : 'Profile details saved.' })
    } catch (err) {
      setMsg(bad(err.message))
    }
  }
  return (
    <form id="profileForm" className="profile-grid" onSubmit={onSubmit}>
      <label className="field">Full name<input id="profileName" required value={form.name} onChange={set('name')} /></label>
      <label className="field">Email address<input id="profileEmail" type="email" required value={form.email} onChange={set('email')} /></label>
      <label className="field">Username<input id="profileUsername" readOnly value={user.email.split('@')[0]} /></label>
      <label className="field">Account type
        <select id="profileType" value={form.accountType} onChange={set('accountType')}>
          <option>Personal account</option>
          <option>Student account</option>
        </select>
      </label>
      <label className="field full">Member since<input readOnly value={memberSince} /></label>
      <div className="action-row field full">
        <button className="btn-primary" type="submit">Save Profile</button>
        <Status id="profileStatus" msg={msg} />
      </div>
    </form>
  )
}

function PasswordForm() {
  const { changePassword } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState(null)

  // async/await: the current password is verified with the server before the new one is saved.
  const onSubmit = async (e) => {
    e.preventDefault()
    try {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
      setMsg({ text: 'Password changed.' })
    } catch (err) {
      setMsg(bad(err.message))
    }
  }
  return (
    <form id="pwForm" className="profile-grid" style={{ marginTop: 18 }} onSubmit={onSubmit}>
      <label className="field">Current password<input id="pwCur" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
      <label className="field">New password<input id="pwNew" type="password" minLength={8} autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} /></label>
      <div className="action-row field full">
        <button className="btn-soft" type="submit">Change password</button>
        <Status id="pwStatus" msg={msg} />
      </div>
    </form>
  )
}

function Tile({ icon, cls, title, hint, children }) {
  return (
    <div className="settings-tile">
      <div className={`settings-icon ${cls}`}><i className={`ph ${icon}`} /></div>
      <div className="settings-copy"><strong>{title}</strong><small>{hint}</small></div>
      {children}
    </div>
  )
}

function ButtonTile({ id, icon, cls, title, hint, onClick, danger }) {
  return (
    <button className={`settings-tile settings-button${danger ? ' danger-tile' : ''}`} id={id} type="button" onClick={onClick}>
      <div className={`settings-icon ${cls}`}><i className={`ph ${icon}`} /></div>
      <div className="settings-copy"><strong>{title}</strong><small>{hint}</small></div>
      <i className="ph ph-caret-right tile-arrow" />
    </button>
  )
}

export default function Settings() {
  usePage('PocketMate - Settings', 'app-body page-settings')
  const d = useData()
  const { user, logout, deleteAccount } = useAuth()
  const { theme, setTheme, textSize, setTextSize } = useTheme()
  const navigate = useNavigate()
  const ui = useUI()
  const backupRef = useRef(null)
  const csvRef = useRef(null)
  const dropdownRef = useRef(null)
  const [dockOpen, setDockOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dataMsg, setDataMsg] = useState(null)
  const [dangerMsg, setDangerMsg] = useState(null)

  // Close the profile dropdown when clicking anywhere else.
  useEffect(() => {
    const onDoc = (e) => dropdownRef.current && !dropdownRef.current.contains(e.target) && setMenuOpen(false)
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [])

  const leave = async () => {
    await logout()
    navigate('/home', { replace: true })
  }
  const askLogout = async () => {
    if (await ui.confirm({ title: 'Log out of PocketMate?', confirmLabel: 'Log out' })) leave()
  }

  const menu = (action) => (e) => {
    e.preventDefault()
    setMenuOpen(false)
    action()
  }

  const exportCsv = () => {
    PM.download(PM.csv(), 'pocketmate-transactions.csv', 'text/csv')
    setDataMsg({ text: `${d.transactions.length} transactions exported.` })
  }
  const exportPrefs = () => {
    const prefs = { theme, textSize, currency: d.settings.currency, budgetCycle: d.settings.budgetCycle, profile: { name: user.name, email: user.email, accountType: user.accountType } }
    PM.download(JSON.stringify(prefs, null, 2), 'pocketmate-preferences.json', 'application/json')
    setDataMsg({ text: 'Preferences backup downloaded.' })
  }
  const reset = async () => {
    if (!(await ui.confirm({ title: 'Reset account data?', message: 'This erases all your transactions, goals, pools, bills and splits. Your login stays. Tip: download a full backup first.', danger: true, confirmLabel: 'Erase everything' }))) return
    PM.resetData()
    PM.setSetting('onboarded', true)
    setDangerMsg({ text: 'Account data reset.' })
  }
  const remove = async () => {
    if (!(await ui.confirm({ title: 'Delete this account?', message: 'The account and all its data are permanently deleted from the database. This cannot be undone.', danger: true, confirmLabel: 'Delete account' }))) return
    try {
      await deleteAccount()
      navigate('/home', { replace: true })
    } catch (err) {
      ui.error(err.message)
    }
  }
  const backup = () => {
    PM.download(PM.exportAll(), `pocketmate-backup-${PM.today()}.json`, 'application/json')
    ui.toast('Full backup downloaded')
  }
  // Reads a chosen file as text, then hands it to the core (which validates it).
  const readFile = (e, run) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 5e6) return ui.error('That file is larger than 5 MB.')
    const r = new FileReader()
    r.onload = () => run(String(r.result))
    r.onerror = () => ui.error('Could not read that file.')
    r.readAsText(f)
  }
  const restore = (e) =>
    readFile(e, async (text) => {
      if (!(await ui.confirm({ title: 'Restore this backup?', message: 'Everything in your account is replaced by the backup file, on all your devices.', danger: true, confirmLabel: 'Restore' }))) return
      try {
        const r = PM.importAll(text)
        ui.toast(`Backup restored (${r.transactions} transactions)`)
      } catch (err) {
        ui.error(err.message)
      }
    })
  const importCsv = (e) =>
    readFile(e, (text) => {
      try {
        const r = PM.importCsv(text)
        ui.toast(`Imported ${r.added} transaction${r.added === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped} (duplicates or invalid rows)` : ''}`)
      } catch (err) {
        ui.error(err.message)
      }
    })

  return (
    <>
      <main className="main-content settings-page">
        <section className="settings-heading">
          <div>
            <p className="eyebrow-app">ACCOUNT &amp; PREFERENCES</p>
            <h1>Settings</h1>
            <p>Make PocketMate feel like yours.</p>
          </div>
          <div className="settings-profile">
            <span className="bitmoji-avatar">🧑🏻‍🎓</span>
            <span><strong id="headingName">{user.name}</strong><small>Personal account</small></span>
          </div>
        </section>

        <section className="profile-panel">
          <div className="panel-header">
            <div><h2>Profile Information</h2><small className="panel-subtitle">View and update your PocketMate profile.</small></div>
            <div className={`profile-dropdown${menuOpen ? ' open' : ''}`} id="profileDropdown" ref={dropdownRef}>
              <button type="button" className="profile-dropdown-toggle" aria-label="Profile menu" aria-haspopup="true" aria-expanded={menuOpen} style={{ border: 0, cursor: 'pointer' }} onClick={() => setMenuOpen(!menuOpen)}><i className="ph ph-user-circle" /></button>
              <div className="profile-dropdown-menu">
                <a href="#top" className="profile-dropdown-item" onClick={menu(() => window.scrollTo({ top: 0, behavior: 'smooth' }))}><i className="ph ph-user" /><span>View Profile</span></a>
                <a href="#edit" className="profile-dropdown-item" onClick={menu(() => focusField('profileName'))}><i className="ph ph-pencil-simple" /><span>Edit Profile</span></a>
                <a href="#account" className="profile-dropdown-item" onClick={menu(() => focusField('pwCur'))}><i className="ph ph-gear" /><span>Account Settings</span></a>
                <a href="#logout" className="profile-dropdown-item" onClick={menu(askLogout)}><i className="ph ph-sign-out" /><span>Log Out</span></a>
              </div>
            </div>
          </div>
          <ProfileForm key={user.id + user.email} />
          <PasswordForm />
        </section>

        <section className="settings-layout">
          <div className="settings-column">
            <div className="settings-group">
              <div className="settings-group-label">Appearance</div>
              <Tile icon="ph-sun-dim" cls="purple-icon" title="Appearance" hint="Use light or dark mode across PocketMate">
                <label className="master-theme-switch" aria-label="Dark mode">
                  <input id="masterThemeToggle" type="checkbox" checked={theme === 'dark'} onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')} />
                  <span />
                </label>
              </Tile>
              <Tile icon="ph-text-aa" cls="blue-icon" title="Text size" hint="Applied across the PocketMate website">
                <select className="settings-select" id="textSize" value={textSize} onChange={(e) => setTextSize(e.target.value)}>
                  <option value="comfortable">Comfortable</option>
                  <option value="large">Large</option>
                  <option value="compact">Compact</option>
                </select>
              </Tile>
            </div>
            <div className="settings-group">
              <div className="settings-group-label">Money</div>
              <Tile icon="ph-currency-circle-dollar" cls="green-icon" title="Currency" hint="Used throughout your account">
                <select className="settings-select" id="currencySelect" value={d.settings.currency} onChange={(e) => { PM.setSetting('currency', e.target.value); setDataMsg({ text: 'Currency set. Amounts are shown in the new symbol; no exchange-rate conversion is applied.' }) }}>
                  <option value="INR">₹ INR — Indian Rupee</option>
                  <option value="USD">$ USD — US Dollar</option>
                  <option value="EUR">€ EUR — Euro</option>
                  <option value="GBP">£ GBP — British Pound</option>
                </select>
              </Tile>
              <Tile icon="ph-calendar-blank" cls="orange-icon" title="Budget cycle" hint="Choose when your budget resets">
                <select className="settings-select" id="budgetCycle" value={d.settings.budgetCycle} onChange={(e) => { PM.setSetting('budgetCycle', e.target.value); setDataMsg({ text: 'Budget cycle updated. Re-check your budget amount on Expense Manager.' }) }}>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly — resets on the 1st</option>
                  <option value="yearly">Yearly</option>
                </select>
              </Tile>
            </div>
          </div>
          <div className="settings-column">
            <div className="settings-group">
              <div className="settings-group-label">Support</div>
              <ButtonTile id="contactSettingsButton" icon="ph-chat-circle-dots" cls="pink-icon" title="Contact us" hint="Questions, feedback, or grievances" onClick={() => setDockOpen(true)} />
              <ButtonTile id="helpButton" icon="ph-question" cls="blue-icon" title="Help centre" hint="Learn how to get more from PocketMate" onClick={() => setDockOpen(true)} />
            </div>
            <div className="settings-group">
              <div className="settings-group-label">Account</div>
              <ButtonTile id="logoutButton" icon="ph-sign-out" cls="red-icon" title="Log out" hint="Sign out of PocketMate" onClick={askLogout} danger />
            </div>
          </div>
        </section>

        <section className="data-panel">
          <div className="panel-header">
            <div><h2>Data &amp; Export</h2><small className="panel-subtitle">Download a copy of your PocketMate information.</small></div>
            <span className="settings-icon green-icon"><i className="ph ph-download-simple" /></span>
          </div>
          <div className="data-grid">
            <div className="data-card">
              <h3>Reports and transactions</h3>
              <p>Export your financial activity as a CSV file.</p>
              <button className="btn-primary" id="exportCsv" type="button" onClick={exportCsv}>Export CSV <i className="ph ph-file-csv" /></button>
            </div>
            <div className="data-card">
              <h3>Full backup</h3>
              <p>Everything in one JSON file: transactions, budgets, goals, bills, splits and settings. Restoring replaces what is in your account.</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn-primary" id="exportBackup" type="button" onClick={backup}>Download backup</button>
                <button className="btn-soft" id="restoreBackup" type="button" onClick={() => backupRef.current?.click()}>Restore backup</button>
              </div>
              <input ref={backupRef} type="file" accept="application/json,.json" hidden onChange={restore} aria-label="Choose a backup file" />
            </div>
            <div className="data-card">
              <h3>Import transactions</h3>
              <p>Add rows from a CSV with Date, Amount, Description, Category, Type and Account columns (the same format as the export). Duplicates are skipped.</p>
              <button className="btn-soft" id="importCsv" type="button" onClick={() => csvRef.current?.click()}>Import CSV</button>
              <input ref={csvRef} type="file" accept=".csv,text/csv" hidden onChange={importCsv} aria-label="Choose a CSV file" />
            </div>
            <div className="data-card">
              <h3>Preferences backup</h3>
              <p>Download your saved preferences as a JSON file.</p>
              <button className="btn-soft" id="exportPreferences" type="button" onClick={exportPrefs}>Export Preferences</button>
            </div>
          </div>
          <Status id="dataStatus" msg={dataMsg} />
        </section>

        <section className="danger-panel">
          <div><h2>Danger Zone</h2><p>These actions permanently change your PocketMate account data.</p></div>
          <div className="danger-actions">
            <button className="btn-danger" id="resetAccount" type="button" onClick={reset}>Reset Account Data</button>
            <button className="btn-danger" id="deleteAccount" type="button" onClick={remove}>Delete Account</button>
          </div>
          <Status id="dangerStatus" msg={dangerMsg} />
        </section>

        <p className="settings-footnote">
          <i className="ph ph-lock-key" />
          <span>Your data is stored in your private PocketMate account and protected so only you can read it. PocketMate never sells your personal financial data.</span>
        </p>
      </main>
      <ContactDock open={dockOpen} onClose={() => setDockOpen(false)} />
    </>
  )
}
