"""Layer 6: risk score. The algorithm is documented in docs/ARCHITECTURE.md."""
from ..schemas import Indicator


def rules_score(indicators: list[Indicator]) -> int:
    remaining = 1.0
    for item in indicators:
        if item.source in ("rule", "url"):
            remaining *= 1 - min(max(item.weight, 0), 100) / 100
    return round(100 * (1 - remaining))


def final_score(indicators: list[Indicator], ai_score: int | None) -> int:
    rules = rules_score(indicators)
    score = rules if ai_score is None else max(rules, round(0.5 * rules + 0.5 * ai_score))
    intel_hit = any(i.source == "threat_intel" for i in indicators)
    if rules < 20 and not intel_hit:
        score = min(score, 69)
    if intel_hit:
        score = max(score, 90)
    return min(score, 100)


def level(score: int) -> str:
    return "high" if score >= 70 else "medium" if score >= 35 else "low"
