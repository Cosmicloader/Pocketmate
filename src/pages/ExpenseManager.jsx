import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PM } from '../lib/pmCore.js'
import { useData } from '../hooks/useData.js'
import { usePage } from '../hooks/usePage.js'
import { useHashScroll } from '../hooks/useHashScroll.js'
import TransactionForm from './expenses/TransactionForm.jsx'
import BudgetPanel from './expenses/BudgetPanel.jsx'
import CategoriesPanel from './expenses/CategoriesPanel.jsx'
import TransactionHistory from './expenses/TransactionHistory.jsx'
import SplitForm from './expenses/SplitForm.jsx'
import SavingsPanel from './expenses/SavingsPanel.jsx'
import BillsPanel from './expenses/BillsPanel.jsx'
import FriendBalances from './expenses/FriendBalances.jsx'
import RecurringPanel from './expenses/RecurringPanel.jsx'
import SplitTracker from './expenses/SplitTracker.jsx'

const TABS = [['transactions', 'Transactions'], ['budgets', 'Budgets'], ['splits', 'Splits'], ['goals', 'Goals & Bills']]
// which tab holds each deep-link target
const TAB_OF = { budgets: 'budgets', 'monthly-budget': 'budgets', categories: 'budgets', splits: 'splits', 'split-expense': 'splits', goals: 'goals', pools: 'goals', 'upcoming-bills': 'goals' }

export default function ExpenseManager() {
  usePage('PocketMate - Expense Manager', 'app-body page-expensemanager')
  useData()
  useHashScroll()
  const [editing, setEditing] = useState(null) // the transaction being edited, or null

  useEffect(() => {
    PM.processBills()
  }, [])

  const st = PM.stats()
  const totals = PM.splitTotals()
  const { hash, search } = useLocation()
  const navigate = useNavigate()
  const tab = TAB_OF[hash.slice(1)] || 'transactions'
  const go = (id) => navigate({ search, hash: id }, { replace: true })
  const jump = () => go('splits')

  return (
    <main className="main-content">
      <section className="page-intro">
        <div>
          <p className="eyebrow-app">MONEY WORKSPACE</p>
          <h1>Expense Manager</h1>
          <p>Capture, split, and understand every rupee.</p>
        </div>
        <div className="expense-kpis">
          <span><i className="ph ph-arrow-down-left" /><small>This month</small><strong id="monthTotal">{PM.money(st.expense)}</strong></span>
          <span><i className="ph ph-chart-line-up" /><small>Budget used</small><strong id="budgetUsedKpi">{st.budget ? `${Math.round(st.usage * 100)}%` : '–'}</strong></span>
          <span id="owedChip" role="link" tabIndex={0} style={{ cursor: 'pointer' }} title="Jump to the Split Tracker" onClick={jump} onKeyDown={(e) => e.key === 'Enter' && jump()}>
            <i className="ph ph-users-three" /><small>To collect</small><strong id="owedKpi">{PM.money(totals.toReceive)}</strong>
          </span>
        </div>
      </section>

      <nav className="exp-tabs" aria-label="Expense sections">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'btn-primary' : 'btn-soft'} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
        ))}
      </nav>

      <section className="tab-grid" hidden={tab !== 'transactions'}>
        <TransactionForm />
        <TransactionHistory onEdit={setEditing} />
        <RecurringPanel />
      </section>
      <section className="tab-grid" hidden={tab !== 'budgets'}>
        <BudgetPanel />
        <CategoriesPanel />
      </section>
      <section className="tab-grid" hidden={tab !== 'splits'}>
        <SplitForm />
        <FriendBalances />
        <div className="wide"><SplitTracker /></div>
      </section>
      <section className="tab-grid" hidden={tab !== 'goals'}>
        <SavingsPanel kind="goals" />
        <SavingsPanel kind="pools" />
        <BillsPanel />
      </section>

      {tab !== 'splits' && <button type="button" className="btn-primary split-fab" onClick={() => go('split-expense')}>Split a bill</button>}
      {editing && (
        <dialog className="edit-dialog" aria-label="Edit transaction" ref={(el) => { if (el && !el.open) el.showModal() }} onClose={() => setEditing(null)}>
          <TransactionForm key={editing.id} editing={editing} onDone={() => setEditing(null)} />
          <button type="button" className="btn-soft" onClick={() => setEditing(null)}>Cancel</button>
        </dialog>
      )}
    </main>
  )
}
