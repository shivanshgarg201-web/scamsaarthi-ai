# ScamSaarthi AI: Think before you click. Verify before you trust.

AI fraud-prevention web app: scans messages, screenshots, URLs and QR codes, explains the evidence, and recommends actions.
React + TypeScript + Vite + Tailwind (frontend), FastAPI (backend), Google Gemini, Supabase (Postgres, Auth, RLS).

## What was and was not verified (read this first)
| Part | Status |
|---|---|
| Fraud engine (redaction, rules, URL analysis, scoring, QR decoding, OCR, PDF, pattern matching) | **66 automated tests, all passing** (`backend/tests`). Run with fake Gemini output, no internet. |
| Database schema and Row Level Security | **Tested on real PostgreSQL 16**: users cannot read, change or delete each other's rows; anonymous access is blocked; cascade deletes work; the script is safe to re-run. |
| FastAPI routes (`backend/app/routes`) | Compiled but **never executed**: FastAPI could not be installed in my build environment. The first `uvicorn` start is the real test. |
| Live Gemini, Safe Browsing, VirusTotal, Supabase Auth | **Never called**: no keys or network. Request formats follow the public API docs. |
| Frontend | Syntax-checked and the stylesheet compiled, but **never built or opened in a browser**: npm installs were blocked. Expect to fix a few TypeScript or runtime errors on first `npm run build`. |
| Deployment files | Written, not tested. |

## Run it on your computer
Prerequisites: Python 3.11+, Node 20+, a free [Supabase](https://supabase.com) project, a free [Gemini API key](https://aistudio.google.com/apikey).

1. **Database.** In Supabase open *SQL Editor*, paste all of `database/schema.sql`, click *Run*. In *Authentication > Providers* keep Email enabled (for quick testing you can turn off "Confirm email").
2. **Backend.**
   ```
   cd backend
   python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   cp .env.example .env        # then fill GEMINI_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY
   uvicorn app.main:app --reload
   ```
   Open http://localhost:8000/api/health: each service shows `configured` or `unavailable`. Optional: install [Tesseract](https://github.com/tesseract-ocr/tesseract) for local OCR (without it Gemini vision reads screenshots).
3. **Frontend.**
   ```
   cd frontend
   npm install
   cp .env.example .env        # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
   npm run dev
   ```
   Open http://localhost:5173.
4. **Tests:** `cd backend && python -m pytest`

Where keys come from: Supabase > Project Settings > API (URL and the **anon** key; never use the service_role key in this app).
Optional keys: Google Safe Browsing API and VirusTotal. Without them the report says "Unavailable".

## Deploy
- **Supabase:** done in step 1. Under *Authentication > URL configuration* add your Vercel URL as Site URL and `https://<your-site>/reset-password` as a redirect.
- **Backend on Render:** New > Blueprint, point at this repo (`render.yaml`, Docker so Tesseract is included). Set the secret env vars. Set `ALLOWED_ORIGINS` to your Vercel URL (no trailing slash).
- **Frontend on Vercel:** import the repo, root directory `frontend`, framework Vite. Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (your Render URL).
- Render's free tier sleeps when idle, so the first request can take about a minute.

## How scoring works
See `docs/ARCHITECTURE.md`. In short: weighted rule matches combine by noisy-OR; Gemini can raise but never lower the score; AI alone can never produce "High"; a Safe Browsing or VirusTotal hit forces High. The score is a priority number, not a probability, and Low never means safe.

## Security notes
Gemini and reputation keys stay on the server. The backend holds no database admin key: it queries as the logged-in user so RLS applies. OTPs, card numbers, passwords and PAN/Aadhaar-style numbers are redacted before Gemini and before storage. Uploaded images are never stored. Text and images are passed to Gemini as delimited untrusted data, AI quotes are verified against the real text, and malformed AI output is discarded. Rate limiting is in-memory per IP (fine for one server). Known limits: redaction is pattern-based and can miss unusual formats; the Hindi/Hinglish rules cover common phrasings, not all.

## Model name
`GEMINI_MODEL` defaults to `gemini-3.8-flash`, a current model at the time of writing. Google retires models regularly; if you get a "model not found" message, set a current one from https://ai.google.dev/gemini-api/docs/models.
