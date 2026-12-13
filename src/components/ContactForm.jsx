import { useState } from 'react'
import { saveContact } from '../lib/auth.js'
import { useUI } from '../context/UIContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const TOPICS = ['General question', 'Feedback', 'Bug report', 'Feature request', 'Account help', 'Other']

/** Public contact form. Messages are stored in the database (contact_messages table). */
export default function ContactForm() {
  const { user } = useAuth()
  const ui = useUI()
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', topic: '', message: '' })
  const [status, setStatus] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await saveContact(form)
      setStatus('Thanks! Your message has been received. Our team will reply by email.')
      setForm({ ...form, topic: '', message: '' })
    } catch (err) {
      ui.error(err.message)
    }
    setBusy(false)
  }

  return (
    <form id="contactForm" className="contact-form" onSubmit={onSubmit}>
      <label>
        Your name
        <input type="text" id="contactName" placeholder="John Doe" required value={form.name} onChange={set('name')} />
      </label>
      <label>
        Email address
        <input type="email" id="contactEmail" placeholder="you@example.com" required value={form.email} onChange={set('email')} />
      </label>
      <label>
        What can we help with?
        <select id="contactTopic" required value={form.topic} onChange={set('topic')}>
          <option value="">Select a topic</option>
          {TOPICS.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <label>
        Your message
        <textarea id="contactMessage" placeholder="Tell us a little more..." required value={form.message} onChange={set('message')} />
      </label>
      <button className="btn" type="submit" disabled={busy}>
        {busy ? 'Sending…' : 'Send message'} <i className="ph ph-paper-plane-tilt" />
      </button>
      <p id="contactStatus" className="status-message">{status}</p>
    </form>
  )
}
