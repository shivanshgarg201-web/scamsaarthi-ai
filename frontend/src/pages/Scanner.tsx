import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Link2, MessageSquareWarning, QrCode, ScanText, Search, Upload } from 'lucide-react'
import { api } from '../lib/api'
import { MAX_UPLOAD_MB } from '../lib/supabase'
import type { Language, Report, ScanType } from '../lib/types'
import { useAuth } from '../context/Auth'
import { ReportView } from '../components/ReportView'
import { ErrorBox, LanguageSelect, Notice, PageHeader, Spinner } from '../components/ui'

const MODES: { id: ScanType; label: string; icon: typeof Search }[] = [
  { id: 'message', label: 'Message', icon: MessageSquareWarning },
  { id: 'screenshot', label: 'Screenshot', icon: ScanText },
  { id: 'url', label: 'Link / URL', icon: Link2 },
  { id: 'qr', label: 'QR code', icon: QrCode },
]

const COPY: Record<ScanType, { title: string; sub: string; placeholder?: string }> = {
  message: {
    title: 'Check a message',
    sub: 'Paste an SMS, WhatsApp message, email, bank alert, or job offer. Supports English, Hindi, and Hinglish.',
    placeholder: 'Paste the suspicious message here...',
  },
  url: {
    title: 'Check a link',
    sub: 'Inspects the web address, domain look-alikes, and reputation records without opening the website.',
    placeholder: 'https://example.com/login',
  },
  screenshot: {
    title: 'Check a screenshot',
    sub: `Upload a PNG, JPG, or WEBP screenshot (up to ${MAX_UPLOAD_MB} MB). Gemini vision and OCR inspect the text; images are never stored.`,
  },
  qr: {
    title: 'Check a QR code',
    sub: `Upload a QR code image (up to ${MAX_UPLOAD_MB} MB) to decode and inspect it safely before opening or paying.`,
  },
}

const TEXT_EXAMPLES: Partial<Record<ScanType, { label: string; value: string }[]>> = {
  message: [
    { label: 'Fake KYC SMS', value: 'Dear customer, your SBI account will be blocked today. Update your KYC now at http://sbi-kyc-update.xyz' },
    { label: 'UPI Collect Scam', value: 'Cashback of Rs 2999 approved! Enter your UPI PIN to receive money into your account.' },
    { label: 'Normal Message', value: 'Hey, are we still meeting at 5 PM tomorrow near the metro station?' },
  ],
  url: [
    { label: 'Look-alike Domain', value: 'https://paypa1-secure.xyz/login' },
    { label: 'Official Bank', value: 'https://www.sbi.co.in' },
  ],
}

const FILE_EXAMPLES: Partial<Record<ScanType, { label: string; path: string; name: string }>> = {
  screenshot: { label: 'Load sample scam SMS screenshot', path: '/samples/sample-screenshot.png', name: 'sample-scam-sms.png' },
  qr: { label: 'Load sample UPI scam QR code', path: '/samples/sample-qr.png', name: 'sample-upi-qr.png' },
}

const TYPES = ['image/png', 'image/jpeg', 'image/webp']

export default function Scanner({ mode }: { mode: ScanType }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const copy = COPY[mode]

  const [language, setLanguage] = useState<Language>('english')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [report, setReport] = useState<Report | null>(null)
  const [drag, setDrag] = useState(false)
  const [aiReady, setAiReady] = useState<boolean | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.health().then((h) => setAiReady(h.services.gemini === 'configured')).catch(() => setAiReady(null))
  }, [])

  const runScan = useCallback(
    async (overrideText?: string, overrideFile?: File) => {
      const value = (overrideText ?? text).trim()
      const activeFile = overrideFile ?? file
      setError('')
      setFieldError('')
      setReport(null)

      if (mode === 'message' && value.length < 3) return setFieldError('Please paste at least a few words of the message.')
      if (mode === 'url' && !value) return setFieldError('Please enter a web address.')
      if ((mode === 'screenshot' || mode === 'qr') && !activeFile) return setFieldError('Please choose an image first.')

      setBusy(true)
      try {
        if (mode === 'message') setReport(await api.scanMessage(value, language))
        else if (mode === 'url') setReport(await api.scanUrl(value, language))
        else setReport(await api.scanFile(mode === 'qr' ? 'qr' : 'image', activeFile!, language))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong.')
      } finally {
        setBusy(false)
      }
    },
    [mode, text, file, language],
  )

  useEffect(() => {
    const state = location.state as { prefill?: string; autoScan?: boolean } | null
    setFile(null)
    setReport(null)
    setError('')
    setFieldError('')
    if (state?.prefill && (mode === 'message' || mode === 'url')) {
      setText(state.prefill)
      if (state.autoScan) {
        void runScan(state.prefill)
      }
      navigate(location.pathname, { replace: true, state: null })
    } else {
      setText('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const href = URL.createObjectURL(file)
    setPreview(href)
    return () => URL.revokeObjectURL(href)
  }, [file])

  useEffect(() => {
    if (report) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [report])

  function pick(f: File | undefined) {
    setFieldError('')
    setReport(null)
    if (!f) return
    if (!TYPES.includes(f.type)) return setFieldError('Please choose a PNG, JPG, JPEG, or WEBP image.')
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) return setFieldError(`That file is ${(f.size / 1048576).toFixed(1)} MB. The limit is ${MAX_UPLOAD_MB} MB.`)
    setFile(f)
  }

  async function loadSampleFile() {
    const sample = FILE_EXAMPLES[mode]
    if (!sample) return
    setFieldError('')
    try {
      const res = await fetch(sample.path)
      const blob = await res.blob()
      const sampleFile = new File([blob], sample.name, { type: 'image/png' })
      setFile(sampleFile)
      void runScan(undefined, sampleFile)
    } catch {
      setFieldError('Could not load the sample image.')
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    pick(e.dataTransfer.files[0])
  }

  const isFile = mode === 'screenshot' || mode === 'qr'
  const textExamples = TEXT_EXAMPLES[mode]
  const fileSample = FILE_EXAMPLES[mode]

  return (
    <div>
      <PageHeader
        title="Scam Checker"
        sub="Choose what you want to check below."
        right={
          <div className="flex flex-wrap items-center gap-3">
            {aiReady !== null && (
              <span className="chip text-xs">
                <span className={`h-2 w-2 rounded-full ${aiReady ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                {aiReady ? 'Gemini AI active' : 'Rules-only mode'}
              </span>
            )}
            <LanguageSelect value={language} onChange={setLanguage} />
          </div>
        }
      />

      <div className="mb-5 inline-flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5" role="tablist" aria-label="Check type">
        {MODES.map(({ id, label, icon: Icon }) => {
          const active = mode === id
          return (
            <Link
              key={id}
              to={`/scan/${id}`}
              role="tab"
              aria-selected={active}
              className={`btn !rounded-xl !px-3.5 !py-2 ${active ? 'bg-brand text-white shadow-sm' : 'text-slate-400 hover:bg-subtle hover:text-ink'}`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </Link>
          )
        })}
      </div>

      {!user && (
        <div className="mb-5">
          <Notice>
            You can check anything without signing in. <Link to="/signup" className="font-semibold underline">Create a free account</Link> if you want to save results.
          </Notice>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void runScan()
        }}
        className="card space-y-4"
        noValidate
      >
        <div>
          <h2 className="font-display text-lg font-bold text-ink">{copy.title}</h2>
          <p className="muted mt-0.5 text-sm">{copy.sub}</p>
        </div>

        {!isFile && mode === 'message' && (
          <div>
            <label htmlFor="msg" className="label">Message text</label>
            <textarea
              id="msg"
              className="input min-h-36 resize-y"
              maxLength={10000}
              placeholder={copy.placeholder}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>OTPs, card numbers, and passwords are automatically stripped before analysis.</span>
              <span>{text.length}/10000</span>
            </div>
          </div>
        )}

        {mode === 'url' && (
          <div>
            <label htmlFor="url" className="label">Web address</label>
            <input
              id="url"
              className="input font-mono"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              maxLength={2048}
              placeholder={copy.placeholder}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        )}

        {textExamples && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">Sample inputs:</span>
            {textExamples.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setText(ex.value)
                  setFieldError('')
                }}
                className="chip hover:border-blue-500/40 hover:bg-blue-500/15 hover:text-accent"
              >
                {ex.label}
              </button>
            ))}
          </div>
        )}

        {isFile && (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="label !mb-0">{mode === 'qr' ? 'QR code image' : 'Screenshot'}</span>
              {fileSample && (
                <button type="button" onClick={loadSampleFile} disabled={busy} className="chip hover:border-blue-500/40 hover:bg-blue-500/15 hover:text-accent">
                  {fileSample.label}
                </button>
              )}
            </div>
            <label
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              className={`grid min-h-48 cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                drag ? 'border-brand bg-blue-500/10' : 'border-line bg-canvas hover:border-slate-500'
              }`}
            >
              <input type="file" accept={TYPES.join(',')} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              {preview ? (
                <img src={preview} alt="Selected upload preview" className="max-h-72 rounded-xl border border-line" />
              ) : (
                <div>
                  <Upload className="mx-auto mb-2.5 h-7 w-7 text-accent" aria-hidden />
                  <p className="text-sm font-semibold text-ink">Drop an image here, or click to browse</p>
                  <p className="muted mt-1 text-xs">PNG, JPG, JPEG, or WEBP up to {MAX_UPLOAD_MB} MB</p>
                </div>
              )}
            </label>
            {file && (
              <p className="mt-2 text-xs text-slate-400">
                {file.name} ({(file.size / 1024).toFixed(0)} KB) ·{' '}
                <button
                  type="button"
                  className="font-medium text-accent underline"
                  onClick={() => {
                    setFile(null)
                    setReport(null)
                  }}
                >
                  Remove
                </button>
              </p>
            )}
          </div>
        )}

        {fieldError && <p role="alert" className="text-sm font-medium text-rose-400">{fieldError}</p>}

        <div className="flex flex-wrap items-center gap-4">
          <button className="btn-primary px-5" disabled={busy}>
            {busy ? <Spinner label="Analysing..." /> : <><Search className="h-4 w-4" /> Check now</>}
          </button>
          {busy && <span className="text-xs text-slate-400">Redacting secrets, running rules &amp; Gemini AI...</span>}
        </div>
      </form>

      <div ref={resultRef} className="mt-6 scroll-mt-20">
        {error && <ErrorBox message={error} />}
        {report && <ReportView report={report} />}
      </div>
    </div>
  )
}
