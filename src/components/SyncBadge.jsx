import { useSyncStatus } from '../hooks/useSyncStatus.js'
import { sync } from '../lib/sync.js'

const TEXT = {
  syncing: ['Saving…', 'syncing'],
  synced: ['All changes saved', 'synced'],
  offline: ['Offline. Will save when you are back online.', 'offline'],
  error: ['Could not save. Tap to retry.', 'error'],
}

/** Small status line in the sidebar so students always know whether their data has reached the database. */
export default function SyncBadge() {
  const status = useSyncStatus()
  const t = TEXT[status]
  if (!t) return null
  const clickable = status === 'error' || status === 'offline'
  return (
    <button
      type="button"
      className={`sync-badge ${t[1]}`}
      title={status === 'error' ? sync.getError() : undefined}
      aria-live="polite"
      disabled={!clickable}
      onClick={() => sync.retry()}
    >
      <i className="dot" aria-hidden="true" /> {t[0]}
    </button>
  )
}
