export const uploadScenarios = {
  normal: 'Normal transfer',
  network: 'Network interruption',
  expired: 'Expired authorization',
  encoding: 'Processing failure',
}

export function tickUpload(upload, now) {
  if (upload.status === 'processing') {
    if (now - upload.updatedAt < 3600) return upload
    const failed = upload.scenario === 'encoding' && !upload.scenarioTriggered
    return {
      ...upload, status: failed ? 'failed' : 'ready', updatedAt: now,
      error: failed ? 'Simulated processing failure' : '',
      scenarioTriggered: upload.scenarioTriggered || failed,
    }
  }
  if (upload.status !== 'uploading') return upload
  const progress = Math.min(100, upload.progress + (now - upload.updatedAt) / 190)
  const interrupted = ['network', 'expired'].includes(upload.scenario) && !upload.scenarioTriggered && progress >= 32
  return {
    ...upload, progress, updatedAt: now, status: interrupted ? 'failed' : progress === 100 ? 'processing' : 'uploading',
    error: interrupted ? (upload.scenario === 'expired' ? 'Simulated authorization expired' : 'Simulated network interruption') : '',
    scenarioTriggered: upload.scenarioTriggered || interrupted,
  }
}

export function transitionUpload(upload, action, now) {
  const allowed = {
    pause: ['uploading'], resume: ['paused'], retry: ['failed'], refresh: ['failed'],
    cancel: ['paused', 'uploading', 'processing', 'failed'], complete: ['uploading'],
  }
  if (!allowed[action]?.includes(upload.status)) return null
  const status = { pause: 'paused', resume: 'uploading', retry: upload.progress === 100 ? 'processing' : 'uploading', refresh: 'uploading', cancel: 'cancelled', complete: 'processing' }[action]
  if (action === 'refresh' && upload.scenario !== 'expired') return null
  if (action === 'complete' && upload.progress < 100) return null
  return { ...upload, status, updatedAt: now, error: '' }
}
