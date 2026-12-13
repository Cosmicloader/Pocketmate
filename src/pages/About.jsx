import { Link } from 'react-router-dom'
import { usePage } from '../hooks/usePage.js'

/** Social icon. Renders a real link once a URL is provided; until then it is a plain icon (no dead "#" links). */
function Social({ label, icon, href }) {
  const inner = <i className={icon} />
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>{inner}</a> : <span role="img" aria-label={label}>{inner}</span>
}

export default function About() {
  usePage('About Us - PocketMate', 'page-about')
  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="hero-content">
          <span className="tagline">
            <i className="ph ph-users" />
            {' '}
            ABOUT POCKETMATE
          </span>
          <h1>
            Smarter Spending.
            <br />
            <span>Better Tomorrow.</span>
          </h1>
          <p>
            PocketMate is a student-built personal finance platform that helps you track, analyze, and manage your money effortlessly.
          </p>
          <div className="hero-buttons">
            <Link to="/signin" className="btn">
              Explore Dashboard
              {' '}
              <i className="ph ph-arrow-right" />
            </Link>
            <a href="#team" className="btn-soft">Meet Our Team</a>
          </div>
        </div>
        <div className="hero-visual" aria-label="PocketMate finance illustration">
          <div className="coin coin-one">₹</div>
          <div className="coin coin-two">₹</div>
          <div className="coin coin-three">₹</div>
          <div className="wallet">
            <div className="wallet-button" />
          </div>
          <div className="spending-card">
            <h3>Spending Overview</h3>
            <div className="spending-row">
              <div className="donut" />
              <div className="legend">
                <span>Food 35%</span>
                <span>Transport 18%</span>
                <span>Education 20%</span>
              </div>
            </div>
          </div>
          <div className="action-card">
            <span>
              <i className="ph ph-wallet" />
              {' '}
              Track
            </span>
            <span>
              <i className="ph ph-chart-pie-slice" />
              {' '}
              Analyze
            </span>
            <span>
              <i className="ph ph-calendar-check" />
              {' '}
              Plan
            </span>
            <span>
              <i className="ph ph-piggy-bank" />
              {' '}
              Save
            </span>
          </div>
        </div>
      </section>
      <section className="info-grid">
        <article className="info-card">
          <div className="info-icon">
            <i className="ph ph-book-open-text" />
          </div>
          <div>
            <h2>Our Story</h2>
            <p>
              PocketMate was born from a simple idea: financial management should be easy, visual, and stress-free. As students, we saw that tracking expenses and planning budgets did not need to be complicated.
            </p>
            <p>
              We created PocketMate to help people take control of their money and build better habits for the future.
            </p>
          </div>
        </article>
        <article className="info-card">
          <div className="info-icon pink">
            <i className="ph ph-target" />
          </div>
          <div>
            <h2>Our Mission</h2>
            <p>
              To make financial management simple, visual, and accessible, especially for students and young users.
            </p>
            <p>
              We aim to encourage smart spending, mindful saving, and a stronger financial future for everyone.
            </p>
          </div>
        </article>
      </section>
      <section className="team-tech">
        <section id="team">
          <div className="section-title">
            <span className="section-title-icon">
              <i className="ph ph-users" />
            </span>
            <h2>Meet Our Team</h2>
          </div>
          <div className="team-grid">
            <article className="team-card">
              <div className="member-avatar">A</div>
              <h3>Abhinav</h3>
              <p>
                Collaborates across planning, design, development, testing, and documentation.
              </p>
              <div className="social-links">
                <Social label="GitHub" icon="ph ph-github-logo" />
                <Social label="LinkedIn" icon="ph ph-linkedin-logo" />
                <Social label="Email" icon="ph ph-envelope-simple" />
              </div>
            </article>
            <article className="team-card">
              <div className="member-avatar pink">S</div>
              <h3>Suhani</h3>
              <p>
                Collaborates across planning, design, development, testing, and documentation.
              </p>
              <div className="social-links">
                <Social label="GitHub" icon="ph ph-github-logo" />
                <Social label="LinkedIn" icon="ph ph-linkedin-logo" />
                <Social label="Email" icon="ph ph-envelope-simple" />
              </div>
            </article>
            <article className="team-card">
              <div className="member-avatar blue">T</div>
              <h3>Tisha</h3>
              <p>
                Collaborates across planning, design, development, testing, and documentation.
              </p>
              <div className="social-links">
                <Social label="GitHub" icon="ph ph-github-logo" />
                <Social label="LinkedIn" icon="ph ph-linkedin-logo" />
                <Social label="Email" icon="ph ph-envelope-simple" />
              </div>
            </article>
            <article className="team-card">
              <div className="member-avatar orange">C</div>
              <h3>Charu</h3>
              <p>
                Collaborates across planning, design, development, testing, and documentation.
              </p>
              <div className="social-links">
                <Social label="GitHub" icon="ph ph-github-logo" />
                <Social label="LinkedIn" icon="ph ph-linkedin-logo" />
                <Social label="Email" icon="ph ph-envelope-simple" />
              </div>
            </article>
          </div>
        </section>
        <section>
          <div className="section-title">
            <span className="section-title-icon">
              <i className="ph ph-code" />
            </span>
            <h2>Tech Stack</h2>
          </div>
          <div className="tech-list">
            <div className="tech-item">
              <span className="tech-logo orange">5</span>
              <div>
                <strong>HTML5</strong>
                <small>Structure & Content</small>
              </div>
            </div>
            <div className="tech-item">
              <span className="tech-logo blue">3</span>
              <div>
                <strong>CSS3</strong>
                <small>Styling & Responsive Design</small>
              </div>
            </div>
            <div className="tech-item">
              <span className="tech-logo yellow">JS</span>
              <div>
                <strong>JavaScript</strong>
                <small>Interactivity & Logic</small>
              </div>
            </div>
          </div>
        </section>
      </section>
      <section className="cta">
        <span className="cta-icon">🚀</span>
        <div className="cta-content">
          <h2>Ready to take control of your finances?</h2>
          <p>Join PocketMate and make smarter money decisions today.</p>
        </div>
        <Link to="/signup" className="btn">
          Get Started
          {' '}
          <i className="ph ph-arrow-right" />
        </Link>
      </section>
    </main>
  )
}
