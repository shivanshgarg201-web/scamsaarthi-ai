import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/Auth'
import { ErrorBox, Logo, Notice, Spinner } from '../components/ui'

function Shell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  const { configured } = useAuth()
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-7 flex justify-center"><Logo size="lg" /></Link>
        <div className="card">
          <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
          <p className="muted mb-5 mt-1 text-sm">{sub}</p>
          {!configured && (
            <div className="mb-4">
              <Notice tone="warn">
                Accounts are currently unavailable because Supabase is not configured for this environment. You can still use the scanner without signing in.
              </Notice>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function useForm() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  return { busy, setBusy, error, setError, info, setInfo }
}

export function Login() {
  const f = useForm()
  const nav = useNavigate()
  const loc = useLocation()
  const { user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const dest = (loc.state as { from?: string } | null)?.from || '/dashboard'

  useEffect(() => {
    if (user) nav(dest, { replace: true })
  }, [user, dest, nav])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    f.setError('')
    if (!EMAIL.test(email)) return f.setError('Enter a valid email address.')
    if (!password) return f.setError('Enter your password.')
    f.setBusy(true)
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    f.setBusy(false)
    if (error) f.setError(error.message)
  }

  return (
    <Shell title="Log in" sub="View your dashboard and saved scan reports.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="e">Email</label>
          <input id="e" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="p">Password</label>
          <input id="p" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {f.error && <ErrorBox message={f.error} />}
        <button className="btn-primary w-full" disabled={f.busy || !supabase}>
          {f.busy ? <Spinner label="Logging in" /> : 'Log in'}
        </button>
        <div className="flex justify-between text-sm">
          <Link to="/forgot-password" className="font-medium text-accent hover:underline">Forgot password?</Link>
          <Link to="/signup" className="font-medium text-accent hover:underline">Create account</Link>
        </div>
      </form>
    </Shell>
  )
}

export function Signup() {
  const f = useForm()
  const nav = useNavigate()
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (user) nav('/dashboard', { replace: true })
  }, [user, nav])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    f.setError('')
    f.setInfo('')
    if (!EMAIL.test(email)) return f.setError('Enter a valid email address.')
    if (password.length < 8) return f.setError('Use a password with at least 8 characters.')
    f.setBusy(true)
    const { data, error } = await supabase!.auth.signUp({
      email,
      password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin + '/dashboard' },
    })
    f.setBusy(false)
    if (error) return f.setError(error.message)
    if (!data.session) f.setInfo('Account created. Check your email for a confirmation link, then log in.')
  }

  return (
    <Shell title="Create an account" sub="Free. Your scan history stays private to you.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="n">Name (optional)</label>
          <input id="n" className="input" maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="e">Email</label>
          <input id="e" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="p">Password</label>
          <input id="p" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="mt-1 text-xs text-slate-400">At least 8 characters.</p>
        </div>
        {f.error && <ErrorBox message={f.error} />}
        {f.info && <Notice>{f.info}</Notice>}
        <button className="btn-primary w-full" disabled={f.busy || !supabase}>
          {f.busy ? <Spinner label="Creating account" /> : 'Sign up'}
        </button>
        <p className="text-center text-sm muted">Already registered? <Link to="/login" className="font-medium text-accent hover:underline">Log in</Link></p>
      </form>
    </Shell>
  )
}

export function Forgot() {
  const f = useForm()
  const [email, setEmail] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    f.setError('')
    f.setInfo('')
    if (!EMAIL.test(email)) return f.setError('Enter a valid email address.')
    f.setBusy(true)
    const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/reset-password' })
    f.setBusy(false)
    if (error) f.setError(error.message)
    else f.setInfo('If an account exists for that email, a reset link is on its way.')
  }

  return (
    <Shell title="Reset your password" sub="We will email you a reset link.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="e">Email</label>
          <input id="e" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {f.error && <ErrorBox message={f.error} />}
        {f.info && <Notice>{f.info}</Notice>}
        <button className="btn-primary w-full" disabled={f.busy || !supabase}>
          {f.busy ? <Spinner label="Sending" /> : 'Send reset link'}
        </button>
        <p className="text-center text-sm"><Link to="/login" className="font-medium text-accent hover:underline">Back to log in</Link></p>
      </form>
    </Shell>
  )
}

export function ResetPassword() {
  const f = useForm()
  const nav = useNavigate()
  const { user, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    f.setError('')
    if (password.length < 8) return f.setError('Use a password with at least 8 characters.')
    if (password !== again) return f.setError('The two passwords do not match.')
    f.setBusy(true)
    const { error } = await supabase!.auth.updateUser({ password })
    f.setBusy(false)
    if (error) return f.setError(error.message)
    nav('/dashboard', { replace: true })
  }

  return (
    <Shell title="Choose a new password" sub="Open this page from the link in your reset email.">
      {loading ? (
        <div className="text-slate-400"><Spinner label="Checking link" /></div>
      ) : !user ? (
        <ErrorBox message="This reset link is invalid or has expired. Request a new one." />
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="p">New password</label>
            <input id="p" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p2">Repeat password</label>
            <input id="p2" className="input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </div>
          {f.error && <ErrorBox message={f.error} />}
          <button className="btn-primary w-full" disabled={f.busy}>
            {f.busy ? <Spinner label="Saving" /> : 'Update password'}
          </button>
        </form>
      )}
    </Shell>
  )
}
