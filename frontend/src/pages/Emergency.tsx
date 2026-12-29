import { useState } from 'react'
import { Phone, Siren } from 'lucide-react'
import { api } from '../lib/api'
import type { Language } from '../lib/types'
import { ErrorBox, LanguageSelect, Notice, PageHeader, Spinner } from '../components/ui'

const INCIDENTS = [
  ['money_sent', 'I sent money to a scammer'],
  ['shared_otp', 'I shared an OTP or PIN'],
  ['shared_card', 'I shared card details'],
  ['clicked_link', 'I clicked a suspicious link'],
  ['installed_app', 'I installed an app they sent'],
  ['shared_id', 'I shared Aadhaar, PAN or a selfie'],
  ['account_hacked', 'My account was taken over'],
] as const

const WHEN = [
  ['under_1h', 'Less than an hour ago'],
  ['today', 'Earlier today'],
  ['this_week', 'This week'],
  ['older', 'Longer ago'],
] as const

type Result = Awaited<ReturnType<typeof api.emergency>>

export default function Emergency() {
  const [incident, setIncident] = useState<string>('money_sent')
  const [when, setWhen] = useState<string>('under_1h')
  const [details, setDetails] = useState('')
  const [language, setLanguage] = useState<Language>('english')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [res, setRes] = useState<Result | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setRes(null)
    setBusy(true)
    try {
      setRes(await api.emergency(incident, when, details, language))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Emergency help"
        sub="Tell us what happened to get clear, step-by-step actions right away."
        right={<LanguageSelect value={language} onChange={setLanguage} />}
      />

      <div className="card mb-5 flex flex-wrap items-center gap-4 border-rose-500/30 bg-rose-500/[0.08]">
        <Phone className="h-5 w-5 shrink-0 text-rose-400" aria-hidden />
        <div className="flex-1 text-sm text-rose-100">
          <b className="font-semibold text-white">If money was taken, call 1930 now</b> (National Cyber Crime Helpline in India), then follow the steps below.
        </div>
        <a href="tel:1930" className="btn-danger">Call 1930</a>
      </div>

      <form onSubmit={submit} className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="inc">What happened?</label>
            <select id="inc" className="input" value={incident} onChange={(e) => setIncident(e.target.value)}>
              {INCIDENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="when">When did it happen?</label>
            <select id="when" className="input" value={when} onChange={(e) => setWhen(e.target.value)}>
              {WHEN.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="det">Extra details (optional)</label>
          <textarea
            id="det"
            className="input min-h-24"
            maxLength={2000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Example: which bank or app was involved. Never type OTPs, PINs, or card numbers."
          />
        </div>
        <button className="btn-primary" disabled={busy}>
          {busy ? <Spinner label="Preparing steps" /> : <><Siren className="h-4 w-4" /> Get my action plan</>}
        </button>
      </form>

      <div className="mt-6 space-y-4">
        {error && <ErrorBox message={error} />}
        {res && (
          <>
            <Notice tone="warn"><b>{res.priority}</b></Notice>
            <section className="card">
              <h2 className="mb-3 font-display text-lg font-bold text-ink">Do these in order</h2>
              <ol className="space-y-3">
                {res.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm text-slate-200">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blue-500/15 text-xs font-bold text-accent">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </section>
            {res.personalised ? (
              <section className="card">
                <h2 className="mb-2 font-display text-lg font-bold text-ink">Additional guidance</h2>
                <p className="whitespace-pre-wrap text-sm text-slate-200">{res.personalised}</p>
              </section>
            ) : (
              <p className="text-xs text-slate-400">{res.ai_status}</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
