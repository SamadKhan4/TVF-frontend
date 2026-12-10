import { createContext, useContext, useSyncExternalStore } from 'react'
import { getRevision, getUser, subscribe } from '../services/api.js'

export const FeedbackContext = createContext(null)
export const useFeedback = () => useContext(FeedbackContext)
export function useUser() {
  useSyncExternalStore(subscribe, getRevision)
  return getUser()
}
export const startPath = (role) => ({ viewer: '/app', studio: '/studio', super_admin: '/admin' })[role] || '/'
