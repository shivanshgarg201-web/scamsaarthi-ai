"""Scam Pattern Intelligence: transparent TF-IDF similarity over a labelled example set."""
import json
import math
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-z]{3,}|[\u0900-\u097F]{2,}", text.lower())


@lru_cache
def _model():
    examples = json.loads((Path(__file__).parent.parent / "data" / "scam_examples.json").read_text(encoding="utf-8"))
    df = Counter(t for e in examples for t in set(_tokens(e["text"])))
    idf = {t: math.log((1 + len(examples)) / (1 + n)) + 1 for t, n in df.items()}
    return examples, idf, [_vector(e["text"], idf) for e in examples]


def _vector(text: str, idf: dict) -> dict:
    vec = {t: n * idf[t] for t, n in Counter(_tokens(text)).items() if t in idf}
    norm = math.sqrt(sum(v * v for v in vec.values())) or 1
    return {t: v / norm for t, v in vec.items()}


def summary() -> list[dict]:
    examples, idf, _ = _model()
    out = []
    for label in dict.fromkeys(e["label"] for e in examples):
        docs = [e["text"] for e in examples if e["label"] == label]
        weights: Counter = Counter()
        for doc in docs:
            weights.update(_vector(doc, idf))
        out.append({"label": label, "examples": len(docs), "sample": docs[0], "keywords": [t for t, _ in weights.most_common(6)]})
    return out


def match(text: str) -> list[dict]:
    examples, idf, vectors = _model()
    query = _vector(text, idf)
    scored = sorted(({"label": e["label"], "example": e["text"], "similarity": round(100 * sum(w * v.get(t, 0) for t, w in query.items()))}
                     for e, v in zip(examples, vectors)), key=lambda x: -x["similarity"])
    return [s for s in scored[:3] if s["similarity"] >= 10]
