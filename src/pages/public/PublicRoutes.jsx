import { useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Film, KeyRound, LockKeyhole, Play, ShieldCheck, UsersRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Brand, Button, Empty, Field, Resource } from '../../components/ui/ui.jsx'
import { startPath, useFeedback, useUser } from '../../app/context.js'
import { request } from '../../services/api.js'
import { useResource } from '../../hooks/useResource.js'
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '../../features/auth/forms.js'
import { date } from '../../utils/format.js'
import { artSource } from '../../utils/artwork.js'
import { demoMode } from '../../app/runtime.js'

function PublicHeader() {
  const user = useUser()
  const home = startPath(user?.role)
  return <header className="cinema-nav transparent"><Brand to={home} /><div className="cinema-actions"><Button to={user ? home : '/login'} variant="secondary">{user ? (user.role === 'viewer' ? 'My cinema' : 'My workspace') : 'Sign in'}</Button></div></header>
}

function Landing() {
  const user = useUser()
  const navigate = useNavigate()
  const { mutate } = useFeedback()
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate replace to={startPath(user.role)} />
  const browse = async () => {
    setBusy(true)
    const account = await mutate('/auth/demo', { method: 'POST', body: { role: 'viewer' } }, '')
    if (account) navigate('/app')
    else setBusy(false)
  }
  return <div className="cinema-shell"><PublicHeader /><main>
    <section className="cinema-hero public-hero">
      <img className="hero-background" src={artSource('/art/landing.webp')} alt="" fetchPriority="high" />
      <div className="hero-content">
        <p className="eyebrow flex items-center gap-3"><LockKeyhole size={14} /> Private wedding cinema</p>
        <h1><span>Your wedding.</span><em>In every frame.</em></h1>
        <p className="hero-description">From the first look to the last dance, stream your wedding films in one private place. Share them with the people who were part of it.</p>
        <div className="hero-actions">{demoMode ? <><Button onClick={browse} disabled={busy}><Play size={16} fill="currentColor" />{busy ? 'Opening demo…' : 'Explore the demo'}</Button><Button to="/login" variant="secondary">Sign in</Button></> : <Button to="/login">Sign in</Button>}</div>
      </div>
    </section>
    <section className="feature-section">
      <p className="eyebrow">The viewing experience</p>
      <h2>A cinema for your people.</h2>
      <div className="features">
        {[
          [Film, 'Every chapter together', 'Find the teaser, the ceremony and the full wedding film in one collection.'],
          [ShieldCheck, 'Invitation-only access', 'Studios choose which family members and friends can open each collection.'],
          [UsersRound, 'Made for sharing', 'Pick up where you left off or save a favorite film for the next family viewing.'],
        ].map(([Icon, title, copy]) => <div className="feature" key={title}><Icon size={23} /><h3>{title}</h3><p>{copy}</p></div>)}
      </div>
    </section>
  </main><footer className="cinema-footer"><Brand />{demoMode && <span>TVF · Fictional demo</span>}<Link className="text-link" to="/register">Studio registration</Link></footer></div>
}

function AuthShell({ title, description, children }) {
  return <><PublicHeader /><main className="auth-main"><section className="auth-card"><h1>{title}</h1>{description && <p>{description}</p>}{children}</section></main></>
}

function PasswordField({ title = 'Password', registration, error, autoComplete }) {
  const [visible, setVisible] = useState(false)
  return <Field label={title} error={error}>{(id) => <div className="password-wrap">
    <input id={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined} {...registration} />
    <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} className="icon-button" onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
  </div>}</Field>
}

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) })
  const signIn = async (path, body) => {
    setBusy(true)
    setError('')
    try {
      const user = await request(path, { method: 'POST', body })
      const from = location.state?.from
      const destination = startPath(user.role)
      const allowed = typeof from === 'string' && (from.startsWith('/invite/') || from === destination || from.startsWith(destination + '/'))
      navigate(allowed ? from : destination, { replace: true })
    } catch (problem) { setError(problem.message) } finally { setBusy(false) }
  }
  return <AuthShell title="Welcome back." description="Sign in to your TVF cinema or workspace.">
    <form className="form-stack" onSubmit={handleSubmit((body) => signIn('/auth/login', body))} noValidate>
      <Field label="Email address" type="email" autoComplete="username" placeholder="name@example.com" error={errors.email?.message} {...register('email')} />
      <PasswordField registration={register('password')} error={errors.password?.message} autoComplete="current-password" />
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      <div className="auth-links"><Link className="text-link" to="/forgot-password">Forgot password?</Link><Link className="text-link" to="/register">Register your studio</Link></div>
    </form>
    {demoMode && <div className="demo-roles"><h2>Try a demo role</h2><div>{[['viewer', 'Viewer'], ['studio', 'Studio'], ['super_admin', 'Super admin']].map(([role, title]) =>
      <Button key={role} variant="secondary" disabled={busy} onClick={() => signIn('/auth/demo', { role })}>{title}</Button>,
    )}</div></div>}
  </AuthShell>
}

function Register() {
  const navigate = useNavigate()
  const { mutate } = useFeedback()
  const [submitted, setSubmitted] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(registerSchema) })
  const submit = async (body) => {
    const result = await mutate('/auth/register', { method: 'POST', body }, demoMode ? 'Demo studio created.' : '')
    if (result && demoMode) navigate('/studio')
    else if (result) setSubmitted(true)
  }
  if (submitted) return <AuthShell title="Check your email." description="Use the verification link to finish setting up your studio."><Button to="/login">Back to sign in</Button></AuthShell>
  return <AuthShell title="Create a studio." description={demoMode ? 'Set up a demo workspace. Viewers join through an invitation from their studio.' : 'Set up a studio workspace. Viewers join through a studio invitation.'}>
    <form className="form-stack" onSubmit={handleSubmit(submit)} noValidate>
      <Field label="Your name" autoComplete="name" error={errors.name?.message} {...register('name')} />
      <Field label="Studio name" autoComplete="organization" error={errors.studioName?.message} {...register('studioName')} />
      <Field label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <PasswordField registration={register('password')} error={errors.password?.message} autoComplete="new-password" />
      <Button type="submit" disabled={isSubmitting}>{demoMode ? 'Create demo studio' : 'Create studio'}</Button>
      <Link className="text-link" to="/login">Back to sign in</Link>
    </form>
  </AuthShell>
}

function Forgot() {
  const [sent, setSent] = useState(false)
  const { mutate } = useFeedback()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotSchema) })
  const submit = async (body) => {
    if (await mutate('/auth/forgot-password', { method: 'POST', body }, '')) setSent(true)
  }
  return <AuthShell title="Reset your password." description={sent ? 'If an account exists for that address, it can receive password reset instructions.' : 'Enter the email address on your account.'}>
    {sent ? <div className="form-stack">{demoMode && <Button to="/reset-password?token=demo-reset">Open demo reset link</Button>}<Link className="text-link" to="/login">Back to sign in</Link></div> :
      <form className="form-stack" onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Button type="submit" disabled={isSubmitting}>Request reset</Button><Link className="text-link" to="/login">Back to sign in</Link>
      </form>}
  </AuthShell>
}

function Reset() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { notify } = useFeedback()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(resetSchema) })
  const submit = async (body) => {
    try {
      await request('/auth/reset-password', { method: 'POST', body: { ...body, token } })
      notify(demoMode ? 'Demo viewer password updated for this browser session.' : 'Password updated.')
      navigate('/login', { replace: true })
    } catch (problem) { setError(problem.message) }
  }
  const validLink = demoMode ? token === 'demo-reset' : /^[\w-]{43}$/.test(token || '')
  if (!validLink || error) return <AuthShell title="Link unavailable." description={error || 'This password reset link is invalid or has expired.'}><Button to="/forgot-password">Request a new link</Button></AuthShell>
  return <AuthShell title="Choose a password." description={demoMode ? 'Update the demo viewer’s password for this session.' : 'Choose a new password for your TVF account.'}>
    <form className="form-stack" onSubmit={handleSubmit(submit)} noValidate>
      <PasswordField title="New password" registration={register('password')} error={errors.password?.message} autoComplete="new-password" />
      <PasswordField title="Confirm password" registration={register('confirmPassword')} error={errors.confirmPassword?.message} autoComplete="new-password" />
      <Button type="submit" disabled={isSubmitting}>Save password</Button>
    </form>
  </AuthShell>
}

function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { notify } = useFeedback()
  const navigate = useNavigate()
  const verify = async () => {
    setBusy(true)
    try {
      await request('/auth/verify-email', { method: 'POST', body: { token } })
      notify('Email verified. You can sign in now.')
      navigate('/login', { replace: true })
    } catch (error) {
      setProblem(error.message)
    } finally {
      setBusy(false)
    }
  }
  if (!/^[\w-]{43}$/.test(token || '')) return <AuthShell title="Link unavailable." description="Request a new verification link by resubmitting your studio registration."><Button to="/register">Studio registration</Button></AuthShell>
  return <AuthShell title="Verify your email." description="Confirm your email address to activate your account.">
    {problem && <p className="form-error" role="alert">{problem}</p>}
    <Button onClick={verify} disabled={busy}>Verify email</Button>
  </AuthShell>
}

function Invite() {
  const { token } = useParams()
  const result = useResource(`/invitations/preview/${encodeURIComponent(token)}`)
  const user = useUser()
  const navigate = useNavigate()
  const { mutate } = useFeedback()
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const accept = async (event) => {
    event.preventDefault()
    setBusy(true)
    const body = demoMode ? { token, email } : user ? { token } : { token, name, password }
    const response = await mutate('/invitations/accept', { method: 'POST', body }, 'Invitation accepted.')
    if (response) navigate(`/app/weddings/${response.weddingId}`, { replace: true })
    else setBusy(false)
  }
  return <AuthShell title="You’re invited." description="Open a private wedding collection shared by your studio.">
    <Resource result={result}>{(invite) => invite.status === 'pending' ?
      <form className="form-stack" onSubmit={accept}>
        <h2 className="text-xl font-bold">{invite.coupleNames}</h2><p className="muted">Invitation expires {date(invite.expiresAt)}.</p>
        {!user && (demoMode ? <Field label="Invited email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /> : <>
          <Field label="Your name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
          <Field label="Create password" type="password" minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </>)}
        {user && <p className="muted">Signed in as {user.email}</p>}
        <Button type="submit" disabled={busy}><KeyRound size={16} /> Accept invitation</Button>
        <div className="auth-links">
          <Link className="text-link" to="/login" state={{ from: `/invite/${token}` }}>{user ? 'Use another account' : 'Sign in to accept'}</Link>
          {user && <Button variant="quiet" disabled={busy} onClick={() => mutate('/auth/logout', { method: 'POST' }, '')}>Sign out to use invited email</Button>}
        </div>
      </form> : <Empty title="Invitation unavailable" message={`This invitation has been marked ${invite.status}.`}><Button to="/login">Go to sign in</Button></Empty>}
    </Resource>
  </AuthShell>
}

export function MissingPage({ forbidden = false }) {
  const user = useUser()
  return <AuthShell title={forbidden ? 'Access restricted.' : 'A missing frame.'} description={forbidden ? 'Your account can’t open this page.' : 'We couldn’t find that page.'}>
    <Button to={startPath(user?.role)}>Go to home</Button>
  </AuthShell>
}

export default function PublicRoutes() {
  return <Routes>
    <Route index element={<Landing />} />
    <Route path="login" element={<Login />} />
    <Route path="register" element={<Register />} />
    <Route path="forgot-password" element={<Forgot />} />
    <Route path="reset-password" element={<Reset />} />
    {!demoMode && <Route path="verify-email" element={<VerifyEmail />} />}
    <Route path="invite/:token" element={<Invite />} />
    <Route path="403" element={<MissingPage forbidden />} />
    <Route path="*" element={<MissingPage />} />
  </Routes>
}
