import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Fingerprint, Network, Search, Swords } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/Auth'
import { LoginPrompt } from '../components/RequireAuth'
import { Empty, ErrorBox, PageHeader, Spinner } from '../components/ui'

type Tab = 'simulator' | 'patterns' | 'graph'
const TABS = [
  ['simulator', 'Scam practice', Swords],
  ['patterns', 'Common scam patterns', Fingerprint],
  ['graph', 'Connection graph', Network],
] as const

export default function Intelligence() {
  const [tab, setTab] = useState<Tab>('simulator')
  return (
    <div>
      <PageHeader title="Learn & Patterns" sub="Practise spotting real-world scams, browse common scam patterns, or view links across your saved scans." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`btn !py-2 ${tab === id ? 'btn-primary' : 'btn-ghost'}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      {tab === 'simulator' && <Simulator />}
      {tab === 'patterns' && <Patterns />}
      {tab === 'graph' && <Graph />}
    </div>
  )
}

const KIND_COLOR: Record<string, string> = {
  scan: '#94a3b8',
  domain: '#60a5fa',
  phone: '#fbbf24',
  email: '#a78bfa',
  upi: '#f87171',
  pattern: '#34d399',
}

function Graph() {
  const { user } = useAuth()
  const [data, setData] = useState<Awaited<ReturnType<typeof api.graph>> | null>(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState('')

  useEffect(() => {
    if (user) api.graph().then(setData).catch((e) => setError(e.message))
  }, [user])

  const layout = useMemo(() => {
    if (!data) return null
    const cols = ['scan', 'domain', 'phone', 'email', 'upi', 'pattern']
    const used = cols.filter((c) => data.nodes.some((n) => n.kind === c))
    const rowH = 36
    const maxRows = Math.max(1, ...used.map((c) => data.nodes.filter((n) => n.kind === c).length))
    const h = Math.max(240, maxRows * rowH + 60)
    const pos = new Map<string, { x: number; y: number }>()
    used.forEach((c, ci) =>
      data.nodes.filter((n) => n.kind === c).forEach((n, ri) => pos.set(n.id, { x: 90 + ci * 150, y: 44 + ri * rowH })),
    )
    return { used, pos, w: Math.max(320, 180 + (used.length - 1) * 150), h }
  }, [data])

  if (!user) return <LoginPrompt what="build a connection graph from your saved scans" />
  if (error) return <ErrorBox message={error} />
  if (!data || !layout) return <div className="text-slate-400"><Spinner label="Building graph" /></div>

  const links = (id: string) => new Set(data.edges.filter((e) => e.source === id || e.target === id).flatMap((e) => [e.source, e.target]))
  const active = pick ? links(pick) : null
  const shared = data.nodes.filter((n) => n.kind !== 'scan' && (n.count ?? 0) > 1)

  if (data.nodes.length === 0) {
    return (
      <Empty title="Nothing to connect yet" action={<Link to="/scan/message" className="btn-primary">Run a check</Link>}>
        Domains, phone numbers, emails, and UPI IDs found in your saved scans are linked here.
      </Empty>
    )
  }

  return (
    <div className="space-y-4">
      <div className="card overflow-x-auto">
        <svg viewBox={`0 0 ${layout.w} ${layout.h}`} className="min-w-[600px]" role="img" aria-label="Graph linking your scans to domains, phones, emails and UPI IDs">
          {layout.used.map((c, i) => (
            <text key={c} x={90 + i * 150} y={18} textAnchor="middle" fontSize="11" fontWeight="600" fill="#9ca3af" style={{ textTransform: 'uppercase' }}>
              {c}
            </text>
          ))}
          {data.edges.map((e, i) => {
            const a = layout.pos.get(e.source)
            const b = layout.pos.get(e.target)
            if (!a || !b) return null
            const on = !active || (active.has(e.source) && active.has(e.target))
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#60a5fa" strokeWidth="1.5" strokeOpacity={on ? 0.45 : 0.08} />
          })}
          {data.nodes.map((n) => {
            const p = layout.pos.get(n.id)
            if (!p) return null
            const on = !active || active.has(n.id)
            return (
              <g key={n.id} opacity={on ? 1 : 0.25} onClick={() => setPick(pick === n.id ? '' : n.id)} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r={n.count && n.count > 1 ? 9 : 6} fill={KIND_COLOR[n.kind]} />
                <text x={p.x} y={p.y + 20} textAnchor="middle" fontSize="10" fill="#cbd5e1">
                  {n.label.length > 20 ? n.label.slice(0, 19) + '…' : n.label}
                </text>
              </g>
            )
          })}
        </svg>
        <p className="mt-2 text-xs text-slate-400">Click any dot to highlight its connections. Larger dots appeared in more than one scan.</p>
      </div>

      <div className="card">
        <h2 className="mb-2 font-display text-base font-bold text-ink">Seen in more than one scan</h2>
        {shared.length === 0 ? (
          <p className="muted text-sm">Nothing repeated yet. When the same domain, phone, email, or UPI ID turns up across scans, it appears here.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {shared.map((n) => (
              <li key={n.id}>
                <span className="chip mr-2">{n.kind}</span>
                <span className="font-mono text-ink">{n.label}</span>{' '}
                <span className="muted">in {n.count} scans</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

interface Step { text: string; options: { label: string; safe: boolean; feedback: string }[] }
interface Scenario { id: string; title: string; intro: string; steps: Step[] }

const SCENARIOS: Scenario[] = [
  {
    id: 'kyc',
    title: 'The urgent bank SMS',
    intro: 'Your phone buzzes with an SMS that looks like it came from your bank.',
    steps: [
      {
        text: '"Dear customer, your SBI account will be BLOCKED today. Update KYC now: sbi-kyc-update.xyz"',
        options: [
          { label: 'Tap the link quickly before the account is blocked', safe: false, feedback: 'Urgency plus a link on a non-bank domain (.xyz) is classic phishing. Banks do not block accounts through SMS links.' },
          { label: 'Ignore the link and check the official bank app or call the number on my card', safe: true, feedback: 'Correct. Always open the real app or dial the official number yourself.' },
        ],
      },
      {
        text: 'You check the app and everything looks normal. A minute later "bank officer Rahul" calls and asks for the OTP that just arrived so he can close the ticket.',
        options: [
          { label: 'Read out the OTP so he can help', safe: false, feedback: 'An OTP is the key to your money. No genuine bank employee will ever ask for it.' },
          { label: 'Hang up and report the number', safe: true, feedback: 'Correct. You can report suspicious calls and messages on Chakshu at sancharsaathi.gov.in.' },
        ],
      },
    ],
  },
  {
    id: 'upi',
    title: 'The refund that needs your PIN',
    intro: 'You listed an item on a resale site and a buyer messages you.',
    steps: [
      {
        text: 'The buyer says: "I am sending a payment request. Just approve it and enter your UPI PIN to receive the money."',
        options: [
          { label: 'Approve and enter my PIN', safe: false, feedback: 'You never need a PIN to RECEIVE money. Entering your PIN sends money out of your account.' },
          { label: 'Refuse and ask them to pay to my UPI ID directly', safe: true, feedback: 'Correct. Receiving money never requires a PIN or approval.' },
        ],
      },
      {
        text: 'The buyer replies: "Okay, just scan this QR code I sent, it will credit your account."',
        options: [
          { label: 'Scan it—a QR code works both ways', safe: false, feedback: 'Scanning a payment QR and approving it pays the other person.' },
          { label: 'Decline. QR codes are for paying, not receiving', safe: true, feedback: 'Correct. That is the QR version of the same trick.' },
        ],
      },
    ],
  },
  {
    id: 'job',
    title: 'The easy work-from-home job',
    intro: 'A WhatsApp message arrives from an unknown number.',
    steps: [
      {
        text: '"Earn ₹3000 daily by liking YouTube videos. No interview. Reply YES to join our Telegram group."',
        options: [
          { label: 'Join—looks like easy extra income', safe: false, feedback: 'High pay for trivial tasks with no interview is the bait in task scams.' },
          { label: 'Ignore and block. Real employers do not recruit like this', safe: true, feedback: 'Correct.' },
        ],
      },
      {
        text: 'Suppose someone joined out of curiosity. After two small payouts, the group says: "Deposit ₹10,000 to unlock higher-paying tasks. It is refundable."',
        options: [
          { label: 'Deposit since they already paid twice', safe: false, feedback: 'Early small payouts are used to build trust. Larger deposits are never returned.' },
          { label: 'Stop immediately, leave the group, and report it', safe: true, feedback: 'Correct. Never pay money to get paid for work.' },
        ],
      },
    ],
  },
]

function Simulator() {
  const [sid, setSid] = useState('')
  const [step, setStep] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [score, setScore] = useState(0)

  const sc = SCENARIOS.find((s) => s.id === sid)
  if (!sc) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            className="card text-left transition hover:border-blue-500/40 hover:bg-subtle/60"
            onClick={() => {
              setSid(s.id)
              setStep(0)
              setChosen(null)
              setScore(0)
            }}
          >
            <h3 className="font-display text-base font-bold text-ink">{s.title}</h3>
            <p className="muted mt-1 text-sm">{s.intro}</p>
            <span className="mt-3 inline-block text-sm font-semibold text-accent">Start practice →</span>
          </button>
        ))}
        <p className="text-xs text-slate-400 md:col-span-3">Interactive training scenarios to help spot common scams.</p>
      </div>
    )
  }

  if (step >= sc.steps.length) {
    return (
      <div className="card text-center">
        <h2 className="font-display text-2xl font-bold text-ink">You spotted {score} of {sc.steps.length}</h2>
        <p className="muted mt-2 text-sm">
          {score === sc.steps.length ? 'Great job. Always pause and verify unexpected requests.' : 'Review the feedback and try again.'}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button className="btn-ghost" onClick={() => { setStep(0); setChosen(null); setScore(0) }}>Replay</button>
          <button className="btn-primary" onClick={() => setSid('')}>Choose another</button>
        </div>
      </div>
    )
  }

  const cur = sc.steps[step]
  return (
    <div className="card space-y-4">
      <div className="flex justify-between text-xs font-medium text-slate-400">
        <span>{sc.title}</span>
        <span>Step {step + 1} of {sc.steps.length}</span>
      </div>
      {step === 0 && <p className="muted text-sm">{sc.intro}</p>}
      <blockquote className="rounded-xl border border-line bg-canvas p-4 text-sm text-ink">{cur.text}</blockquote>
      <p className="text-sm font-semibold text-ink">What do you do?</p>
      <div className="space-y-2">
        {cur.options.map((o, i) => (
          <button
            key={i}
            disabled={chosen !== null}
            onClick={() => {
              setChosen(i)
              if (o.safe) setScore((s) => s + 1)
            }}
            className={`block w-full rounded-xl border p-3.5 text-left text-sm transition ${
              chosen === null
                ? 'border-line bg-subtle/40 hover:border-blue-500/50'
                : o.safe
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-100'
                  : chosen === i
                    ? 'border-rose-500/40 bg-rose-500/12 text-rose-100'
                    : 'border-line opacity-50'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {chosen !== null && (
        <div className={`rounded-xl border p-4 text-sm ${cur.options[chosen].safe ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100' : 'border-rose-500/30 bg-rose-500/10 text-rose-100'}`}>
          <b>{cur.options[chosen].safe ? 'Safe choice. ' : 'Risky choice. '}</b>
          {cur.options[chosen].feedback}
          <div className="mt-3">
            <button className="btn-primary" onClick={() => { setStep(step + 1); setChosen(null) }}>
              {step + 1 === sc.steps.length ? 'See result' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Patterns() {
  const [pats, setPats] = useState<Awaited<ReturnType<typeof api.patterns>> | null>(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [matches, setMatches] = useState<Awaited<ReturnType<typeof api.match>> | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.patterns().then(setPats).catch((e) => setError(e.message))
  }, [])

  async function run(e: React.FormEvent) {
    e.preventDefault()
    if (text.trim().length < 3) return
    setBusy(true)
    setError('')
    try {
      setMatches(await api.match(text))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={run} className="card space-y-3">
        <label className="label" htmlFor="pm">Compare a message against known scam examples</label>
        <textarea
          id="pm"
          className="input min-h-24"
          maxLength={10000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a message to compare..."
        />
        <button className="btn-primary" disabled={busy}>
          {busy ? <Spinner label="Comparing" /> : <><Search className="h-4 w-4" /> Find similar patterns</>}
        </button>
        {matches && (
          matches.length === 0 ? (
            <p className="muted text-sm">No close match in the example library. That does not mean the message is safe.</p>
          ) : (
            <ul className="space-y-2">
              {matches.map((m, i) => (
                <li key={i} className="rounded-xl border border-line bg-canvas p-3 text-sm">
                  <div className="flex justify-between">
                    <b className="text-ink">{m.label}</b>
                    <span className="font-mono font-semibold text-accent">{m.similarity}% match</span>
                  </div>
                  <p className="muted mt-1">Example: {m.example}</p>
                </li>
              ))}
            </ul>
          )
        )}
      </form>

      {error && <ErrorBox message={error} />}
      {!pats && !error && <div className="text-slate-400"><Spinner label="Loading patterns" /></div>}
      {pats && (
        <div className="grid gap-4 md:grid-cols-2">
          {pats.map((p) => (
            <div key={p.label} className="card">
              <h3 className="font-display text-base font-bold text-ink">{p.label}</h3>
              <p className="mt-0.5 text-xs text-slate-400">{p.examples} labelled examples</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.keywords.map((k) => <span key={k} className="chip font-mono">{k}</span>)}
              </div>
              <p className="muted mt-3 text-sm italic">“{p.sample}”</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
