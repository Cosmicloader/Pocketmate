import { Component } from 'react'

/** Catches render errors so one broken screen shows a recovery message instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('PocketMate crashed:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <div style={{ maxWidth: 440 }}>
          <h1>Something went wrong</h1>
          <p style={{ color: 'var(--muted)' }}>This screen hit an unexpected error. Your saved data is not affected.</p>
          <p style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="pm-btn pm-btn-primary" onClick={() => window.location.reload()}>Reload</button>
            <a className="pm-btn pm-btn-soft" href="/home">Go to home</a>
          </p>
        </div>
      </div>
    )
  }
}
