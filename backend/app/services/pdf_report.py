"""Downloadable PDF security report (ReportLab)."""
import io
import os
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..schemas import Report


def _safe(text: str) -> str:
    # The built-in PDF fonts cover Latin text only. Hindi stays readable in the web report.
    text = text.replace("₹", "Rs. ").replace("—", "-").replace("’", "'")
    out = text.encode("cp1252", "replace").decode("cp1252")
    return escape(out).replace("\n", "<br/>")


def build(report: Report) -> bytes:
    buf = io.BytesIO()
    styles = getSampleStyleSheet()
    body, h2 = styles["BodyText"], styles["Heading2"]
    tint = {"high": "#dc2626", "medium": "#d97706", "low": "#0891b2"}[report.risk_level]
    story = [Paragraph("ScamSaarthi AI - Security Report", styles["Title"]),
             Paragraph(_safe(f"{report.scan_type.title()} scan | {report.created_at}"), body), Spacer(1, 10)]
    badge = Table([[f"{report.risk_level.upper()} RISK", f"Score {report.risk_score}/100"]], colWidths=[240, 240])
    badge.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(tint)), ("TEXTCOLOR", (0, 0), (-1, -1), colors.white),
                               ("ALIGN", (0, 0), (-1, -1), "CENTER"), ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                               ("TOPPADDING", (0, 0), (-1, -1), 9), ("BOTTOMPADDING", (0, 0), (-1, -1), 9)]))
    story += [badge, Spacer(1, 8)]

    def section(title: str, lines: list[str]) -> None:
        if lines:
            story.append(Paragraph(title, h2))
            story.extend(Paragraph(_safe(line), body) for line in lines)

    section("Summary", [f"{report.category}. {report.verdict}", report.summary])
    section("Submitted content (sensitive values redacted)", [report.input_preview])
    section("Evidence", [f"- {e.title} [{e.source}]: {e.detail}" + (f' Found: "{e.evidence}"' if e.evidence else "") for e in report.evidence])
    section("AI hypotheses (not verified)", [f"- {h}" for h in report.hypotheses])
    section("Recommended steps", [f"{n}. {r}" for n, r in enumerate(report.recommendations, 1)])
    section("Checks performed", [f"- {l.name}: {l.status}. {l.detail}" for l in report.layers])
    section("Important", ["This is an automated assessment and can be wrong. The score is not a probability of fraud, and a low score does not mean safe. "
                          "If you lost money in India, call 1930 or report at cybercrime.gov.in."])
    SimpleDocTemplate(buf, pagesize=A4, title="ScamSaarthi AI Security Report").build(story)
    return buf.getvalue()
