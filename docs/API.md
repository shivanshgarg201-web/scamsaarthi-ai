# API reference

Base URL: `http://localhost:8000` locally. Interactive docs: `/docs`. Send `Authorization: Bearer <Supabase access token>` to save results or use user data.
Errors are JSON: `{"detail": "message"}`. Status codes: 401 not logged in, 422 bad input, 429 rate limited, 503 an upstream service is unavailable.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | no | Which services are configured |
| POST | `/api/scan/message` | optional | `{text, language}` |
| POST | `/api/scan/url` | optional | `{url, language}` |
| POST | `/api/scan/image` | optional | multipart `file` (PNG/JPG/WEBP) + `language` |
| POST | `/api/scan/qr` | optional | multipart `file` + `language` |
| POST | `/api/report/pdf` | no | Report JSON in, PDF out |
| POST | `/api/assistant/chat` | optional | `{message, language, history[]}` |
| GET/DELETE | `/api/assistant/history` | yes | Saved chat |
| POST | `/api/emergency` | no | `{incident, when, details, language}` |
| GET | `/api/history`, `/api/history/{id}` | yes | Saved scans |
| DELETE | `/api/history`, `/api/history/{id}` | yes | Delete all / one |
| GET | `/api/dashboard` | yes | Counts, categories, 14-day activity |
| GET | `/api/intel/graph` | yes | Nodes and edges from your saved scans |
| GET | `/api/intel/patterns`, POST `/api/intel/match` | no | Labelled-pattern library and similarity |
| GET/PUT | `/api/account` | yes | Name, language, save-history switch |

`language` is `english`, `hindi` or `hinglish`. Scan endpoints return a `Report`: `risk_score`, `risk_level`, `category`, `verdict`, `summary`,
`evidence[]` (each with `source` = rule / url / threat_intel / ai), `hypotheses[]` (unverified AI guesses), `recommendations[]`, `entities[]`, `layers[]` (status of every check, including "unavailable").
