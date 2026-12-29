"""Verifies Supabase access tokens by asking Supabase Auth who the token belongs to."""
from dataclasses import dataclass

import httpx
from fastapi import Header, HTTPException

from .config import settings


@dataclass
class User:
    id: str
    token: str


async def optional_user(authorization: str | None = Header(default=None)) -> User | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "Invalid Authorization header.")
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(503, "Supabase is not configured on the server.")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            res = await client.get(f"{settings.supabase_url}/auth/v1/user", headers={"apikey": settings.supabase_anon_key, "Authorization": f"Bearer {token}"})
    except httpx.HTTPError:
        raise HTTPException(503, "Could not reach the authentication service.")
    if res.status_code != 200:
        raise HTTPException(401, "Your session has expired. Please log in again.")
    return User(id=res.json()["id"], token=token)


async def required_user(authorization: str | None = Header(default=None)) -> User:
    user = await optional_user(authorization)
    if user is None:
        raise HTTPException(401, "Please log in to use this feature.")
    return user
