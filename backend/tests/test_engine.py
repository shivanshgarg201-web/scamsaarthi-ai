"""Unit tests for the fraud engine. No internet or API keys needed: `python -m pytest`"""
import asyncio
import io
import json
import shutil

import cv2
import pytest
from PIL import Image, ImageDraw, ImageFont

from app.engine import media, patterns, pipeline, redact, rules, scoring, url_analysis
from app.schemas import Indicator
from app.services import gemini, pdf_report


def codes(items):
    return {i.code for i in items}


@pytest.fixture(autouse=True)
def no_external_services(monkeypatch):
    for attr in ("gemini_api_key", "safe_browsing_key", "virustotal_key"):
        monkeypatch.setattr(gemini.settings, attr, "")


def scan(kind="message", **kw):
    return asyncio.run(pipeline.run(kind, "english", **kw))


@pytest.mark.parametrize("secret,text", [
    ("482913", "Your OTP is 482913"), ("482913", "482913 is your OTP"),
    ("4111 1111 1111 1111", "card 4111 1111 1111 1111"), ("hunter2", "password: hunter2"),
    ("ABCDE1234F", "PAN ABCDE1234F"), ("1234 5678 9012", "aadhaar 1234 5678 9012"), ("9981", "UPI PIN is 9981"),
])
def test_redaction(secret, text):
    assert secret not in redact.redact(text)


@pytest.mark.parametrize("text,code", [
    ("Please share the OTP with our executive", "otp_request"), ("OTP batao jaldi", "otp_request"),
    ("Your account will be blocked today", "account_block"), ("आपका खाता आज बंद हो जाएगा", "account_block"),
    ("Enter UPI PIN to receive cashback", "upi_collect"), ("Pay the registration fee to join", "advance_fee"),
    ("Guaranteed returns every month", "investment"), ("You have won a car", "lottery"),
    ("Install AnyDesk", "remote_access"), ("You are under digital arrest", "digital_arrest"),
    ("bijli aaj raat kat jayegi", "utility_cut"),
])
def test_rules(text, code):
    assert code in codes(rules.analyse_text(text)[0])


def test_safety_advice_is_not_an_otp_request():
    assert "otp_request" not in codes(rules.analyse_text("Never share your OTP with anyone.")[0])


def test_ordinary_message_has_no_indicators():
    assert rules.analyse_text("Are we still meeting for chai at 5 tomorrow?")[0] == []


def test_entities():
    kinds = {(e.kind, e.value) for e in rules.analyse_text("Call 98765 43210, mail a@fake.com, pay to winner@okaxis, visit http://evil.xyz")[1]}
    assert {("phone", "9876543210"), ("email", "a@fake.com"), ("upi", "winner@okaxis"), ("domain", "evil.xyz")} <= kinds


@pytest.mark.parametrize("url,code", [
    ("https://paypa1.com", "typosquat"), ("https://flipkrat.com", "typosquat"),
    ("https://sbi-kyc-update.xyz", "brand_misuse"), ("https://bit.ly/3abc", "shortener"),
    ("http://example.com/x", "no_https"), ("https://192.168.4.2/login", "ip_host"),
    ("https://google.com@evil.com", "userinfo"), ("https://a.b.c.d.example.com", "deep_subdomain"),
    ("https://xn--pple-43d.com", "punycode"), ("https://example.com/app.apk", "executable"),
])
def test_url_indicators(url, code):
    assert code in codes(url_analysis.analyse(url)[0])


@pytest.mark.parametrize("url", ["https://www.google.com", "https://www.sbi.co.in", "https://onlinesbi.sbi", "https://amazon.in/orders"])
def test_official_domains_are_clean(url):
    assert url_analysis.analyse(url)[0] == []


@pytest.mark.parametrize("bad", ["javascript:alert(1)", "ftp://x.com", "not a url", "http://", "localhost"])
def test_invalid_urls(bad):
    with pytest.raises(url_analysis.InvalidUrl):
        url_analysis.analyse(bad)


def ind(weight, source="rule"):
    return Indicator(code="t", title="t", detail="", weight=weight, source=source)


def test_noisy_or():
    assert scoring.rules_score([ind(50), ind(50)]) == 75


def test_ai_cannot_lower_score():
    assert scoring.final_score([ind(80)], 0) == 80


def test_ai_alone_cannot_be_high():
    assert scoring.final_score([], 100) < 70


def test_intel_hit_is_high():
    assert scoring.final_score([ind(100, "threat_intel")], None) >= 90


@pytest.mark.parametrize("score,level", [(0, "low"), (34, "low"), (35, "medium"), (69, "medium"), (70, "high")])
def test_levels(score, level):
    assert scoring.level(score) == level


def test_scan_without_gemini_is_labelled():
    r = scan(text="URGENT: your account will be blocked. Share the OTP now at http://sbi-verify.xyz")
    assert r.risk_level == "high"
    ai = next(l for l in r.layers if "Gemini" in l.name)
    assert ai.status == "unavailable" and "Rule-based result only" in r.summary


def fake_gemini(monkeypatch, payload):
    seen = {}
    async def call(body):
        seen["body"] = json.dumps(body, ensure_ascii=False)
        return payload if isinstance(payload, str) else json.dumps(payload)
    monkeypatch.setattr(gemini, "_call", call)
    return seen


AI = {"risk_score": 95, "category": "Phishing", "summary": "Looks bad", "recommendations": ["Wait"], "hypotheses": ["May be a kit"],
      "findings": [{"title": "Real", "explanation": "in text", "quote": "send the gift cards"},
                   {"title": "Invented", "explanation": "not in text", "quote": "wire one million"}]}


def test_ai_quotes_are_verified(monkeypatch):
    fake_gemini(monkeypatch, AI)
    r = scan(text="Boss here, send the gift cards today")
    assert [e.title for e in r.evidence if e.source == "ai"] == ["Real"]
    assert any("Invented" in h for h in r.hypotheses)
    assert r.risk_score < 70


def test_malformed_ai_output_is_discarded(monkeypatch):
    fake_gemini(monkeypatch, '{"risk_score": 9999}')
    r = scan(text="hello there friend")
    assert "failed validation" in next(l.detail for l in r.layers if "Gemini" in l.name)


def test_secrets_never_reach_gemini(monkeypatch):
    seen = fake_gemini(monkeypatch, AI)
    scan(text="my OTP is 773311 and password: topsecret99")
    assert "773311" not in seen["body"] and "topsecret99" not in seen["body"]


def qr_bytes(text):
    m = cv2.QRCodeEncoder_create().encode(text)
    m = cv2.copyMakeBorder(m, 4, 4, 4, 4, cv2.BORDER_CONSTANT, value=255)
    m = cv2.resize(m, None, fx=8, fy=8, interpolation=cv2.INTER_NEAREST)
    return cv2.imencode(".png", m)[1].tobytes()


def test_qr_url():
    r = scan("qr", image=qr_bytes("http://paytm-refund-claim.xyz"))
    assert r.risk_level == "high" and "brand_misuse" in codes(r.evidence)


def test_qr_upi():
    r = scan("qr", image=qr_bytes("upi://pay?pa=prize@okaxis&pn=Winner&am=4999"))
    assert {"qr_payment", "qr_amount"} <= codes(r.evidence)


def png(img, fmt="PNG"):
    b = io.BytesIO(); img.save(b, fmt); return b.getvalue()


def test_image_without_qr():
    with pytest.raises(media.BadImage, match="No readable QR"):
        scan("qr", image=png(Image.new("RGB", (200, 200), "white")))


@pytest.mark.parametrize("data", [b"", b"<script>alert(1)</script>", b"x" * (6 * 1024 * 1024)], ids=["empty", "html", "too_big"])
def test_bad_files(data):
    with pytest.raises(media.BadImage):
        media.validate(data)


def test_gif_rejected():
    with pytest.raises(media.BadImage, match="Only PNG"):
        media.validate(png(Image.new("RGB", (5, 5)), "GIF"))


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
def test_supported_formats(fmt):
    media.validate(png(Image.new("RGB", (5, 5)), fmt))


@pytest.mark.skipif(not shutil.which("tesseract"), reason="Tesseract not installed")
def test_screenshot_ocr():
    img = Image.new("RGB", (1300, 180), "white")
    ImageDraw.Draw(img).text((20, 60), "Your account will be blocked today", fill="black", font=ImageFont.load_default(size=48))
    r = scan("screenshot", image=png(img))
    assert "account_block" in codes(r.evidence)


def test_patterns():
    assert patterns.match("you won a KBC lucky draw congratulations")[0]["label"] == "Lottery and reward scam"
    assert len(patterns.summary()) == 8


def test_pdf():
    r = scan(text="You have won a lottery of ₹25,00,000 <b>claim</b> अभी")
    assert pdf_report.build(r).startswith(b"%PDF")
