import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PM } from '../../lib/pmCore.js'
import { useData } from '../../hooks/useData.js'
import { useUI } from '../../context/UIContext.jsx'

const SAFE_CLASS = ['food', 'education', 'transport', 'entertainment', 'income', 'others', 'subscription']
const PAGE = 15
// Only whitelisted names become CSS classes, so a custom category can never pick up unrelated styles.
const pillClass = (name) => {
  const k = name.toLowerCase()
  return SAFE_CLASS.includes(k) ? k : k === 'health' ? 'health-cat' : 'custom-cat'
}
const COLS = [['date', 'Date'], ['category', 'Category'], ['description', 'Description'], ['type', 'Type'], ['amount', 'Amount']]

export default function TransactionHistory({ onEdit }) {
  const d = useData()
  const ui = useUI()
  const [search, setSearch] = useState('')
  const [params] = useSearchParams()
  const [category, setCategory] = useState(() => (d.categories.some((c) => c.name === params.get('category')) || params.get('category') === 'Income' ? params.get('category') : 'All Categories'))
  const [type, setType] = useState('All Types')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' })
  const [page, setPage] = useState(0)
  const M = PM.money

  const q = search.toLowerCase()
  const dir = sort.dir === 'asc' ? 1 : -1
  const rows = PM.sorted()
    .filter(
      (x) =>
        (!q || `${x.category} ${x.description} ${x.account || ''}`.toLowerCase().includes(q)) &&
        (category === 'All Categories' || x.category === category) &&
        (type === 'All Types' || x.type === type) &&
        (!from || x.date >= from) &&
        (!to || x.date <= to),
    )
    .sort((a, b) => {
      const k = sort.key
      if (k === 'date') return a.date === b.date ? 0 : (a.date < b.date ? -1 : 1) * dir
      if (k === 'amount') return (a.amount - b.amount) * dir
      return String(a[k]).localeCompare(String(b[k])) * dir
    })
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const cur = Math.min(page, pages - 1)
  const shown = rows.slice(cur * PAGE, cur * PAGE + PAGE)
  const filtered = search || category !== 'All Categories' || type !== 'All Types' || from || to

  const reset = (fn) => (e) => {
    fn(e.target.value)
    setPage(0)
  }
  const toggleSort = (key) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'date' || key === 'amount' ? 'desc' : 'asc' }))
    setPage(0)
  }
  const clear = () => {
    setSearch(''); setCategory('All Categories'); setType('All Types'); setFrom(''); setTo(''); setPage(0)
  }
  const remove = async (x) => {
    try {
      if (!(await ui.confirm({ title: 'Delete this transaction?', message: `${x.description} · ${M(x.amount)} on ${PM.fdate(x.date, true)}`, danger: true, confirmLabel: 'Delete' }))) return
      const gone = PM.delTx(x.id)
      if (gone) ui.toast('Transaction deleted', { action: { label: 'Undo', run: () => PM.restoreTx(gone) } })
    } catch (err) {
      ui.error(err.message)
    }
  }
  const edit = (x) => {
    if (x.splitId) return ui.error('This expense came from a split. Edit or delete the split instead.')
    onEdit(x)
  }

  return (
    <div className="panel" id="transaction-history">
      <div className="panel-header">
        <div><h3>Transaction History</h3><small className="panel-subtitle">Click a column to sort. Hover a row to see its account.</small></div>
        <span id="historyTotal" className="history-total">{rows.length} {rows.length === 1 ? 'record' : 'records'}</span>
      </div>
      <div className="history-tools" style={{ flexWrap: 'wrap' }}>
        <input id="transactionSearch" type="search" aria-label="Search transactions" placeholder="⌕ Search transactions..." value={search} onChange={reset(setSearch)} />
        <select id="historyCategory" aria-label="Filter by category" value={category} onChange={reset(setCategory)}>
          {['All Categories', ...d.categories.map((c) => c.name), 'Income'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select id="historyType" aria-label="Filter by type" value={type} onChange={reset(setType)}>
          <option>All Types</option>
          <option>Expense</option>
          <option>Income</option>
        </select>
        <input id="historyFrom" type="date" aria-label="From date" value={from} max={to || undefined} onChange={reset(setFrom)} />
        <input id="historyTo" type="date" aria-label="To date" value={to} min={from || undefined} onChange={reset(setTo)} />
        <select className="sort-mobile" aria-label="Sort transactions" value={`${sort.key}-${sort.dir}`} onChange={(e) => { const [key, dir] = e.target.value.split('-'); setSort({ key, dir }); setPage(0) }}>
          <option value="date-desc">Newest first</option>
          <option value="date-asc">Oldest first</option>
          <option value="amount-desc">Highest amount</option>
          <option value="amount-asc">Lowest amount</option>
        </select>
        {filtered && <button type="button" className="btn-soft" onClick={clear}>Clear</button>}
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {COLS.map(([k, label]) => (
                <th key={k} aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => toggleSort(k)} style={{ all: 'unset', cursor: 'pointer', font: 'inherit', fontWeight: 'inherit' }}>
                    {label} {sort.key === k ? (sort.dir === 'asc' ? '▲' : '▼') : ''}
                  </button>
                </th>
              ))}
              <th>Action</th>
            </tr>
          </thead>
          <tbody id="transactionRows">
            {shown.map((x) => (
              <tr key={x.id} title={`Account: ${x.account || 'Cash'}`}>
                <td>{PM.fdate(x.date, true)}</td>
                <td><span className={`table-category ${pillClass(x.category)}`}>{x.category}</span></td>
                <td>{x.description}{x.recurringId ? ' 🔁' : ''}</td>
                <td>{x.type}</td>
                <td className={x.type === 'Expense' ? 'amount-expense' : 'amount-income'}>{M(x.type === 'Expense' ? -x.amount : x.amount, true)}</td>
                <td>
                  <button className="table-action edit-action" aria-label={`Edit ${x.description}`} onClick={() => edit(x)}><i className="ph ph-pencil-simple" /></button>{' '}
                  <button className="table-action delete-action" aria-label={`Delete ${x.description}`} onClick={() => remove(x)}><i className="ph ph-trash" /></button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="empty-row">{filtered ? 'No transactions match these filters' : 'No transactions found'}</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 8 }}>
          <button type="button" className="btn-soft" disabled={cur === 0} onClick={() => setPage(cur - 1)}>← Newer</button>
          <small style={{ color: 'var(--muted)' }}>Page {cur + 1} of {pages}</small>
          <button type="button" className="btn-soft" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Older →</button>
        </div>
      )}
    </div>
  )
}
