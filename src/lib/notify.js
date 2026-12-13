// Emails a copy of each contact message to you through Web3Forms.
// The access key is designed to be public. Get yours at https://web3forms.com
const ACCESS_KEY = 'fcdb0e7c-2c7a-4661-97f1-9ef1e74039b6'

/** Best effort: the message is already saved in Supabase, so a failure here is only logged. */
export async function notify({ name, email, topic, message }) {
  if (ACCESS_KEY.startsWith('PASTE')) return
  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: ACCESS_KEY, subject: `PocketMate: ${topic || 'New message'}`, name, email, message }),
      keepalive: true,
    })
    if (!res.ok) console.warn('Email notification failed', res.status)
  } catch (err) {
    console.warn('Email notification failed', err)
  }
}
