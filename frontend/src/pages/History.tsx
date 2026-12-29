import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import type { Report, ScanRow } from '../lib/types'
import { ReportView } from '../components/ReportView'
import { Empty, ErrorBox, Modal, PageHeader, RiskBadge, Spinner, TYPE_LABEL, fmtDate } from '../components/ui'

export default function History() {
  const [rows, setRows] = useState<ScanRow[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [level, setLevel] = useState('')
  const [open, setOpen] = useState<Report | null>(null)
  const [opening, setOpening] = useState('')
  const [confirm, setConfirm] = useState<'all' | ScanRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(() => {
    setError('')
    api.history().then(setRows).catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const shown = useMemo(
    () =>
      (rows ?? []).filter(
        (r) =>
          (!type || r.scan_type === type) &&
          (!level || r.risk_level === level) &&
          (!q || (r.input_preview + ' ' + r.category).toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, type, level],
  )

  async function view(id: string) {
    setOpening(id)
    try {
      setOpen(await api.scan(id))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this report.')
    } finally {
      setOpening('')
    }
  }

  async function remove() {
    if (!confirm) return
    setDeleting(true)
    try {
      if (confirm === 'all') await api.deleteAll()
      else await api.deleteScan(confirm.id)
      setConfirm(null)
      load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed.')
      setConfirm(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Scan history"
        sub="Your saved reports. Only you can view or delete them."
        right={
          rows && rows.length > 0 ? (
            <button className="btn-danger" onClick={() => setConfirm('all')}>
              <Trash2 className="h-4 w-4" /> Delete all
            </button>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorBox message={error} onRetry={load} /></div>}
      {!rows && !error && <div className="text-slate-400"><Spinner label="Loading history" /></div>}
      {rows && rows.length === 0 && (
        <Empty title="No saved scans yet" action={<Link to="/scan/message" className="btn-primary">Run a check</Link>}>
          Scans you run while signed in (with history saving enabled) are kept here.
        </Empty>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden />
              <input
                className="input !pl-9"
                placeholder="Search previews or categories"
                aria-label="Search history"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <select className="input" aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select className="input" aria-label="Filter by risk" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">All risk levels</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <Empty title="No matches">Try a different search or clear the filters.</Empty>
          ) : (
            <ul className="space-y-3">
              {shown.map((r) => (
                <li key={r.id} className="card flex flex-wrap items-center gap-3 !p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{r.input_preview || '(no preview)'}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{TYPE_LABEL[r.scan_type]} · {r.category} · {fmtDate(r.created_at)}</p>
                  </div>
                  <span className="font-mono text-sm text-slate-400">{r.risk_score}</span>
                  <RiskBadge level={r.risk_level} />
                  <button className="btn-ghost !py-1.5 !text-xs" onClick={() => view(r.id)} disabled={opening === r.id}>
                    {opening === r.id ? <Spinner /> : 'View report'}
                  </button>
                  <button
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    aria-label="Delete this scan"
                    onClick={() => setConfirm(r)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title="Scan report" wide>
        {open && <ReportView report={open} />}
      </Modal>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm === 'all' ? 'Delete all history?' : 'Delete this scan?'}>
        <p className="muted text-sm">
          {confirm === 'all'
            ? 'Every saved scan, report, and extracted indicator will be permanently deleted.'
            : 'This report will be permanently deleted.'}{' '}
          This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
          <button className="btn-danger" onClick={remove} disabled={deleting}>
            {deleting ? <Spinner label="Deleting" /> : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
