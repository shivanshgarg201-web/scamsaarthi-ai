"""All configuration comes from environment variables (or backend/.env locally)."""
import os
from pathlib import Path


def _load_dotenv() -> None:
    path = Path(__file__).resolve().parent.parent / ".env"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


def env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


class Settings:
    gemini_api_key = env("GEMINI_API_KEY")
    gemini_model = env("GEMINI_MODEL", "gemini-3-flash-preview")
    gemini_base_url = env("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta").rstrip("/")
    safe_browsing_key = env("SAFE_BROWSING_API_KEY")
    virustotal_key = env("VIRUSTOTAL_API_KEY")
    supabase_url = env("SUPABASE_URL").rstrip("/")
    supabase_anon_key = env("SUPABASE_ANON_KEY")
    allowed_origins = [o.strip().rstrip("/") for o in env("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
    max_upload_mb = int(env("MAX_UPLOAD_MB", "5"))
    rate_limit_per_minute = int(env("RATE_LIMIT_PER_MINUTE", "20"))


settings = Settings()
