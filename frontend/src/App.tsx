import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { Logo } from './components/ui'
import Assistant from './pages/Assistant'
import { Forgot, Login, ResetPassword, Signup } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Emergency from './pages/Emergency'
import History from './pages/History'
import Intelligence from './pages/Intelligence'
import Landing from './pages/Landing'
import Profile from './pages/Profile'
import Scanner from './pages/Scanner'

const NotFound = () => (
  <div className="grid min-h-screen place-items-center bg-canvas px-4 text-center">
    <div className="card max-w-md">
      <div className="flex justify-center"><Logo size="lg" /></div>
      <h1 className="mt-6 font-display text-3xl font-bold text-ink">Page not found</h1>
      <p className="muted mt-2 text-sm">The page you are looking for does not exist.</p>
      <Link to="/" className="btn-primary mt-6">Back to home</Link>
    </div>
  </div>
)

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<Forgot />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<AppLayout />}>
        <Route path="/demo" element={<Dashboard demo />} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/scan" element={<Navigate to="/scan/message" replace />} />
        <Route path="/scan/message" element={<Scanner mode="message" />} />
        <Route path="/scan/screenshot" element={<Scanner mode="screenshot" />} />
        <Route path="/scan/url" element={<Scanner mode="url" />} />
        <Route path="/scan/qr" element={<Scanner mode="qr" />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/emergency" element={<Emergency />} />
        <Route path="/intelligence" element={<Intelligence />} />
        <Route path="/history" element={<RequireAuth><History /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
