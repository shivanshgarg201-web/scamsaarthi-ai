import { API_URL, supabase } from './supabase'
import type { Account, DashboardStats, Language, Report, ScanRow } from './types'

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } }
  if (data.session) headers.set('Authorization', `Bearer ${data.session.access_token}`)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError('Cannot reach the ScamSaarthi server. Check your internet connection or try again shortly.', 0)
  }
  if (!res.ok) {
    let message = `Request failed (${res.status}).`
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') message = body.detail
      else if (Array.isArray(body.detail)) message = 'Please check your input: ' + body.detail.map((d: { msg: string }) => d.msg).join('; ')
    } catch { /* keep default message */ }
    throw new ApiError(message, res.status)
  }
  return res.json() as Promise<T>
}

const json = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })

export const api = {
  health: () => request<{ services: Record<string, 'configured' | 'unavailable'> }>('/api/health'),
  scanMessage: (text: string, language: Language) => request<Report>('/api/scan/message', json({ text, language })),
  scanUrl: (url: string, language: Language) => request<Report>('/api/scan/url', json({ url, language })),
  scanFile: (kind: 'image' | 'qr', file: File, language: Language) => {
    const form = new FormData()
    form.append('file', file)
    form.append('language', language)
    return request<Report>(`/api/scan/${kind}`, { method: 'POST', body: form })
  },
  pdf: async (report: Report) => {
    const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } }
    const res = await fetch(`${API_URL}/api/report/pdf`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}) }, body: JSON.stringify(report) })
    if (!res.ok) throw new ApiError('The PDF could not be generated.', res.status)
    return res.blob()
  },
  chat: (message: string, language: Language, history: { role: string; content: string }[]) =>
    request<{ reply: string; saved: boolean }>('/api/assistant/chat', json({ message, language, history })),
  chatHistory: () => request<{ role: 'user' | 'assistant'; content: string }[]>('/api/assistant/history'),
  clearChat: () => request<{ ok: boolean }>('/api/assistant/history', { method: 'DELETE' }),
  emergency: (incident: string, when: string, details: string, language: Language) =>
    request<{ priority: string; steps: string[]; personalised: string; ai_status: string }>('/api/emergency', json({ incident, when, details, language })),
  history: () => request<ScanRow[]>('/api/history'),
  scan: (id: string) => request<Report>(`/api/history/${id}`),
  deleteScan: (id: string) => request<{ deleted: number }>(`/api/history/${id}`, { method: 'DELETE' }),
  deleteAll: () => request<{ deleted: number }>('/api/history', { method: 'DELETE' }),
  dashboard: () => request<DashboardStats>('/api/dashboard'),
  graph: () => request<{ nodes: { id: string; kind: string; label: string; count?: number }[]; edges: { source: string; target: string }[] }>('/api/intel/graph'),
  patterns: () => request<{ label: string; examples: number; sample: string; keywords: string[] }[]>('/api/intel/patterns'),
  match: (text: string) => request<{ label: string; example: string; similarity: number }[]>('/api/intel/match', json({ text })),
  account: () => request<Account>('/api/account'),
  saveAccount: (a: Account) => request<Account>('/api/account', { method: 'PUT', body: JSON.stringify(a) }),
}

export function downloadBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
