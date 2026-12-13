import { useSyncExternalStore } from 'react'
import { sync } from '../lib/sync.js'

/** 'idle' | 'syncing' | 'synced' | 'offline' | 'error' */
export function useSyncStatus() {
  return useSyncExternalStore(sync.subscribe, sync.getStatus)
}
