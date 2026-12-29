"""Database access through Supabase PostgREST, always as the logged-in user, so RLS applies.
All values travel as JSON or encoded query parameters; no SQL strings are built here."""
import httpx
from fastapi import HTTPException

from .auth import User
from .config import settings


async def request(user: User, method: str, path: str, *, params=None, json=None, prefer: str = ""):
    headers = {"apikey": settings.supabase_anon_key, "Authorization": f"Bearer {user.token}"}
    if prefer:
        headers["Prefer"] = prefer
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.request(method, f"{settings.supabase_url}/rest/v1/{path}", params=params, json=json, headers=headers)
    except httpx.HTTPError:
        raise HTTPException(503, "Could not reach the database.")
    if res.status_code >= 400:
        raise HTTPException(502, "The database request failed. Check that database/schema.sql has been run in Supabase.")
    return res.json() if res.content else None
