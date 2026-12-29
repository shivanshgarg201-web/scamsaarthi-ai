"""Layer 1: remove secrets BEFORE text reaches Gemini, the database or a report."""
import re

_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]")
_OTP_WORD = r"(?:otp|one[- ]time (?:password|code)|verification code|ओटीपी)"
_PATTERNS = [
    (re.compile(rf"(?i)({_OTP_WORD}[^\d\n]{{0,30}})\d{{4,8}}\b"), r"\1[OTP REDACTED]"),
    (re.compile(rf"(?i)\b\d{{4,8}}(\s+(?:is|hai|है)[^\n]{{0,30}}{_OTP_WORD})"), r"[OTP REDACTED]\1"),
    (re.compile(r"(?i)\b((?:password|passwd|pwd|passcode|upi pin|atm pin|mpin|pin|cvv)\s*(?:is|hai|[:=-])\s*)\S+"), r"\1[SECRET REDACTED]"),
    (re.compile(r"(?<!\d)(?:\d[ -]?){13,19}(?!\d)"), "[CARD/ACCOUNT NUMBER REDACTED]"),
    (re.compile(r"(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)"), "[ID NUMBER REDACTED]"),
    (re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[PAN REDACTED]"),
    (re.compile(r"(?<!\d)\d{9,12}(?=\s*(?:is your|account))"), "[ACCOUNT NUMBER REDACTED]"),
]


def clean(text: str) -> str:
    return _CONTROL.sub("", text).strip()


def redact(text: str) -> str:
    text = clean(text)
    for pattern, replacement in _PATTERNS:
        text = pattern.sub(replacement, text)
    return text
