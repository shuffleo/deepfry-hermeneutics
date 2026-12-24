"""Compare full-taxonomy Muse sheets on a frozen, externally reviewed crop set."""
import argparse
import base64
import io
import json
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from quality import GROUPS

CASES = (
    "C01", "C09", "C17", "C21", "C02", "C10", "C18", "C22", "C03",
    "C11", "C19", "C23", "C04", "C13", "C24", "C06", "C14", "C26",
)
IDENTITY = {"asian-people", "white-people", "bruce-lee", "sun-yat-sen", "film-star-portrait"}
TILE = 400
HEADER = 28


def tile(item):
    with Image.open(item["image"]) as source:
        image = source.convert("RGB")
    x0, y0, x1, y1 = [v * d for v, d in zip(item["box"], (*image.size, *image.size))]
    px, py = max(40, (x1 - x0) * .4), max(40, (y1 - y0) * .4)
    left, top = max(0, int(x0 - px)), max(0, int(y0 - py))
    crop = image.crop((left, top, min(image.width, int(x1 + px + 1)), min(image.height, int(y1 + py + 1))))
    w, h = crop.size
    crop.thumbnail((TILE, TILE))
    sx, sy = crop.width / w, crop.height / h
    ImageDraw.Draw(crop).rectangle(((x0-left)*sx, (y0-top)*sy, (x1-left)*sx, (y1-top)*sy),
                                   outline="yellow", width=3)
    return crop


def sheet(images, ids, cols):
    panel = Image.new("RGB", (cols * TILE, cols * (TILE + HEADER)), "#222")
    draw = ImageDraw.Draw(panel)
    font = ImageFont.load_default(size=21)
    for i, key in enumerate(ids):
        x, y = (i % cols) * TILE, (i // cols) * (TILE + HEADER)
        draw.text((x + 9, y + 3), key, font=font, fill="white")
        crop = images[key]
        panel.paste(crop, (x + (TILE - crop.width)//2, y + HEADER + (TILE - crop.height)//2))
    return panel


def ask(model, prompt, panel):
    buf = io.BytesIO()
    panel.save(buf, format="JPEG", quality=94)
    url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    payload = {"model": model, "reasoning": "low", "temperature": 0, "store": False,
               "max_output_tokens": 1300,
               "input": [{"type": "text", "content": prompt}, {"type": "image", "data_url": url}]}
    request = urllib.request.Request("http://127.0.0.1:1234/api/v1/chat", json.dumps(payload).encode(),
                                     {"Content-Type": "application/json"})
    started = time.monotonic()
    with urllib.request.urlopen(request, timeout=150) as response:
        result = json.load(response)
    text = "\n".join(msg["content"] for msg in result["output"] if msg["type"] == "message")
    return text, time.monotonic() - started, result.get("stats")


def parse(text, choices):
    text = text.strip().removeprefix("```json").removesuffix("```").strip()
    try:
        rows = json.loads(text)
    except ValueError:
        return {}
    if not isinstance(rows, list):
        return {}
    verdicts, seen = {}, set()
    for row in rows:
        if not isinstance(row, dict):
            continue
        key, tag, box = row.get("id"), row.get("tag"), row.get("box")
        if not isinstance(key, str) or key not in choices:
            continue
        if key in seen:
            verdicts.pop(key, None)
            continue
        seen.add(key)
        if isinstance(tag, str) and tag in choices[key] and box in ("tight", "loose", "cut-off", "uncertain"):
            verdicts[key] = {"tag": tag, "box": box}
    return verdicts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--references", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--model", default="deepfry-muse-sheet")
    parser.add_argument("--shortlist", action="store_true", help="Run nine-up with frozen per-crop choices")
    args = parser.parse_args()
    references = json.loads(args.references.read_text(encoding="utf-8"))
    items = references["cases"]
    taxonomy = json.loads(Path("content/keyword-taxonomy.json").read_text(encoding="utf-8"))["tags"]
    gold = {key: items[key]["gold"] for key in CASES}
    images = {key: tile(items[key]) for key in CASES}
    allowed = ({row["id"] for row in taxonomy} - IDENTITY) | {"none", "uncertain"}
    assert set(gold.values()) <= allowed
    labels = {row["id"]: f"{row['id']}: {row['en']} / {row['zh']}" for row in taxonomy}
    fixed_choices = {key: set(job["choices"]) & allowed for job in references["jobs"] for key in job["keys"]}
    args.out.mkdir(parents=True, exist_ok=True)
    seeded = {key: sorted({seed} | {tag for group in GROUPS if seed in group for tag in group})
              for key in CASES if (seed := items[key]["dino"]) in labels}
    report = {"taxonomySize": len(taxonomy), "gold": gold, "requests": [],
              "candidateLists": "frozen-shortlist" if args.shortlist else "full-taxonomy",
              "seededWithoutNeighbors": seeded}
    # Interleave layouts so any time-dependent GPU contention is less confounded with layout.
    jobs = [(4, CASES[:4]), (9, CASES[:9]), (4, CASES[4:8]), (4, CASES[8:12]),
            (9, CASES[9:]), (4, CASES[12:16]), (4, CASES[16:])]
    if args.shortlist:
        jobs = [(size, ids) for size, ids in jobs if size == 9]
    for index, (size, ids) in enumerate(jobs, 1):
        panel = sheet(images, ids, 2 if size == 4 else 3)
        panel.save(args.out / f"sheet-{index:02d}-{size}up.jpg", quality=94)
        prompt = (
            "Classify each outlined object independently. Ignore blank positions and do not infer identity or ancestry. "
            "Specialized labels beat broad labels when visible evidence supports them. Use none if outside the taxonomy "
            "and uncertain if not identifiable. Judge the outlined box separately. "
            f"Return only a JSON array with one row per ID ({', '.join(ids)}), "
            'e.g. [{"id":"C01","tag":"uncertain","box":"loose"}]. '
            "The box values are tight, loose, cut-off, uncertain. "
        )
        if args.shortlist:
            choices = {key: fixed_choices[key] | {"none", "uncertain", "outside-shortlist"} for key in ids}
            catalog = set().union(*(fixed_choices[key] for key in ids))
            prompt += (
                "Only use the listed candidates for that specific ID. Use outside-shortlist when a clearly visible "
                "object appears to need a different label; use none only when it has no meaningful label here. "
                "Do not replace an ambiguous object with a confident guess.\n"
                + "\n".join(f"{key}: {', '.join(sorted(fixed_choices[key]))}" for key in ids)
                + "\nBilingual labels:\n" + "\n".join(labels[key] for key in sorted(catalog))
            )
        else:
            choices = dict.fromkeys(ids, allowed)
            prompt += (
                "Use an exact tag ID from the full bilingual taxonomy below, except for identity/ancestry/person-identity "
                "labels which are reserved for human review.\n" + "\n".join(labels.values())
            )
        print(f"Starting {size}-up {', '.join(ids)}", flush=True)
        started = time.monotonic()
        try:
            text, seconds, stats = ask(args.model, prompt, panel)
        except (OSError, ValueError, KeyError) as error:
            text, seconds, stats = str(error), time.monotonic() - started, None
        verdicts = parse(text, choices)
        exact = sum(verdicts.get(key, {}).get("tag") == gold[key] for key in ids)
        row = dict(size=size, ids=ids, seconds=round(seconds, 2), stats=stats, text=text,
                   verdicts=verdicts, parsed=len(verdicts), exact=exact,
                   choices={key: sorted(fixed_choices[key]) for key in ids} if args.shortlist else None)
        report["requests"].append(row)
        (args.out / "metrics.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"{size}-up: {exact}/{len(ids)} exact, {len(verdicts)} parsed, {seconds:.1f} seconds", flush=True)
        if stats is None and not verdicts:
            raise SystemExit(text)


if __name__ == "__main__":
    main()
