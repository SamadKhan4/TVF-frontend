import { useEffect, useState } from 'react'
import { CheckCircle2, X, AlertCircle } from 'lucide-react'
import { FeedbackContext, useUser } from './context.js'
import { request, tickUploads } from '../services/api.js'
import { ConfirmDialog } from '../components/ui/ui.jsx'

export default function FeedbackProvider({ children }) {
  const [notice, setNotice] = useState(null)
  const [confirmation, setConfirmation] = useState(null)
  const role = useUser()?.role

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!['studio', 'super_admin'].includes(role)) return
    const timer = setInterval(tickUploads, 500)
    return () => clearInterval(timer)
  }, [role])

  const notify = (message, kind = 'success') => setNotice({ message, kind })
  const mutate = async (path, options, message = 'Changes saved.') => {
    try {
      const data = await request(path, options)
      if (message) notify(message)
      return data
    } catch (error) {
      notify(error.message || 'Something went wrong. Try again.', 'error')
      return null
    }
  }

  return (
    <FeedbackContext.Provider value={{ notify, mutate, confirm: setConfirmation }}>
      {children}
      {confirmation && <ConfirmDialog {...confirmation} close={() => setConfirmation(null)} />}
      {notice && (
        <div className="toast" role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.kind === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{notice.message}</span>
          <button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={17} /></button>
        </div>
      )}
    </FeedbackContext.Provider>
  )
}
