"""Orchestrates the 7 layers and assembles the explainable report (layer 7)."""
import re
from datetime import datetime, timezone

from ..schemas import Entity, Indicator, LayerStatus, Report
from ..services import gemini, threat_intel
from . import media, redact, rules, scoring, url_analysis

VERDICTS = {"high": "Strong warning signs. Do not click, pay, reply or share anything.",
            "medium": "Suspicious. Verify through an official channel before doing anything.",
            "low": "No strong warning signs found by these checks. This is not a guarantee of safety."}
DEFAULT_STEPS = {
    "high": ["Do not click links, scan codes, pay, or share any OTP or PIN.", "Contact the organisation using the number on its official website, app or your card.",
             "Block and report the sender. Keep screenshots as evidence.", "If you already paid or shared details, call 1930 now and report at cybercrime.gov.in."],
    "medium": ["Pause. Do not act on the message yet.", "Verify the claim through a channel you find yourself, not one given in the message.", "Ask someone you trust to look at it."],
    "low": ["Stay alert: new scams may not match known patterns.", "Never share an OTP, PIN or password, however genuine a message looks."],
}


def _squash(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip().lower()


async def run(scan_type: str, language: str, *, text: str = "", url: str = "", image: bytes = b"") -> Report:
    layers: list[LayerStatus] = []
    indicators: list[Indicator] = []
    entities: list[Entity] = []
    urls: list[str] = []
    categories: list[str] = []
    extracted, mime, preview = "", "", ""

    # Layers 1-2: input processing and extraction
    if scan_type == "message":
        extracted, preview = text, text
    elif scan_type == "url":
        url = url_analysis.normalise(url)
        preview = url
    else:
        img, mime = media.validate(image)
        if scan_type == "screenshot":
            extracted, status = media.ocr(img)
            layers.append(status)
            preview = "Screenshot"
        else:
            payload = media.decode_qr(img)
            if not payload:
                raise media.BadImage("No readable QR code was found. Try a sharper, straight-on image with the whole code visible.")
            layers.append(LayerStatus(name="QR decoder", status="ok", detail="QR code decoded locally. Nothing was opened or paid."))
            preview = payload
            if payload.lower().startswith(("http://", "https://")):
                url = payload
            elif payload.lower().startswith("upi:"):
                indicators += media.analyse_upi(payload)
                categories.append("UPI QR payment request")
                pa = re.search(r"[?&]pa=([^&]+)", payload)
                if pa:
                    entities.append(Entity(kind="upi", value=pa.group(1).replace("%40", "@").lower()))
            else:
                extracted = payload
    layers.insert(0, LayerStatus(name="Input processing", status="ok", detail="Validated; OTPs, card numbers and similar secrets are redacted from text."))

    # Layer 3: rules
    safe_text = redact.redact(extracted)
    if safe_text:
        found, ents, urls, cats = rules.analyse_text(safe_text)
        indicators += found; entities += ents; categories += cats
    if url:
        try:
            found, ents = url_analysis.analyse(url)
            indicators += found; entities += ents
            urls = [url_analysis.normalise(url)]
            if found:
                categories.append("Phishing / malicious link")
        except url_analysis.InvalidUrl as exc:
            raise media.BadImage(f"The QR code contains a malformed link: {exc}")
    layers.append(LayerStatus(name="Rule-based checks", status="ok", detail=f"{len(indicators)} indicator(s) matched"))

    # Layer 4: Gemini
    ai = None
    ai_input = safe_text or redact.redact(url or preview)
    try:
        ai = await gemini.analyse(ai_input, language, image if scan_type == "screenshot" else None, mime, scan_type=scan_type)
        layers.append(LayerStatus(name="Gemini contextual analysis", status="ok"))
    except gemini.GeminiUnavailable as exc:
        layers.append(LayerStatus(name="Gemini contextual analysis", status="unavailable", detail=str(exc)))

    hypotheses: list[str] = []
    if ai:
        if scan_type == "screenshot" and ai.extracted_text:
            vision_text = redact.redact(ai.extracted_text)
            found, ents, more_urls, cats = rules.analyse_text(vision_text)
            seen = {i.code for i in indicators}
            indicators += [f for f in found if f.code not in seen]
            entities += ents; categories += cats
            urls = list(dict.fromkeys(urls + more_urls))
            safe_text = safe_text if len(safe_text) > len(vision_text) else vision_text
        haystack = _squash(f"{ai_input}\n{safe_text}")
        for f in ai.findings:
            if f.quote and _squash(f.quote) in haystack:
                indicators.append(Indicator(code="ai_finding", title=f.title, detail=f.explanation, evidence=redact.redact(f.quote), source="ai"))
            else:
                hypotheses.append(f"{f.title}: {f.explanation}")
        hypotheses += ai.hypotheses

    # Layer 5: threat intelligence
    intel, intel_layers = await threat_intel.check(urls)
    indicators += intel
    layers += intel_layers

    # Layer 6: scoring
    score = scoring.final_score(indicators, ai.risk_score if ai else None)
    lvl = scoring.level(score)
    nothing_ran = scan_type == "screenshot" and not safe_text and not ai
    if nothing_ran:
        raise gemini.GeminiUnavailable("This screenshot could not be analysed: no text could be read locally and Gemini is unavailable.")

    # Layer 7: report
    category = ai.category if ai else (categories[0] if categories else "No known pattern matched")
    summary = ai.summary if ai else (f"Rule-based result only, because AI analysis was unavailable. {len(indicators)} indicator(s) matched." )
    if scan_type == "screenshot":
        preview = safe_text[:500] or "Screenshot (no readable text)"
    entities += [Entity(kind="pattern", value=c) for c in categories[:2]]
    unique = list({(e.kind, e.value): e for e in entities}.values())
    return Report(
        scan_type=scan_type, created_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        input_preview=redact.redact(preview)[:2000], extracted_text=safe_text[:10000] if scan_type == "screenshot" else "",
        risk_score=score, risk_level=lvl, category=category, verdict=VERDICTS[lvl], summary=summary,
        evidence=indicators, hypotheses=hypotheses, recommendations=(ai.recommendations if ai and ai.recommendations else DEFAULT_STEPS[lvl]),
        entities=unique, layers=layers)
