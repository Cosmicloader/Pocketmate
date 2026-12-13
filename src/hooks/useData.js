import { useSyncExternalStore } from 'react'
import { PM } from '../lib/pmCore.js'

// The core mutates the user's record in place and then fires "pm:data". We turn that event into a
// version number so React knows when to re-render. (useSyncExternalStore is React's tool for external stores.)
let version = 0
const listeners = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('pm:data', () => {
    version += 1
    listeners.forEach((l) => l())
  })
}
const subscribe = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Returns the signed-in user's data record; the component re-renders after every change. */
export function useData() {
  useSyncExternalStore(subscribe, () => version)
  return PM.db()
}
