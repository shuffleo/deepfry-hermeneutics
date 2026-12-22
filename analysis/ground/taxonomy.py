"""Canonical targets shared by analysis, review and the web manifest."""

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TAXONOMY = ROOT / "content/keyword-taxonomy.json"


def masters_for(root: Path, view: str) -> Path:
    if not re.fullmatch(r"[a-z0-9-]+\.[a-z0-9-]+", view):
        raise ValueError(f"Invalid view key: {view!r}")
    stills = root / "stills"
    return stills if view == "hk.nano-banana-pro" else stills / view


def load_taxonomy(path: Path = TAXONOMY) -> tuple[list[dict], str]:
    raw = path.read_bytes()
    data = json.loads(raw)
    if data.get("schemaVersion") != 1:
        raise ValueError("Unknown keyword taxonomy version")
    tags, categories = data["tags"], data["categories"]
    category_ids = {c["id"] for c in categories}
    if not tags or not categories or len(category_ids) != len(categories):
        raise ValueError("Keyword taxonomy needs tags and unique categories")
    ids, prompts = set(), set()
    for target in tags:
        identifier, prompt = target["id"], target["prompt"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", identifier) or identifier in ids:
            raise ValueError(f"Invalid or duplicate taxonomy ID: {identifier!r}")
        if not prompt or prompt != " ".join(prompt.lower().replace(".", " ").split()) or prompt in prompts:
            raise ValueError(f"Invalid or duplicate taxonomy prompt: {prompt!r}")
        if target["category"] not in category_ids or not target["en"].strip() or not target["zh"].strip():
            raise ValueError(f"Taxonomy target {identifier!r} needs a category and bilingual names")
        if prompt in target.get("compareWith", []):
            raise ValueError(f"Taxonomy target {identifier!r} competes with its own prompt")
        ids.add(identifier)
        prompts.add(prompt)
    return tags, hashlib.sha256(raw).hexdigest()


def prompts_for(tags: list[dict]) -> list[tuple[str, list[str]]]:
    # Each target is isolated, except for explicit comparison phrases that can reject its boxes.
    return [(t["id"], [t["prompt"], *t.get("compareWith", [])]) for t in tags]


def review_rubric(tags: list[dict]) -> dict:
    rules = [
        "Judge the visible region using the edited English and Traditional Chinese labels together.",
        "Choose uncertain if identity, text, or the object itself cannot be established from the crop.",
        "Use a specific label for a confirmed same-object match. Keep different objects even when their boxes overlap.",
    ]
    return {"version": 2, "rules": rules, "labels": {
        t["id"]: f"Accept only when the box shows {t['en']} ({t['zh']}) clearly enough to identify it. "
        "Choose uncertain when a required cue cannot be established. "
        "For overlapping candidates, count the same object only once under the most specific supported label."
        for t in tags
    }}
