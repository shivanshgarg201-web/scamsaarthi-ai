import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, PhoneCall, UserRound, X } from 'lucide-react'
import { useAuth } from '../context/Auth'
import { supabase } from '../lib/supabase'
import { Logo } from './ui'

const NAV = [
  { to: '/scan/message', match: '/scan', label: 'Scam Checker' },
  { to: '/assistant', match: '/assistant', label: 'Cyber Chatbot' },
  { to: '/intelligence', match: '/intelligence', label: 'Learn & Patterns' },
  { to: '/dashboard', match: '/dashboard', label: 'Dashboard' },
  { to: '/history', match: '/history', label: 'History' },
]

export function AppLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  async function logout() {
    await supabase?.auth.signOut()
    setOpen(false)
    navigate('/')
  }

  const navClass = (match: string) => {
    const active = pathname.startsWith(match)
    return `rounded-lg px-3 py-2 text-sm font-medium transition ${active ? 'bg-blue-500/15 text-accent' : 'text-slate-400 hover:bg-subtle hover:text-ink'}`
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="shrink-0"><Logo /></Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {NAV.map((item) => (
                <Link key={item.to} to={item.to} className={navClass(item.match)}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 md:flex">
            <NavLink
              to="/emergency"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isActive ? 'border-rose-500/40 bg-rose-500/20 text-rose-200' : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                }`
              }
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden />
              I was scammed
            </NavLink>
            {user ? (
              <div className="flex items-center gap-1.5 border-l border-line pl-2.5">
                <Link to="/profile" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-300 hover:bg-subtle hover:text-ink" title={user.email ?? 'Profile'}>
                  <UserRound className="h-4 w-4 text-slate-400" />
                  <span className="max-w-28 truncate text-xs">{user.email}</span>
                </Link>
                <button onClick={logout} className="rounded-lg p-2 text-slate-400 hover:bg-subtle hover:text-ink" title="Log out" aria-label="Log out">
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-primary !py-2 !text-xs">Log in</Link>
            )}
          </div>

          <button className="rounded-lg p-2 text-slate-300 hover:bg-subtle md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-line bg-surface px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              {NAV.map((item) => (
                <Link key={item.to} to={item.to} onClick={() => setOpen(false)} className={navClass(item.match)}>
                  {item.label}
                </Link>
              ))}
              <Link to="/emergency" onClick={() => setOpen(false)} className="mt-1 inline-flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-300">
                <PhoneCall className="h-4 w-4" /> I was scammed
              </Link>
              <div className="mt-2 border-t border-line pt-2">
                {user ? (
                  <div className="flex items-center justify-between gap-2">
                    <Link to="/profile" onClick={() => setOpen(false)} className="truncate text-sm font-medium text-slate-200">{user.email}</Link>
                    <button onClick={logout} className="btn-ghost !py-1.5 !text-xs">Log out</button>
                  </div>
                ) : (
                  <Link to="/login" onClick={() => setOpen(false)} className="btn-primary w-full">Log in</Link>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-9">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:px-6">
          <span>An aid to your judgement, not a guarantee. Never share an OTP, PIN or password.</span>
          <span>Cybercrime Helpline (India): <b className="text-ink">1930</b> · cybercrime.gov.in</span>
        </div>
      </footer>
    </div>
  )
}
