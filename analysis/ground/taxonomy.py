"""Canonical targets shared by analysis, review and the web manifest."""

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TAXONOMY = ROOT / "content/keyword-taxonomy.json"


def normalized_name(name: str) -> str:
    return " ".join(name.lower().replace(".", " ").split())


def ram_targets(tags: list[dict]) -> dict[str, dict]:
    # RAM++ emits concepts from its own vocabulary, never DINO's query wording.
    return {normalized_name(t["en"]): t for t in tags}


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
        if not prompt or prompt != normalized_name(prompt) or prompt in prompts:
            raise ValueError(f"Invalid or duplicate taxonomy prompt: {prompt!r}")
        if target["category"] not in category_ids or not target["en"].strip() or not target["zh"].strip():
            raise ValueError(f"Taxonomy target {identifier!r} needs a category and bilingual names")
        if prompt in target.get("compareWith", []):
            raise ValueError(f"Taxonomy target {identifier!r} competes with its own prompt")
        ids.add(identifier)
        prompts.add(prompt)
    names = ram_targets(tags)
    if "" in names or len(names) != len(tags):
        raise ValueError("Taxonomy English names must be distinct and nonempty after normalization")
    return tags, hashlib.sha256(raw).hexdigest()


def prompts_for(tags: list[dict]) -> list[tuple[str, list[str]]]:
    # Each target is isolated, except for explicit comparison phrases that can reject its boxes.
    return [(t["id"], [t["prompt"], *t.get("compareWith", [])]) for t in tags]


def review_cues() -> dict[str, str]:
    people_cue = "Judge only what the artwork explicitly depicts or identifies. Do not infer identity or ancestry from appearance; mark unsupported cases uncertain."
    return {
        "asian-people": people_cue,
        "white-people": people_cue,
        "signage": "Use for commercial or premises signs without a more specific sign label; use street-sign for official street or directional signs.",
        "street-sign": "Require an official street-name, destination or transit direction sign, not a shop sign.",
        "neon-light": "Require visible neon-like tubing or glow, including projecting shop signs, not an ordinary lightbox. Prefer this over generic signage when neon is evident, unless a more specific sign label applies.",
        "public-chinese-calligraphy": "Require brush-like Chinese lettering on a public wall or utility box, not printed text, a framed work, or an ordinary shop sign.",
        "corporate-logo": "Require a recognizable company mark or stylized wordmark, not just ordinary lettering, a civic emblem, or generic decoration. Box the mark, not the whole carrier sign.",
        "square": "Require an open public plaza, not a roadway, graphic square or cropped text.",
        "tram": "Look for a narrow double-decker streetcar and rail or overhead-wire context; two decks alone do not rule out a bus.",
        "double-decker-bus": "Require evidence of a two-deck road bus rather than a streetcar; two rows of windows alone do not distinguish them.",
        "peak-tram": "Require an identifiable Peak Tram funicular or its steep-track context, not just a red rail vehicle or a road tram.",
        "red-sailed-junk": "Require a visible hull and attached red sail; a fan, isolated sail shape or ferry is insufficient.",
        "food": "Use for visibly identifiable food without a supported, more specific dish label.",
        "fisherman": "Require visible fishing activity or fishing gear the person is using; a person in a boat is not enough.",
        "tv-screen": "Box the visible television display, not a framed picture, window, or person depicted on the screen.",
        "person": "Use for an individual depicted in the scene when no specific role is supported. Exclude statues and figures printed on posters or shown on screens.",
        "eating-at-a-stall": "Require visible eating or drinking at a food stall, with food and a credible interaction. Sitting at a table, playing mahjong, or working behind a counter does not qualify.",
        "movie-poster": "Box the printed advertisement for a film. Require film title, credits, or comparable promotional layout; a face, TV screen, or standalone portrait is not enough.",
        "statue": "Use for a three-dimensional sculpted figure of any material, not a living figure, flat print, or screen.",
        "shopper": "Require visible shopping behavior such as browsing merchandise or making a purchase. A bag or presence near a stall is insufficient.",
        "porter": "Require a person carrying a load on a shoulder pole, not someone pushing a cart.",
        "vendor": "Require visible selling or serving cues. Mere proximity to a stall is insufficient.",
        "building": "Use for an otherwise unspecified building, including high-rises; prefer a supported more specific building tag for the same object.",
        "dense-residential-facade": "Require repeated residential windows or balconies across several floors. Exclude generic glass office grids and single window frames. Box the façade as a unit.",
        "window-frame": "Box the surround of one window, including apartment windows; not the entire residential façade or a reflection.",
        "metal-security-gate": "Require a metal grille, mesh, or folding gate closing an entrance; not scaffolding, a window frame, or a ceremonial gateway.",
        "street-market": "Box the outdoor market as a whole; includes open-air wet markets with multiple produce or fresh-food stalls.",
        "hawker-stall": "Box one identifiable outdoor stall, including individual wet-market stalls; not the whole market or just its goods.",
        "siu-mei": "Includes hanging roast poultry or meats when visibly cooked; exclude raw market meat and cured sausages.",
        "chinese-cured-meats": "Includes hanging cured sausages or preserved meats; do not infer curing from hanging alone.",
        "hanging-raw-meat": "Require meat or poultry visibly raw and hanging. If visibly roasted or cured, use the corresponding food label rather than a second label for the same meat.",
        "lantern": "Require a lantern body, not a bare bulb with a red molded market lampshade.",
        "red-plastic-lampshade": "Require a red molded shade over a market light; exclude paper lanterns and red hanging decorations.",
        "music-release-cover": "Require identifiable music-release packaging or album artwork tied to a release. Include Cantopop vinyl sleeves and cassette inserts; don't infer genre from Chinese lettering alone.",
        "vintage-poster": "Require a display poster; prefer movie-poster for film advertisements and music-release-cover for release packaging.",
        "red-white-blue-woven-bag": "Require a bag shape and red, white and blue woven plastic or nylon stripes, not striped clothing or loose fabric.",
        "plastic-toys": "Includes vintage molded plastic toys. Do not infer age or material from color alone; prefer a verified named toy label for the same object.",
        "vintage-camera": "Require visible film-era camera features such as a lens and mechanical controls; not a modern security camera or phone.",
        "vintage-watch": "Require an analog wearable watch with visible period cues; exclude clocks and modern digital watches. If age is unclear, abstain.",
        "phone-booth": "Require public telephone enclosure or kiosk evidence and a payphone or explicit phone signage. An isolated handset does not qualify.",
    }


def review_rubric(tags: list[dict]) -> dict:
    cues = review_cues()
    rules = [
        "Judge the visible region using the edited English and Traditional Chinese labels together.",
        "Choose uncertain if identity, text, or the object itself cannot be established from the crop.",
        "Use a specific label for a confirmed same-object match. Keep different objects even when their boxes overlap.",
    ]
    return {"version": 2, "rules": rules, "labels": {
        t["id"]: f"Accept only when the box shows {t['en']} ({t['zh']}) clearly enough to identify it. "
        "Choose uncertain when a required cue cannot be established. "
        "For overlapping candidates, count the same object only once under the most specific supported label."
        + (f" {cues[t['id']]}" if t["id"] in cues else "")
        for t in tags
    }}
