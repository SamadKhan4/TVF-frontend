import { useEffect, useState, useSyncExternalStore } from 'react'
import { getRevision, request, subscribe } from '../services/api.js'

export function useResource(path, { live = true, pollEvery = 0 } = {}) {
  const revision = useSyncExternalStore(subscribe, getRevision)
  const refreshKey = live ? revision : 0
  const [retryKey, setRetryKey] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!path) return
    let current = true
    let pending = false
    async function load() {
      if (pending) return
      pending = true
      try {
        const data = await request(path)
        if (current) setResult({ path, retryKey, data })
      } catch (error) {
        if (current) setResult({ path, retryKey, error })
      } finally {
        pending = false
      }
    }
    load()
    const timer = pollEvery > 0 ? setInterval(load, pollEvery) : null
    return () => { current = false; clearInterval(timer) }
  }, [path, refreshKey, retryKey, pollEvery])
  const loaded = result?.path === path && result?.retryKey === retryKey
  return {
    data: loaded ? result.data : null,
    error: loaded ? result.error : null,
    loading: Boolean(path && !loaded),
    retry: () => setRetryKey((key) => key + 1),
  }
}
