import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Bot, CheckCircle2, ChevronDown, Link2, MessageSquareWarning, QrCode, ScanText, ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/Auth'
import { Logo } from '../components/ui'

const QUICK_SAMPLES = [
  {
    label: 'Bank KYC SMS',
    mode: 'message' as const,
    text: 'Dear customer, your SBI account will be blocked today. Update your KYC immediately at http://sbi-kyc-update.xyz or share OTP.',
  },
  {
    label: 'UPI Cashback',
    mode: 'message' as const,
    text: 'Congratulations! You received Rs 2999 cashback. Enter your UPI PIN and approve the collect request to receive money.',
  },
  {
    label: 'Look-alike Link',
    mode: 'url' as const,
    text: 'https://paypa1-verify.xyz/login',
  },
]

const CAPABILITIES = [
  {
    icon: MessageSquareWarning,
    title: 'Messages & Chats',
    desc: 'Paste SMS, WhatsApp forwards, job offers, or bank alerts in English, Hindi, or Hinglish.',
    sample: '"Account blocked today, share OTP"',
    to: '/scan/message',
  },
  {
    icon: Link2,
    title: 'Links & Websites',
    desc: 'Spots look-alike domains, hidden redirects, and risky extensions without opening the site.',
    sample: 'sbi-kyc-update.xyz',
    to: '/scan/url',
  },
  {
    icon: ScanText,
    title: 'Screenshots',
    desc: 'Reads text directly from chat or payment screenshots and highlights hidden pressure tactics.',
    sample: 'Try sample SMS screenshot →',
    to: '/scan/screenshot',
  },
  {
    icon: QrCode,
    title: 'QR Codes',
    desc: 'Reveals the hidden web address or whether a QR code is actually requesting money.',
    sample: 'Try sample UPI QR →',
    to: '/scan/qr',
  },
]

const FAQ = [
  ['Does a low score mean a message is completely safe?', 'No. A low score only means no known warning signs matched. Never share an OTP, PIN, or password regardless of the score.'],
  ['Do you open the links I check?', 'No. ScamSaarthi inspects the address structure and threat databases without ever visiting the website.'],
  ['Is my data kept private?', 'OTPs, card numbers, passwords, and ID numbers are stripped before analysis. Uploaded images are never saved.'],
  ['What if I already sent money or shared an OTP?', 'Call 1930 (India National Cyber Crime Helpline) immediately and open the "I was scammed" checklist for step-by-step actions.'],
]

export default function Landing() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [quickInput, setQuickInput] = useState('')
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  function handleQuickCheck(e: React.FormEvent) {
    e.preventDefault()
    const val = quickInput.trim()
    if (!val) {
      navigate('/scan/message')
      return
    }
    const looksLikeUrl = /^(https?:\/\/|www\.)\S+$/i.test(val) || (!val.includes(' ') && val.includes('.'))
    navigate(looksLikeUrl ? '/scan/url' : '/scan/message', { state: { prefill: val, autoScan: true } })
  }

  return (
    <div className="min-h-screen text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/"><Logo /></Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-400 md:flex" aria-label="Site">
            <a href="#checks" className="hover:text-ink">What it checks</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
            <Link to="/assistant" className="hover:text-ink">Cyber Chatbot</Link>
            <Link to="/demo" className="hover:text-ink">Demo dashboard</Link>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/dashboard" className="btn-primary !py-2">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost !py-2">Log in</Link>
                <Link to="/scan/message" className="btn-primary !py-2">Open checker</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-18">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
              Think before you click.
              <span className="mt-1.5 block text-accent">Verify before you trust.</span>
            </h1>
            <p className="muted mt-4 max-w-xl text-base leading-relaxed sm:text-lg">
              Check suspicious SMS, WhatsApp messages, screenshots, links, and QR codes in seconds—with clear evidence and practical next steps.
            </p>

            <form onSubmit={handleQuickCheck} className="card mt-7 !p-4 sm:!p-5">
              <label htmlFor="quick-input" className="label">Paste a suspicious message or link</label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="quick-input"
                  className="input flex-1"
                  placeholder='e.g. "Your account will be blocked, share OTP" or a link'
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                />
                <button type="submit" className="btn-primary shrink-0 px-5">
                  Check now <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-400">Try an example:</span>
                {QUICK_SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => navigate(`/scan/${s.mode}`, { state: { prefill: s.text, autoScan: true } })}
                    className="chip hover:border-blue-500/40 hover:bg-blue-500/15 hover:text-accent"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400">
              <Link to="/scan/screenshot" className="inline-flex items-center gap-1.5 font-medium hover:text-accent">
                <ScanText className="h-4 w-4" /> Upload screenshot
              </Link>
              <Link to="/scan/qr" className="inline-flex items-center gap-1.5 font-medium hover:text-accent">
                <QrCode className="h-4 w-4" /> Scan QR code
              </Link>
              <Link to="/assistant" className="inline-flex items-center gap-1.5 font-medium hover:text-accent">
                <Bot className="h-4 w-4" /> Ask Cyber Chatbot
              </Link>
              <Link to="/emergency" className="inline-flex items-center gap-1.5 font-semibold text-rose-400 hover:underline">
                I was scammed (Help)
              </Link>
            </div>
          </div>

          <div className="card border-line/90 bg-surface/95 !p-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Example report</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/12 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                <ShieldAlert className="h-3.5 w-3.5" /> High risk · 88/100
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5 text-sm leading-relaxed text-slate-300">
              “Dear customer, your SBI account will be{' '}
              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-medium text-rose-300">blocked today</span>. Update KYC now at{' '}
              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-xs text-rose-300">sbi-kyc-update.xyz</span>”
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle/50 p-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-400" />
                <div>
                  <p className="text-xs font-semibold text-ink">Account suspension threat</p>
                  <p className="text-xs text-slate-400">Fake urgency designed to stop you from verifying.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle/50 p-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                <div>
                  <p className="text-xs font-semibold text-ink">Look-alike domain (.xyz)</p>
                  <p className="text-xs text-slate-400">Mentions SBI, but the real site is sbi.co.in.</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Next step: Open your bank app directly instead of tapping the link.</span>
            </div>
          </div>
        </div>
      </section>

      <section id="checks" className="border-y border-line bg-surface/45 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">Four ways to check before you act</h2>
              <p className="muted mt-1 text-sm">No account needed to scan. Sign in only if you want to save your history.</p>
            </div>
            <Link to="/intelligence" className="text-sm font-semibold text-accent hover:underline">
              Try Scam Practice simulator →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map(({ icon: Icon, title, desc, sample, to }) => (
              <Link
                key={title}
                to={to}
                className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 transition duration-200 hover:-translate-y-0.5 hover:border-blue-500/40 hover:bg-subtle/75"
              >
                <div>
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/12 text-accent">
                    <Icon className="h-5 w-5" aria-hidden />
                  </div>
                  <h3 className="font-display text-base font-bold text-ink group-hover:text-accent">{title}</h3>
                  <p className="muted mt-1.5 text-sm">{desc}</p>
                </div>
                <p className="mt-4 truncate rounded-lg border border-line bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
                  {sample}
                </p>
              </Link>
            ))}
          </div>

          <div className="card mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-500/15 text-accent">
                <Bot className="h-5 w-5" aria-hidden />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-ink">Not sure what to do? Ask the Cyber Chatbot</h3>
                <p className="muted text-sm">Get instant guidance on suspicious calls, UPI frauds, account recovery, and cybercrime reporting in English, हिन्दी, or Hinglish.</p>
              </div>
            </div>
            <Link to="/assistant" className="btn-ghost shrink-0">Open chatbot →</Link>
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 pb-16 pt-14 sm:px-6">
        <h2 className="font-display text-2xl font-bold text-ink">Common questions</h2>
        <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-surface">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-ink hover:bg-subtle/40"
                aria-expanded={openFaq === i}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              >
                {q}
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && <p className="muted px-5 pb-4 text-sm">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-line bg-surface/50">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <Logo />
            <p className="mt-1.5">An aid to your judgement, not a guarantee. In India, call 1930 or report at cybercrime.gov.in.</p>
          </div>
          <div className="flex flex-wrap gap-5 font-medium text-slate-300">
            <Link to="/scan/message" className="hover:text-ink">Scam Checker</Link>
            <Link to="/assistant" className="hover:text-ink">Cyber Chatbot</Link>
            <Link to="/intelligence" className="hover:text-ink">Patterns</Link>
            <Link to="/emergency" className="text-rose-400 hover:underline">Emergency Help</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
