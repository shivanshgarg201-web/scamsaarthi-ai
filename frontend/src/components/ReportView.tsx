import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronDown, Download, FileSearch, HelpCircle, Lightbulb, ShieldAlert, ShieldCheck, ShieldQuestion, TriangleAlert } from 'lucide-react'
import { api, downloadBlob } from '../lib/api'
import type { Report } from '../lib/types'
import { Gauge, LEVEL, Notice, Spinner, TYPE_LABEL, fmtDate } from './ui'

const SOURCE = { rule: 'Pattern check', url: 'Link check', threat_intel: 'Threat database', ai: 'Gemini AI (verified quote)' } as const
const STATUS = {
  ok: ['text-emerald-400', 'Checked'],
  unavailable: ['text-amber-300', 'Unavailable'],
  skipped: ['text-slate-400', 'Skipped'],
  error: ['text-rose-400', 'Unable to verify'],
} as const

export function ReportView({ report }: { report: Report }) {
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const [showTech, setShowTech] = useState(false)
  const Icon = report.risk_level === 'high' ? ShieldAlert : report.risk_level === 'medium' ? ShieldQuestion : ShieldCheck
  const levelStyle = LEVEL[report.risk_level]

  async function download() {
    setPdfBusy(true)
    setPdfError('')
    try {
      downloadBlob(await api.pdf(report), `scamsaarthi-report-${report.created_at.slice(0, 10)}.pdf`)
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Download failed.')
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <div className={`card border ${levelStyle.bg}`}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Gauge score={report.risk_score} level={report.risk_level} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 font-display text-xl font-bold ${levelStyle.text}`}>
                <Icon className="h-5 w-5" aria-hidden />
                {levelStyle.label}
              </span>
              <span className="chip">{TYPE_LABEL[report.scan_type]}</span>
              <span className="chip">{report.category}</span>
            </div>
            <p className="mt-2 text-base font-semibold text-ink">{report.verdict}</p>
            <p className="muted mt-1 text-sm">{report.summary}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button className="btn-ghost !py-2 !text-xs" onClick={download} disabled={pdfBusy}>
                {pdfBusy ? <Spinner label="Preparing PDF" /> : <><Download className="h-3.5 w-3.5" /> Download PDF report</>}
              </button>
              <span className="text-xs text-slate-400">{fmtDate(report.created_at)}</span>
            </div>
            {pdfError && <p className="mt-2 text-sm text-rose-400">{pdfError}</p>}
          </div>
        </div>
      </div>

      {report.save_error && <Notice tone="warn">{report.save_error}</Notice>}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 flex items-center gap-2 font-display text-base font-bold text-ink">
            <TriangleAlert className="h-4.5 w-4.5 text-amber-400" aria-hidden />
            Why this was flagged
          </h2>
          <p className="muted mb-4 text-xs">Evidence matched in your submission.</p>
          {report.evidence.length === 0 ? (
            <p className="text-sm text-slate-300">No warning signs matched in this scan. Stay careful—new scams may not match known patterns.</p>
          ) : (
            <ul className="space-y-2.5">
              {report.evidence.map((e, i) => (
                <li key={i} className="rounded-xl border border-line bg-canvas p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{e.title}</h3>
                    <span className="chip">{SOURCE[e.source]}</span>
                  </div>
                  <p className="muted mt-1 text-sm">{e.detail}</p>
                  {e.evidence && (
                    <p className="mt-2 break-words rounded-lg border border-line bg-subtle px-3 py-2 font-mono text-xs text-slate-200">
                      {e.evidence}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card flex flex-col justify-between">
          <div>
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-ink">
              <Lightbulb className="h-4.5 w-4.5 text-accent" aria-hidden />
              What to do now
            </h2>
            <ol className="space-y-2.5">
              {report.recommendations.map((r, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-200">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue-500/15 text-xs font-bold text-accent">{i + 1}</span>
                  <span>{r}</span>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-5 border-t border-line pt-3 text-xs text-slate-400">
            Lost money in India? Call <b className="text-ink">1930</b> immediately or report at <span className="font-medium text-ink">cybercrime.gov.in</span>.
          </p>
        </section>
      </div>

      <div className="card !p-4">
        <button
          type="button"
          onClick={() => setShowTech((v) => !v)}
          className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-300 hover:text-ink"
          aria-expanded={showTech}
        >
          <span>Technical details &amp; checks run ({report.layers.length})</span>
          <ChevronDown className={`h-4 w-4 text-slate-400 transition ${showTech ? 'rotate-180' : ''}`} />
        </button>

        {showTech && (
          <div className="mt-4 space-y-5 border-t border-line pt-4">
            {report.hypotheses.length > 0 && (
              <div>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <HelpCircle className="h-4 w-4 text-slate-400" aria-hidden />
                  Unverified AI notes
                </h3>
                <p className="muted mb-2 text-xs">Possible concerns without direct text proof—treat as things to double-check.</p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                  {report.hypotheses.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              </div>
            )}

            {report.entities.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Extracted items</h3>
                <div className="flex flex-wrap gap-2">
                  {report.entities.map((e, i) => (
                    <span key={i} className="chip">
                      <b className="text-slate-400">{e.kind}</b>
                      <span className="font-mono">{e.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {report.extracted_text && (
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <FileSearch className="h-4 w-4 text-slate-400" aria-hidden />
                  Text read from image
                </h3>
                <pre className="max-h-52 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-canvas p-3 font-mono text-xs text-slate-300">
                  {report.extracted_text}
                </pre>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold text-ink">Checks performed</h3>
              <ul className="divide-y divide-line text-sm">
                {report.layers.map((l, i) => (
                  <li key={i} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2">
                    <span className="font-medium text-ink">{l.name}</span>
                    <span className={`flex items-center gap-1.5 text-xs ${STATUS[l.status][0]}`}>
                      {l.status === 'ok' && <Check className="h-3.5 w-3.5" />}
                      {STATUS[l.status][1]}
                      {l.detail && <span className="text-slate-400 font-normal">— {l.detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-slate-400">
              Note: Risk scores are priority indicators, not probabilities. A low score does not guarantee safety.
            </p>
          </div>
        )}
      </div>
    </motion.div>
  )
}
