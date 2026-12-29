export type Language = 'english' | 'hindi' | 'hinglish'
export type Level = 'low' | 'medium' | 'high'
export type ScanType = 'message' | 'screenshot' | 'url' | 'qr'

export interface Indicator { code: string; title: string; detail: string; evidence: string; weight: number; source: 'rule' | 'url' | 'threat_intel' | 'ai' }
export interface Entity { kind: 'domain' | 'phone' | 'email' | 'upi' | 'pattern'; value: string }
export interface LayerStatus { name: string; status: 'ok' | 'unavailable' | 'skipped' | 'error'; detail: string }
export interface Report {
  id: string | null; scan_type: ScanType; created_at: string; input_preview: string; extracted_text: string
  risk_score: number; risk_level: Level; category: string; verdict: string; summary: string
  evidence: Indicator[]; hypotheses: string[]; recommendations: string[]; entities: Entity[]; layers: LayerStatus[]
  saved: boolean; save_error: string
}
export interface ScanRow { id: string; scan_type: ScanType; risk_score: number; risk_level: Level; category: string; input_preview: string; created_at: string }
export interface DashboardStats {
  total: number; high: number; medium: number; low: number; threats: number
  categories: { category: string; count: number }[]
  daily: { day: string; high: number; medium: number; low: number }[]
  recent: ScanRow[]
}
export interface Account { full_name: string; language: Language; save_history: boolean }
