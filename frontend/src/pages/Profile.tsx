import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../context/Auth'
import type { Account } from '../lib/types'
import { ErrorBox, Notice, PageHeader, Spinner } from '../components/ui'

export default function Profile() {
  const { user } = useAuth()
  const [acc, setAcc] = useState<Account | null>(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.account().then(setAcc).catch((e) => setError(e.message))
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!acc) return
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      setAcc(await api.saveAccount(acc))
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Account & privacy" />
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}
      {!acc && !error && <div className="text-slate-400"><Spinner label="Loading" /></div>}
      {acc && (
        <form onSubmit={save} className="card space-y-5">
          <div>
            <span className="label">Email</span>
            <p className="text-sm font-medium text-ink">{user?.email}</p>
          </div>
          <div>
            <label className="label" htmlFor="fn">Display name</label>
            <input id="fn" className="input" maxLength={120} value={acc.full_name} onChange={(e) => setAcc({ ...acc, full_name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="lg">Preferred language</label>
            <select id="lg" className="input" value={acc.language} onChange={(e) => setAcc({ ...acc, language: e.target.value as Account['language'] })}>
              <option value="english">English</option>
              <option value="hindi">हिन्दी</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-blue-500" checked={acc.save_history} onChange={(e) => setAcc({ ...acc, save_history: e.target.checked })} />
            <span className="text-sm text-ink">
              <b>Save my scan and chat history</b>
              <br />
              <span className="muted">Turn this off and new scans and chats will not be stored.</span>
            </span>
          </label>
          {saved && <Notice>Preferences saved.</Notice>}
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner label="Saving" /> : 'Save changes'}</button>
        </form>
      )}
      <p className="mt-4 text-xs text-slate-400">
        Privacy: OTPs, card numbers, passwords, and ID numbers are stripped before analysis and storage. Uploaded images are never stored.
      </p>
    </div>
  )
}
