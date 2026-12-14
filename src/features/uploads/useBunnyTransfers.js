import { useEffect, useRef, useState } from 'react'
import { Upload } from 'tus-js-client'
import { request } from '../../services/api.js'

function authorize(id) {
  return request(`/uploads/${id}/authorize`, { method: 'POST' })
}

export function useBunnyTransfers() {
  const active = useRef(new Map())
  const [transfers, setTransfers] = useState({})
  useEffect(() => {
    const tasks = active.current
    return () => {
      for (const task of tasks.values()) task.upload?.abort()
      tasks.clear()
    }
  }, [])

  function stop(id, paused = false) {
    const task = active.current.get(id)
    active.current.delete(id)
    task?.upload?.abort()
    setTransfers((current) => {
      const next = { ...current }
      if (paused && current[id]) next[id] = { ...current[id], running: false }
      else delete next[id]
      return next
    })
  }

  async function start(row, file) {
    const id = row.id
    if (file.name !== row.fileName || file.size !== row.fileSizeBytes || file.lastModified !== row.lastModified) {
      throw new Error('Select the original file to resume this upload.')
    }
    const task = {}
    active.current.set(id, task)
    const current = () => active.current.get(id) === task
    const update = (values) => {
      if (current()) setTransfers((previous) => ({ ...previous, [id]: { ...previous[id], ...values } }))
    }
    const failed = (error) => update({ running: false, error })
    update({ file, running: true, finishing: false, progress: row.progress, error: '' })
    try {
      if (row.status === 'paused') await request(`/uploads/${id}/resume`, { method: 'POST' })
      if (!current()) return
      let grant = await authorize(id)
      if (!current()) return
      const upload = new Upload(file, {
        endpoint: grant.endpoint,
        metadata: { title: file.name, filetype: file.type || 'application/octet-stream' },
        fingerprint: async () => `tvf-bunny-${id}-${grant.headers.VideoId}`,
        chunkSize: 16 * 1024 * 1024,
        retryDelays: [1000, 3000, 5000, 10000],
        removeFingerprintOnSuccess: true,
        async onBeforeRequest(req) {
          if (Number(grant.headers.AuthorizationExpire) * 1000 <= Date.now() + 15000) grant = await authorize(id)
          if (!current()) throw new Error('Transfer stopped.')
          for (const [key, value] of Object.entries(grant.headers)) req.setHeader(key, value)
        },
        onProgress(sent, total) {
          update({ progress: 100 * sent / total })
        },
        onError() {
          failed('Transfer interrupted. Resume to retry from the last saved chunk.')
        },
        async onSuccess() {
          if (!current()) return
          update({ finishing: true, progress: 100 })
          try {
            await request(`/uploads/${id}/complete`, { method: 'POST' })
            if (current()) stop(id)
          } catch {
            failed('Transfer finished. Waiting for the server to confirm processing.')
          }
        },
      })
      task.upload = upload
      const previous = await upload.findPreviousUploads()
      if (!current()) return
      const saved = previous.find((entry) => entry.uploadUrl?.startsWith(new URL(grant.endpoint).origin + '/'))
      if (saved) upload.resumeFromPreviousUpload(saved)
      upload.start()
    } catch (error) {
      failed(error.message || 'Could not start the transfer. Try again.')
    }
  }

  return { transfers, start, stop }
}
