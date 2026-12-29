"""Layers 2-3: entity extraction and deterministic scam rules (English, Hindi, Hinglish)."""
import re

from ..schemas import Entity, Indicator
from . import url_analysis

# (code, title, explanation, weight, category, regex)
RULES = [
    ("otp_request", "Asks for an OTP, PIN or password", "Banks and genuine companies never ask you to tell them an OTP, PIN, CVV or password.", 70, "Credential / OTP theft",
     r"(?:share|send|tell|provide|enter|give|reply with|batao|bataye|bataiye|bhejo|bhej do|बताएं|बताइए|भेजें|भेजो).{0,40}(?:\botp\b|\bpin\b|\bcvv\b|password|ओटीपी|पिन)|(?:\botp\b|\bpin\b|\bcvv\b|ओटीपी).{0,30}(?:share karo|share karein|batao|bataiye|bhejo|bhej do|बताएं|बताइए|भेजें)"),
    ("urgency", "Urgency or threats", "Pressure to act immediately is designed to stop you from checking.", 32, "Social engineering",
     r"\b(?:urgent(?:ly)?|immediately|within \d+ (?:minutes?|hours?)|act now|last chance|final warning|expires? today|turant|abhi ke abhi|jaldi)\b|तुरंत|अंतिम चेतावनी"),
    ("account_block", "Threatens to block an account or service", "'Your account will be blocked' is the classic opening of a fake bank or KYC alert.", 48, "Fake banking alert",
     r"(?:account|a/c|card|sim|kyc|upi|khata|खाता).{0,50}(?:block|suspend|deactivat|frozen|freeze|band ho|bandh|बंद|ब्लॉक)|(?:update|complete|verify).{0,20}\bkyc\b"),
    ("upi_collect", "UPI 'receive money' trick", "You never need to enter your UPI PIN or approve a request to RECEIVE money.", 72, "UPI payment scam",
     r"(?:enter|daalo|dalo).{0,20}(?:upi )?pin.{0,40}(?:receive|get|refund|cashback)|(?:accept|approve).{0,30}(?:collect|payment) request|(?:scan).{0,30}(?:receive|get).{0,20}(?:money|refund|cashback)|(?:receive|refund|cashback).{0,40}(?:enter|approve|pin)"),
    ("advance_fee", "Asks for money up front", "Paying a fee to get a job, loan, prize or refund is a hallmark of fraud.", 58, "Advance-fee fraud",
     r"(?:registration|processing|security|training|verification|joining|release|customs) (?:fee|charge|deposit|amount)|pay (?:rs\.?|₹|inr) ?[\d,]+ (?:to|for)|शुल्क"),
    ("job_bait", "Too-good-to-be-true work offer", "High pay for trivial work, without an interview, is typical of task and job scams.", 48, "Fake job / internship",
     r"work from home.{0,60}(?:earn|₹|rs)|earn.{0,30}(?:per day|daily|/day)|(?:like|rate) (?:videos|reviews|hotels).{0,40}(?:earn|paid)|selected.{0,40}(?:without interview|no interview)|no interview|part[- ]time.{0,40}(?:telegram|whatsapp)|ghar baithe.{0,30}kama"),
    ("investment", "Guaranteed or unrealistic returns", "No genuine investment can guarantee high returns.", 62, "Investment fraud",
     r"guaranteed (?:returns?|profit|income)|double your (?:money|investment)|\d{2,3}% (?:returns?|profit)|risk[- ]free (?:returns?|profit|investment)|paisa double|पैसा दोगुना"),
    ("lottery", "Unexpected prize or reward", "You cannot win a lottery or draw you never entered.", 58, "Lottery / reward scam",
     r"(?:you(?:'ve| have)? won|congratulations.{0,40}(?:won|winner|selected for)|lucky (?:draw|winner)|\bKBC\b.{0,40}(?:win|lottery)|lottery|claim your (?:prize|reward|gift)|jeet (?:gaye|chuke)|लॉटरी|इनाम)"),
    ("remote_access", "Asks you to install an app", "Screen-sharing apps or APKs sent in chat can give a stranger control of your phone.", 72, "Malicious app / remote access",
     r"anydesk|teamviewer|quick ?support|rustdesk|\.apk\b|install (?:this|the) app"),
    ("digital_arrest", "Police / agency intimidation", "There is no such thing as a 'digital arrest'. Police and courts do not demand money on calls.", 78, "Impersonation of authority",
     r"digital arrest|(?:cbi|police|customs|narcotics|\bed\b|trai).{0,60}(?:arrest|warrant|case (?:has been )?(?:filed|registered)|parcel|illegal)|गिरफ्तार"),
    ("utility_cut", "Utility disconnection threat", "Fake electricity or gas disconnection messages push victims to call a scammer's number.", 58, "Impersonation",
     r"(?:electricity|power|bijli|gas|बिजली).{0,50}(?:disconnect|cut|kat|काट)"),
    ("care_number", "Unverified helpline number", "Scammers publish fake customer-care numbers. Use only the number on the official app, website or your card.", 30, "Fake customer care",
     r"(?:customer care|helpline|support|officer).{0,40}(?:\+?91[- ]?)?[6-9]\d{4}[- ]?\d{5}|(?:call|contact) .{0,30}(?:\+?91[- ]?)?[6-9]\d{4}[- ]?\d{5}"),
    ("identity_docs", "Asks for identity documents", "Aadhaar, PAN or selfies sent to strangers can be used for loans or SIMs in your name.", 45, "Identity theft",
     r"(?:send|share|upload|bhejo|submit).{0,40}(?:aadhaa?r|\bpan\b|passport|selfie|आधार)"),
    ("impersonal", "Generic greeting", "Your bank knows your name.", 10, "Phishing",
     r"dear (?:customer|user|sir/madam|account holder|valued)"),
]
_COMPILED = [(c, t, d, w, cat, re.compile(rx, re.I | re.S)) for c, t, d, w, cat, rx in RULES]

_URL = re.compile(r"(?i)\b(?:https?://[^\s<>\"']+|www\.[^\s<>\"']+|(?<!@)(?:[a-z0-9-]+\.)+(?:com|in|net|org|xyz|top|click|info|co|ly|me|io|app|online|site|live|shop|icu)\b(?:/[^\s<>\"']*)?)")
_EMAIL = re.compile(r"(?i)\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b")
_UPI = re.compile(r"(?i)(?<![\w.])[\w.-]{2,}@[a-z]{2,}(?![\w.-])")
_PHONE = re.compile(r"(?<!\d)(?:\+?91[- ]?)?([6-9]\d{4})[- ]?(\d{5})(?!\d)")


def extract_urls(text: str) -> list[str]:
    emails_removed = _EMAIL.sub(" ", text)
    return list(dict.fromkeys(u.rstrip(".,;:!?)]}।") for u in _URL.findall(emails_removed)))[:10]


def analyse_text(text: str) -> tuple[list[Indicator], list[Entity], list[str], list[str]]:
    """Returns (indicators, entities, urls, categories ordered by rule weight)."""
    found: list[Indicator] = []
    cats: list[tuple[int, str]] = []
    for code, title, detail, weight, category, rx in _COMPILED:
        match = rx.search(text)
        if not match:
            continue
        before = text[max(0, match.start() - 35):match.start()].lower()
        warning = re.search(r"(?:never|do not|don't|dont|mat |na karein|न करें)", before + match.group(0)[:20].lower())
        if code == "otp_request" and warning:
            continue  # "Never share your OTP" is safety advice, not a request
        found.append(Indicator(code=code, title=title, detail=detail, evidence=match.group(0)[:300], weight=weight, source="rule"))
        cats.append((weight, category))
    urls, entities = extract_urls(text), []
    for url in urls:
        try:
            url_found, url_entities = url_analysis.analyse(url)
        except url_analysis.InvalidUrl:
            continue
        for item in url_found:
            if not any(f.code == item.code for f in found):
                found.append(item)
                cats.append((item.weight, "Phishing / malicious link"))
        entities += url_entities
    emails = set(_EMAIL.findall(text))
    entities += [Entity(kind="email", value=e.lower()) for e in emails]
    entities += [Entity(kind="upi", value=u.lower()) for u in set(_UPI.findall(text))]
    entities += [Entity(kind="phone", value=a + b) for a, b in set(_PHONE.findall(text))]
    unique = list({(e.kind, e.value): e for e in entities}.values())
    cats.sort(reverse=True)
    return found, unique, urls, [c for _, c in cats]
