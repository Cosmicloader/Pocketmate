import { Link } from 'react-router-dom'
import { usePage } from '../hooks/usePage.js'

export default function Home() {
  usePage('Student Expense Tracker', 'page-homepage')
  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <span className="tagline">SMART SPENDING FOR STUDENTS</span>
          <h1>
            Track.
            <br />
            Manage.
            <br />
            Achieve More.
          </h1>
          <p>
            PocketMate helps you manage your daily income, expenses, monthly budgets, and shared expenses with friends in one simple and organized place.
          </p>
          <Link to="/signin" className="btn">Get Started</Link>
        </div>
        <div className="hero-image">
          <img src="/assets/images/hero.webp" alt="Student Expense Tracker" />
        </div>
      </section>
      <section className="features">
        <h2>Why Choose PocketMate?</h2>
        <p className="feature-text">Everything you need to manage your finances as a student.</p>
        <div className="feature-container">
          <article className="feature-card">
            <div className="icon">
              <i className="ph ph-coins" />
            </div>
            <h3>Track Expenses</h3>
            <p>Record your daily expenses and income in an organized manner.</p>
          </article>
          <article className="feature-card">
            <div className="icon">
              <i className="ph ph-chart-bar" />
            </div>
            <h3>Budget Planning</h3>
            <p>Set your monthly budget and keep your spending under control.</p>
          </article>
          <article className="feature-card">
            <div className="icon">
              <i className="ph ph-users" />
            </div>
            <h3>Split Expenses</h3>
            <p>Easily split food, travel, rent and other expenses with friends.</p>
          </article>
          <article className="feature-card">
            <div className="icon">
              <i className="ph ph-trend-up" />
            </div>
            <h3>Reports</h3>
            <p>View spending reports to understand your financial habits.</p>
          </article>
        </div>
      </section>
      <section className="cta">
        <div className="cta-content">
          <h2>Take Control of Your Student Finances Today</h2>
          <p>
            Whether it&apos;s managing your monthly allowance, tracking expenses, or splitting bills with friends, PocketMate helps you stay organized and make smarter financial decisions.
          </p>
          <Link to="/signup" className="cta-btn">Create Free Account</Link>
        </div>
      </section>
    </main>
  )
}
