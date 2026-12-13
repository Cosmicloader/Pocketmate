import { EMAIL, EMAIL_URL } from '../lib/contact.js'
import { usePage } from '../hooks/usePage.js'
import ContactForm from '../components/ContactForm.jsx'

export default function Contact() {
  usePage('Contact Us - PocketMate', 'page-contact')
  return (
    <main className="contact-page">
      <section className="contact-hero">
        <span className="tagline">WE&apos;RE HERE FOR YOU</span>
        <h1>How can we help?</h1>
        <p>
          Send us a note and our small, human team will get back to you within one business day.
        </p>
      </section>
      <section className="contact-layout">
        <div className="contact-column">
          <article className="contact-panel">
            <h2>Contact Information</h2>
            <p>
              Reach out through any of these channels. You do not need a PocketMate account to contact us.
            </p>
            <div className="contact-channel-list">
              <a className="contact-channel" href={EMAIL_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
                <span className="contact-channel-icon">
                  <i className="ph ph-envelope-simple" />
                </span>
                <span>
                  <strong>Email us</strong>
                  <small>{EMAIL}</small>
                </span>
                <i className="ph ph-arrow-up-right" />
              </a>
              <div className="contact-channel">
                <span className="contact-channel-icon">
                  <i className="ph ph-phone" />
                </span>
                <span>
                  <strong>Call us</strong>
                  <small>+91 98149 XXXXX</small>
                </span>
                <i className="ph ph-arrow-up-right" />
              </div>
              <div className="contact-channel">
                <span className="contact-channel-icon">
                  <i className="ph ph-map-pin" />
                </span>
                <span>
                  <strong>Visit us</strong>
                  <small>Punjab, India</small>
                </span>
                <i className="ph ph-arrow-up-right" />
              </div>
            </div>
          </article>
          <article className="contact-panel">
            <h2>FAQs</h2>
            <p>Quick answers to common questions.</p>
            <div className="contact-channel-list">
              <div className="contact-channel">
                <span className="contact-channel-icon">
                  <i className="ph ph-question" />
                </span>
                <span>
                  <strong>Is PocketMate free?</strong>
                  <small>Yes, basic features are free forever</small>
                </span>
              </div>
              <div className="contact-channel">
                <span className="contact-channel-icon">
                  <i className="ph ph-question" />
                </span>
                <span>
                  <strong>Can I split expenses?</strong>
                  <small>Yes, easily split with friends</small>
                </span>
              </div>
              <div className="contact-channel">
                <span className="contact-channel-icon">
                  <i className="ph ph-question" />
                </span>
                <span>
                  <strong>Is my data secure?</strong>
                  <small>Your data is encrypted and private</small>
                </span>
              </div>
            </div>
          </article>
        </div>
        <div className="contact-column">
          <article className="contact-panel">
            <h2>Send us a message</h2>
            <p>Tell us what is on your mind. We will respond as soon as possible.</p>
            <ContactForm />
          </article>
        </div>
      </section>
      <p className="contact-note">
        <i className="ph ph-lock-key" />
        <span>Your message is secure. We never share your personal information.</span>
      </p>
    </main>
  )
}
