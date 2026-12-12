import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock3, LogOut } from 'lucide-react'
import { Button, Field, PageHeader, Panel } from '../../components/ui/ui.jsx'
import { useFeedback, useUser } from '../../app/context.js'
import { demoMode } from '../../app/runtime.js'

export default function Profile() {
  const user = useUser()
  const { mutate } = useFeedback()
  const navigate = useNavigate()
  const [name, setName] = useState(user.name)
  const [showProgress, setShowProgress] = useState(user.showProgress)
  const [busy, setBusy] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    await mutate('/auth/me', { method: 'PATCH', body: { name, showProgress } })
    setBusy(false)
  }
  const change = async (event) => {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) { setError('Passwords must match.'); return }
    setBusy(true)
    const result = await mutate('/auth/me', { method: 'PATCH', body: { currentPassword, password } }, 'Password updated.')
    if (result) {
      setCurrentPassword('')
      setPassword('')
      setConfirmPassword('')
    }
    setBusy(false)
  }
  const logout = async () => {
    if (await mutate('/auth/logout', { method: 'POST' }, '')) navigate('/login', { replace: true })
  }
  return <div className="cinema-content viewer-heading">
    <PageHeader title="Your profile" description="Manage your account and viewing preferences." action={<Button to="/app/history" variant="secondary"><Clock3 size={17} />Watch history</Button>} />
    <div className="dashboard-split">
      <Panel title="Account details"><form className="form-stack" onSubmit={save}>
        <Field label="Name" value={name} onChange={(event) => setName(event.target.value)} required />
        <Field label="Email address" value={user.email} readOnly />
        <label className="check"><input type="checkbox" checked={showProgress} onChange={(event) => setShowProgress(event.target.checked)} />Show progress on film cards</label>
        <div><Button type="submit" disabled={busy}>Save preferences</Button></div>
      </form></Panel>
      <Panel title="Change password"><form className="form-stack" onSubmit={change}>
        <Field label="Current password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
        <Field label="New password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required />
        <Field label="Confirm password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} error={error} required />
        <div><Button type="submit" disabled={busy}>Update password</Button></div>
      </form></Panel>
    </div>
    <div className="toolbar mt-5">{demoMode && <Button to="/login" variant="secondary">Switch demo role</Button>}<Button onClick={logout} variant="secondary"><LogOut size={16} />Sign out</Button></div>
  </div>
}
