import { useEffect, useState, useSyncExternalStore } from 'react'
import { getRevision, request, subscribe } from '../services/api.js'

export function useResource(path, { live = true } = {}) {
  const revision = useSyncExternalStore(subscribe, getRevision)
  const refreshKey = live ? revision : 0
  const [retryKey, setRetryKey] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!path) return
    let current = true
    request(path).then(
      (data) => { if (current) setResult({ path, retryKey, data }) },
      (error) => { if (current) setResult({ path, retryKey, error }) },
    )
    return () => { current = false }
  }, [path, refreshKey, retryKey])
  const loaded = result?.path === path && result?.retryKey === retryKey
  return {
    data: loaded ? result.data : null,
    error: loaded ? result.error : null,
    loading: Boolean(path && !loaded),
    retry: () => setRetryKey((key) => key + 1),
  }
}
