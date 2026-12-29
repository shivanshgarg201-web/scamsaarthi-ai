import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, ScanSearch, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react'
import { api } from '../lib/api'
import type { DashboardStats } from '../lib/types'
import { Empty, ErrorBox, Notice, PageHeader, RiskBadge, Spinner, TYPE_LABEL, fmtDate } from '../components/ui'

const today = (offset: number) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10)
const SAMPLE: DashboardStats = {
  total: 42,
  high: 11,
  medium: 14,
  low: 17,
  threats: 25,
  categories: [
    { category: 'Fake banking alert', count: 9 },
    { category: 'UPI payment scam', count: 6 },
    { category: 'Fake job / internship', count: 5 },
    { category: 'Lottery / reward scam', count: 3 },
    { category: 'Phishing / malicious link', count: 2 },
  ],
  daily: [6, 5, 4, 3, 2, 1, 0].map((d, i) => ({
    day: today(d),
    high: [1, 2, 0, 3, 1, 2, 2][i],
    medium: [2, 1, 3, 2, 1, 3, 2][i],
    low: [3, 2, 2, 3, 2, 3, 2][i],
  })),
  recent: [
    { id: '1', scan_type: 'message', risk_score: 91, risk_level: 'high', category: 'Fake banking alert', input_preview: 'Dear customer your account will be blocked...', created_at: new Date().toISOString() },
    { id: '2', scan_type: 'url', risk_score: 52, risk_level: 'medium', category: 'Phishing / malicious link', input_preview: 'http://paytm-refund.example', created_at: new Date().toISOString() },
  ],
}

function Stat({ icon: Icon, label, value, tint }: { icon: typeof Activity; label: string; value: number; tint: string }) {
  return (
    <div className="card !p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
        <Icon className={`h-4.5 w-4.5 ${tint}`} aria-hidden />
      </div>
      <div className="mt-2 font-display text-3xl font-extrabold text-ink">{value}</div>
    </div>
  )
}

export default function Dashboard({ demo = false }: { demo?: boolean }) {
  const [stats, setStats] = useState<DashboardStats | null>(demo ? SAMPLE : null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    api.dashboard().then(setStats).catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    if (!demo) load()
  }, [demo, load])

  if (error) return <ErrorBox message={error} onRetry={load} />
  if (!stats) return <div className="grid min-h-[40vh] place-items-center text-slate-400"><Spinner label="Loading dashboard" /></div>

  return (
    <div>
      <PageHeader title="Dashboard" sub="A summary of the scans saved to your account." />
      {demo && (
        <div className="mb-5">
          <Notice tone="warn">
            <b>Demo view (sample data):</b> <Link to="/signup" className="font-semibold underline">Create an account</Link> to track your real scans.
          </Notice>
        </div>
      )}

      {stats.total === 0 ? (
        <Empty title="No scans yet" action={<Link to="/scan/message" className="btn-primary">Check your first message</Link>}>
          Scans you run while logged in appear here with charts and history.
        </Empty>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Stat icon={ScanSearch} label="Total scans" value={stats.total} tint="text-accent" />
            <Stat icon={TriangleAlert} label="Threats flagged" value={stats.threats} tint="text-amber-400" />
            <Stat icon={ShieldAlert} label="High risk" value={stats.high} tint="text-rose-400" />
            <Stat icon={Activity} label="Medium risk" value={stats.medium} tint="text-amber-400" />
            <Stat icon={ShieldCheck} label="Low risk" value={stats.low} tint="text-emerald-400" />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card">
              <h2 className="mb-4 font-display text-base font-bold text-ink">Scan activity (last 14 days)</h2>
              <div className="h-64" role="img" aria-label="Stacked bar chart of scans per day by risk level">
                <ResponsiveContainer>
                  <BarChart data={stats.daily.map((d) => ({ ...d, day: d.day.slice(5) }))}>
                    <CartesianGrid stroke="#253041" vertical={false} />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={{ background: '#131922', border: '1px solid #253041', borderRadius: 12, color: '#f1f5f9' }} />
                    <Legend />
                    <Bar dataKey="high" name="High" stackId="a" fill="#f43f5e" />
                    <Bar dataKey="medium" name="Medium" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="low" name="Low" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="card">
              <h2 className="mb-4 font-display text-base font-bold text-ink">Top scam categories</h2>
              {stats.categories.length === 0 ? (
                <p className="muted text-sm">No threats detected yet.</p>
              ) : (
                <div className="h-64" role="img" aria-label="Bar chart of fraud categories">
                  <ResponsiveContainer>
                    <BarChart data={stats.categories} layout="vertical" margin={{ left: 8 }}>
                      <CartesianGrid stroke="#253041" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                      <YAxis type="category" dataKey="category" width={145} stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ background: '#131922', border: '1px solid #253041', borderRadius: 12, color: '#f1f5f9' }} />
                      <Bar dataKey="count" name="Scans" radius={[0, 6, 6, 0]}>
                        {stats.categories.map((_, i) => <Cell key={i} fill={i % 2 ? '#3b82f6' : '#60a5fa'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-ink">Recent scans</h2>
              {!demo && <Link to="/history" className="text-sm font-medium text-accent hover:underline">View all</Link>}
            </div>
            <ul className="divide-y divide-line">
              {stats.recent.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{r.input_preview || '(no preview)'}</p>
                    <p className="text-xs text-slate-400">{TYPE_LABEL[r.scan_type]} · {r.category} · {fmtDate(r.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-slate-400">{r.risk_score}</span>
                    <RiskBadge level={r.risk_level} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
