import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, ShieldCheck, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import type { Language } from '../lib/types'
import { useAuth } from '../context/Auth'
import { ErrorBox, LanguageSelect, Notice, PageHeader, Spinner } from '../components/ui'

interface Msg { role: 'user' | 'assistant'; content: string }

const SUGGESTIONS = [
  'Is this message suspicious? "Your SBI account is blocked, update KYC now"',
  'How can I spot a UPI payment scam?',
  'I clicked a suspicious link. What should I do?',
  'How do I report cybercrime in India?',
]

export default function Assistant() {
  const { user } = useAuth()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [language, setLanguage] = useState<Language>('english')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (user) api.chatHistory().then(setMsgs).catch(() => { /* optional */ })
  }, [user])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs, busy])

  async function send(text: string) {
    const message = text.trim()
    if (!message || busy) return
    setError('')
    setInput('')
    setBusy(true)
    const history = msgs.slice(-20)
    setMsgs((m) => [...m, { role: 'user', content: message }])
    try {
      const res = await api.chat(message, language, history)
      setMsgs((m) => [...m, { role: 'assistant', content: res.reply }])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  async function clear() {
    if (user) {
      try {
        await api.clearChat()
      } catch (e) {
        return setError(e instanceof Error ? e.message : 'Could not clear history.')
      }
    }
    setMsgs([])
  }

  return (
    <div className="flex h-[calc(100vh-12rem)] min-h-[30rem] flex-col">
      <PageHeader
        title="Cybersecurity Chatbot"
        sub="Ask questions about suspicious messages, UPI safety, or reporting cybercrime."
        right={
          <div className="flex items-center gap-2.5">
            <LanguageSelect value={language} onChange={setLanguage} />
            {msgs.length > 0 && (
              <button className="btn-ghost !py-1.5 !text-xs" onClick={clear}>
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>
        }
      />

      {!user && (
        <div className="mb-3">
          <Notice>
            Chats are temporary unless you <Link to="/login" className="font-semibold underline">log in</Link>.
          </Notice>
        </div>
      )}

      <div className="card flex-1 space-y-3 overflow-y-auto !p-4 sm:!p-5" aria-live="polite">
        {msgs.length === 0 && (
          <div className="grid h-full place-items-center text-center">
            <div className="max-w-lg">
              <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-blue-500/15 text-accent">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <p className="font-display text-lg font-bold text-ink">How can I help you stay safe?</p>
              <p className="muted mt-1 text-sm">Ask in English, हिन्दी, or Hinglish, or try a question below.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="chip hover:border-blue-500/40 hover:bg-blue-500/15 hover:text-accent" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start items-start gap-2.5'}`}>
            {m.role === 'assistant' && (
              <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-500/15 text-accent">
                <ShieldCheck className="h-4 w-4" aria-hidden />
              </span>
            )}
            <div
              className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-brand font-medium text-white'
                  : 'border border-line bg-subtle text-ink'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {busy && (
          <div className="text-slate-400">
            <Spinner label="Thinking..." />
          </div>
        )}
        <div ref={end} />
      </div>

      {error && <div className="mt-3"><ErrorBox message={error} /></div>}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void send(input)
        }}
      >
        <label htmlFor="chat" className="sr-only">Your question</label>
        <input
          id="chat"
          className="input"
          maxLength={4000}
          placeholder="Ask a question..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="btn-primary px-4" disabled={busy || !input.trim()} aria-label="Send">
          <Send className="h-4 w-4" />
        </button>
      </form>
      <p className="mt-2 text-xs text-slate-400">The chatbot cannot verify senders or open links. Never share an OTP or PIN.</p>
    </div>
  )
}
