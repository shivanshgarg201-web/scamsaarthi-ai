from typing import Literal
from pydantic import BaseModel, Field

Language = Literal["english", "hindi", "hinglish"]
Level = Literal["low", "medium", "high"]


class MessageIn(BaseModel):
    text: str = Field(min_length=3, max_length=10_000)
    language: Language = "english"


class UrlIn(BaseModel):
    url: str = Field(min_length=3, max_length=2048)
    language: Language = "english"


class Indicator(BaseModel):
    code: str
    title: str
    detail: str
    evidence: str = ""
    weight: int = 0
    source: Literal["rule", "url", "threat_intel", "ai"]


class Entity(BaseModel):
    kind: Literal["domain", "phone", "email", "upi", "pattern"]
    value: str


class LayerStatus(BaseModel):
    name: str
    status: Literal["ok", "unavailable", "skipped", "error"]
    detail: str = ""


class Report(BaseModel):
    id: str | None = None
    scan_type: Literal["message", "screenshot", "url", "qr"]
    created_at: str
    input_preview: str
    extracted_text: str = ""
    risk_score: int = Field(ge=0, le=100)
    risk_level: Level
    category: str
    verdict: str
    summary: str
    evidence: list[Indicator] = []
    hypotheses: list[str] = []
    recommendations: list[str] = []
    entities: list[Entity] = []
    layers: list[LayerStatus] = []
    saved: bool = False
    save_error: str = ""


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=8000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    language: Language = "english"
    history: list[ChatTurn] = Field(default=[], max_length=20)


class EmergencyIn(BaseModel):
    incident: Literal["money_sent", "shared_otp", "shared_card", "clicked_link", "installed_app", "shared_id", "account_hacked"]
    when: Literal["under_1h", "today", "this_week", "older"]
    details: str = Field(default="", max_length=2000)
    language: Language = "english"


class AccountIn(BaseModel):
    full_name: str = Field(default="", max_length=120)
    language: Language = "english"
    save_history: bool = True


class MatchIn(BaseModel):
    text: str = Field(min_length=3, max_length=10_000)
