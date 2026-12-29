"""Simple in-memory sliding-window limiter (per IP). Suitable for a single server instance."""
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from .config import settings

_hits: dict[str, deque] = defaultdict(deque)


def limit(request: Request) -> None:
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[-1].strip() or (request.client.host if request.client else "unknown")
    now = time.monotonic()
    if len(_hits) > 10_000:
        _hits.clear()
    q = _hits[ip]
    while q and q[0] < now - 60:
        q.popleft()
    if len(q) >= settings.rate_limit_per_minute:
        raise HTTPException(429, "Too many requests. Please wait a minute and try again.", headers={"Retry-After": "60"})
    q.append(now)
