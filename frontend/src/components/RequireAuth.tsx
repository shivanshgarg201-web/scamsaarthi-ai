import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { Spinner } from './ui'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner label="Checking your session" /></div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return <>{children}</>
}

export function LoginPrompt({ what }: { what: string }) {
  return (
    <div className="card text-center">
      <p className="text-sm text-ink">Log in to {what}.</p>
      <Link to="/login" className="btn-primary mt-4">Log in or create an account</Link>
    </div>
  )
}
