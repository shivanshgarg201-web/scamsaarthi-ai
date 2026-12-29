import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .routes import assistant, history, scans

app = FastAPI(title="ScamSaarthi AI API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Authorization", "Content-Type"])
app.include_router(scans.router)
app.include_router(history.router)
app.include_router(assistant.router)


@app.exception_handler(Exception)
async def unhandled(request, exc):
    logging.getLogger("scamsaarthi").exception("Unhandled error", exc_info=exc)
    return JSONResponse({"detail": "Something went wrong on the server. Please try again."}, status_code=500)


@app.get("/api/health")
def health():
    state = lambda ok: "configured" if ok else "unavailable"
    return {"status": "ok", "services": {"gemini": state(settings.gemini_api_key), "supabase": state(settings.supabase_url and settings.supabase_anon_key),
            "safe_browsing": state(settings.safe_browsing_key), "virustotal": state(settings.virustotal_key)}}
