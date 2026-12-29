import { useEffect, type ReactNode } from 'react'
import { AlertTriangle, Inbox, Loader2, X } from 'lucide-react'
import { motion } from 'framer-motion'
import type { Language, Level } from '../lib/types'

export const LEVEL = {
  high: { label: 'High risk', text: 'text-rose-400', ring: '#f43f5e', chip: 'border-rose-500/30 bg-rose-500/12 text-rose-300', bg: 'bg-rose-500/[0.06] border-rose-500/25' },
  medium: { label: 'Medium risk', text: 'text-amber-300', ring: '#f59e0b', chip: 'border-amber-500/30 bg-amber-500/12 text-amber-300', bg: 'bg-amber-500/[0.06] border-amber-500/25' },
  low: { label: 'Low risk', text: 'text-emerald-300', ring: '#10b981', chip: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300', bg: 'bg-emerald-500/[0.06] border-emerald-500/25' },
} as const

export function RiskBadge({ level }: { level: Level }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${LEVEL[level].chip}`}>{LEVEL[level].label}</span>
}

export function Gauge({ score, level }: { score: number; level: Level }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid h-32 w-32 shrink-0 place-items-center" role="img" aria-label={`Risk score ${score} out of 100, ${LEVEL[level].label}`}>
      <svg viewBox="0 0 110 110" className="absolute inset-0 -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="#253041" strokeWidth="9" />
        <motion.circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke={LEVEL[level].ring}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - score / 100) }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
        />
      </svg>
      <div className="text-center">
        <div className={`font-display text-3xl font-extrabold ${LEVEL[level].text}`}>{score}</div>
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">of 100</div>
      </div>
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return <span className="inline-flex items-center gap-2 text-sm text-current"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{label}</span>
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden />
      <div className="flex-1">{message}</div>
      {onRetry && <button className="font-semibold text-rose-300 underline hover:text-white" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: ReactNode }) {
  const cls = tone === 'warn' ? 'border-amber-500/30 bg-amber-500/10 text-amber-200' : 'border-blue-500/25 bg-blue-500/10 text-blue-100'
  return <div className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</div>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <Inbox className="mb-3 h-9 w-9 text-slate-500" aria-hidden />
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {children && <p className="muted mt-1 max-w-sm text-sm">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-xs" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? 'max-w-3xl' : 'max-w-md'} rounded-2xl border border-line bg-surface p-5 shadow-2xl sm:p-6`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-line pb-3">
          <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-subtle hover:text-ink" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function LanguageSelect({ value, onChange }: { value: Language; onChange: (l: Language) => void }) {
  return (
    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-400">
      Language
      <select className="input !w-auto !py-1.5 !text-xs font-medium" value={value} onChange={(e) => onChange(e.target.value as Language)}>
        <option value="english">English</option>
        <option value="hindi">हिन्दी</option>
        <option value="hinglish">Hinglish</option>
      </select>
    </label>
  )
}

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {sub && <p className="muted mt-1 max-w-2xl text-sm">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-display font-bold tracking-tight text-ink">
      <img src="/favicon.svg" alt="" className={size === 'lg' ? 'h-8 w-8' : 'h-6 w-6'} />
      <span className={size === 'lg' ? 'text-2xl' : 'text-lg'}>Scam<span className="text-accent">Saarthi</span></span>
    </span>
  )
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export const TYPE_LABEL = { message: 'Message', screenshot: 'Screenshot', url: 'URL', qr: 'QR code' } as const
