import logging

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response

from .. import db
from ..auth import User, optional_user
from ..config import settings
from ..engine import media, pipeline, url_analysis
from ..ratelimit import limit
from ..schemas import Language, MessageIn, Report, UrlIn
from ..services import gemini, pdf_report

router = APIRouter(prefix="/api", tags=["scans"], dependencies=[Depends(limit)])
log = logging.getLogger("scamsaarthi")


async def _run(user: User | None, scan_type: str, language: str, **kwargs) -> Report:
    try:
        report = await pipeline.run(scan_type, language, **kwargs)
    except (media.BadImage, url_analysis.InvalidUrl) as exc:
        raise HTTPException(422, str(exc))
    except gemini.GeminiUnavailable as exc:
        raise HTTPException(503, str(exc))
    if user:
        try:
            prefs = await db.request(user, "GET", "user_preferences", params={"select": "save_history"})
            if not prefs or prefs[0]["save_history"]:
                report.id = await db.request(user, "POST", "rpc/save_scan", json={"report": report.model_dump(mode="json")})
                report.saved = True
        except HTTPException as exc:
            # The analysis is still valid; tell the user truthfully that saving failed.
            report.save_error = f"This result could not be saved to your history. {exc.detail}"
    return report


async def _read(file: UploadFile) -> bytes:
    return await file.read(settings.max_upload_mb * 1024 * 1024 + 1)


@router.post("/scan/message", response_model=Report)
async def scan_message(body: MessageIn, user: User | None = Depends(optional_user)):
    return await _run(user, "message", body.language, text=body.text)


@router.post("/scan/url", response_model=Report)
async def scan_url(body: UrlIn, user: User | None = Depends(optional_user)):
    return await _run(user, "url", body.language, url=body.url)


@router.post("/scan/image", response_model=Report)
async def scan_image(file: UploadFile = File(...), language: Language = Form("english"), user: User | None = Depends(optional_user)):
    return await _run(user, "screenshot", language, image=await _read(file))


@router.post("/scan/qr", response_model=Report)
async def scan_qr(file: UploadFile = File(...), language: Language = Form("english"), user: User | None = Depends(optional_user)):
    return await _run(user, "qr", language, image=await _read(file))


@router.post("/report/pdf")
def report_pdf(report: Report):
    return Response(pdf_report.build(report), media_type="application/pdf", headers={"Content-Disposition": 'attachment; filename="scamsaarthi-report.pdf"'})
