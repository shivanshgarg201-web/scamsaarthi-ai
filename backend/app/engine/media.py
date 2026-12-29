"""Image validation, OCR (Tesseract, optional) and QR decoding (OpenCV)."""
import io
import shutil
from urllib.parse import parse_qs, urlsplit

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError

from ..config import settings
from ..schemas import Indicator, LayerStatus

FORMATS = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}


class BadImage(ValueError):
    pass


def validate(data: bytes) -> tuple[Image.Image, str]:
    if not data:
        raise BadImage("The file is empty.")
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise BadImage(f"The file is larger than {settings.max_upload_mb} MB.")
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in FORMATS:
            raise BadImage("Only PNG, JPG, JPEG and WEBP images are supported.")
        if img.width * img.height > 25_000_000:
            raise BadImage("The image dimensions are too large.")
        fmt = img.format
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise BadImage("This file is not a readable image.")
    return img, FORMATS[fmt]


def ocr(img: Image.Image) -> tuple[str, LayerStatus]:
    if not shutil.which("tesseract"):
        return "", LayerStatus(name="Local OCR (Tesseract)", status="unavailable", detail="Tesseract is not installed; Gemini vision reads the text instead.")
    try:
        import pytesseract
        langs = set(pytesseract.get_languages())
        lang = "eng+hin" if "hin" in langs else "eng"
        text = pytesseract.image_to_string(img.convert("RGB"), lang=lang, timeout=20).strip()
    except Exception:
        return "", LayerStatus(name="Local OCR (Tesseract)", status="error", detail="OCR failed on this image.")
    return text, LayerStatus(name="Local OCR (Tesseract)", status="ok", detail=f"{len(text)} characters extracted")


def decode_qr(img: Image.Image) -> str:
    rgba = img.convert("RGBA")
    flat = Image.new("RGBA", rgba.size, "white")
    flat.alpha_composite(rgba)
    gray = np.array(flat.convert("L"))
    padded = cv2.copyMakeBorder(gray, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
    detector = cv2.QRCodeDetector()
    for candidate in (gray, padded):
        try:
            text, _, _ = detector.detectAndDecode(candidate)
        except cv2.error:
            continue
        if text:
            return text
    return ""


def analyse_upi(payload: str) -> list[Indicator]:
    q = parse_qs(urlsplit(payload).query)
    get = lambda k: (q.get(k) or [""])[0]
    facts = f"Payee ID: {get('pa') or 'missing'} | Name shown: {get('pn') or 'missing'} | Amount: {get('am') or 'not fixed'}"
    found = [Indicator(code="qr_payment", title="This QR code requests a payment", detail="Scanning and approving it SENDS money from your account. A QR code is never needed to receive a refund or prize. The payee name is set by whoever made the code and is not verified.", evidence=facts, weight=40, source="rule")]
    if get("am"):
        found.append(Indicator(code="qr_amount", title="Amount is pre-filled", detail="The creator of this code chose the amount you would pay. Check it carefully.", evidence=get("am"), weight=25, source="rule"))
    return found
