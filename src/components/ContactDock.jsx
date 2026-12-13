import { EMAIL, EMAIL_URL, CHAT_URL } from '../lib/contact.js'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { saveContact } from '../lib/auth.js'
import { useUI } from '../context/UIContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const TOPICS = ['General question', 'Feedback', 'Grievance', 'Bug report', 'Account help']

/** Slide-in support panel. A portal renders it directly under <body>, outside the page layout, like the original. */
export default function ContactDock({ open, onClose }) {
  const { user } = useAuth()
  const ui = useUI()
  const [form, setForm] = useState({ name: user.name, email: user.email, topic: TOPICS[0], message: '' })
  const [status, setStatus] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const onSubmit = async (e) => {
    e.preventDefault()
    try {
      await saveContact(form)
      setStatus('Message sent. We will reply to your email.')
      setForm({ ...form, message: '' })
    } catch (err) {
      ui.error(err.message)
    }
  }

  return createPortal(
    <>
      <div className={`contact-dock-backdrop${open ? ' open' : ''}`} id="contactBackdrop" role="presentation" onClick={onClose} />
      <aside className={`contact-dock${open ? ' open' : ''}`} id="contactDock" aria-hidden={!open}>
        <div className="dock-topbar">
          <span className="dock-handle" />
          <button id="closeContactDock" aria-label="Close contact window" onClick={onClose}><i className="ph ph-x" /></button>
        </div>
        <div className="contact-dock-scroll">
          <div className="contact-hero">
            <span className="contact-hero-icon"><i className="ph ph-chat-circle-dots" /></span>
            <p className="eyebrow-app">WE&apos;RE HERE FOR YOU</p>
            <h2>How can we help?</h2>
            <p>Send us a note and our small, human team will get back to you within one business day.</p>
          </div>
          <div className="contact-channel-list">
            <a className="contact-channel" href={EMAIL_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
              <span className="contact-channel-icon"><i className="ph ph-envelope-simple" /></span>
              <span><strong>Email us</strong><small>{EMAIL}</small></span>
              <i className="ph ph-arrow-up-right" />
            </a>
            <a className="contact-channel" href={CHAT_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
              <span className="contact-channel-icon"><i className="ph ph-chat-teardrop-text" /></span>
              <span><strong>Live chat</strong><small>Available Mon–Fri, 9am–6pm</small></span>
              <i className="ph ph-arrow-up-right" />
            </a>
          </div>
          <form id="contactForm" className="contact-form" onSubmit={onSubmit}>
            <label>Your name<input type="text" id="contactName" required value={form.name} onChange={set('name')} /></label>
            <label>Email address<input type="email" id="contactEmail" placeholder="you@example.com" required value={form.email} onChange={set('email')} /></label>
            <label>What can we help with?
              <select id="contactTopic" value={form.topic} onChange={set('topic')}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <label>Your message<textarea id="contactMessage" rows={5} placeholder="Tell us a little more..." required value={form.message} onChange={set('message')} /></label>
            <button className="btn-primary" type="submit">Send message <i className="ph ph-paper-plane-tilt" /></button>
            <p id="contactStatus" className="contact-status">{status}</p>
          </form>
        </div>
      </aside>
    </>,
    document.body,
  )
}
