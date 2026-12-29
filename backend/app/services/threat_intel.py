"""Layer 5: reputation lookups. Sends URLs to Google/VirusTotal; never visits them."""
import asyncio
import base64

import httpx

from ..config import settings
from ..schemas import Indicator, LayerStatus


async def _safe_browsing(client: httpx.AsyncClient, urls: list[str]):
    if not settings.safe_browsing_key:
        return [], LayerStatus(name="Google Safe Browsing", status="unavailable", detail="Not configured on this server.")
    try:
        res = await client.post(
            "https://safebrowsing.googleapis.com/v4/threatMatches:find", headers={"x-goog-api-key": settings.safe_browsing_key},
            json={"client": {"clientId": "scamsaarthi", "clientVersion": "1.0"}, "threatInfo": {
                "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
                "platformTypes": ["ANY_PLATFORM"], "threatEntryTypes": ["URL"], "threatEntries": [{"url": u} for u in urls]}})
        res.raise_for_status()
        matches = res.json().get("matches", [])
    except (httpx.HTTPError, ValueError):
        return [], LayerStatus(name="Google Safe Browsing", status="error", detail="Unable to verify: the lookup failed.")
    found = [Indicator(code="safe_browsing", title="Listed by Google Safe Browsing", detail=m.get("threatType", "THREAT"),
                       evidence=m.get("threat", {}).get("url", ""), weight=100, source="threat_intel") for m in matches]
    return found, LayerStatus(name="Google Safe Browsing", status="ok", detail=f"{len(found)} listing(s)" if found else "No known threat found. This does not prove the link is safe.")


async def _virustotal(client: httpx.AsyncClient, urls: list[str]):
    if not settings.virustotal_key:
        return [], LayerStatus(name="VirusTotal", status="unavailable", detail="Not configured on this server.")
    found, unknown = [], 0
    try:
        for url in urls[:3]:
            uid = base64.urlsafe_b64encode(url.encode()).decode().rstrip("=")
            res = await client.get(f"https://www.virustotal.com/api/v3/urls/{uid}", headers={"x-apikey": settings.virustotal_key})
            if res.status_code == 404:
                unknown += 1
                continue
            res.raise_for_status()
            bad = res.json()["data"]["attributes"]["last_analysis_stats"].get("malicious", 0)
            if bad >= 3:
                found.append(Indicator(code="virustotal", title="Flagged on VirusTotal", detail=f"{bad} security engines marked this link malicious.", evidence=url, weight=100, source="threat_intel"))
    except (httpx.HTTPError, ValueError, KeyError):
        return found, LayerStatus(name="VirusTotal", status="error", detail="Unable to verify: the lookup failed.")
    if unknown == len(urls[:3]):
        detail = "Unable to verify: VirusTotal has no record of this link."
    elif found:
        detail = f"{len(found)} link(s) flagged"
    else:
        detail = "No known threat found. This does not prove the link is safe."
    return found, LayerStatus(name="VirusTotal", status="ok", detail=detail)


async def check(urls: list[str]) -> tuple[list[Indicator], list[LayerStatus]]:
    if not urls:
        return [], [LayerStatus(name="Threat intelligence", status="skipped", detail="No web links to check.")]
    async with httpx.AsyncClient(timeout=15) as client:
        results = await asyncio.gather(_safe_browsing(client, urls), _virustotal(client, urls))
    return [i for found, _ in results for i in found], [status for _, status in results]
