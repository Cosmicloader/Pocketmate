import { StrictMode } from 'react'
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@phosphor-icons/web/regular'
import './styles/styles.css'
import './styles/polish.css'
import App from './App.jsx'
import { configured } from './lib/supabase.js'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { UIProvider } from './context/UIContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {configured ? (
      <BrowserRouter>
        <ThemeProvider>
          <AuthProvider>
            <UIProvider>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
            </UIProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    ) : (
      <main style={{ padding: 32, maxWidth: 560, margin: '10vh auto', fontFamily: 'system-ui, sans-serif' }}>
        <h1>Backend not configured</h1>
        <p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to a <code>.env</code> file (see <code>.env.example</code> and SUPABASE_SETUP.md), then restart.</p>
      </main>
    )}
  </StrictMode>,
)
