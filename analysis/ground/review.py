"""Pass 2 of a detection run: every proposed box is judged by eye, and only reviewed boxes reach the site.

run.py writes the detector's proposals to content/<view>/proposals/. Reviewers judge each one on numbered crops,
blind to its score, against rubric.json; their verdicts and the final ones live in content/<view>/review.json, tied
to the proposals and the rubric by sha256. Then:

    analysis/ground/.venv/bin/python analysis/ground/review.py sheets --out DIR   # review sheets and their index
    analysis/ground/.venv/bin/python analysis/ground/review.py record --sheets DIR --passes DIR \
        --adjudication FILE --reviewer TEXT --at ISO                             # review.json
    analysis/ground/.venv/bin/python analysis/ground/review.py apply              # stats.json and tags.json
    analysis/ground/.venv/bin/python analysis/ground/review.py check              # fails if they are stale

The README's "Reviewing the boxes" says how the passes run.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import textwrap
from collections import OrderedDict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from rows import lines
from taxonomy import load_taxonomy, masters_for

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
RUBRIC = HERE / "rubric.json"
VERDICTS = ("accept", "reject", "uncertain")
# A relabel and a box on the same frame for its target label, or relabelled to it, are a pair to look at when they
# overlap this much. Overlap alone never merges them.
NOMINATE_IOU, NOMINATE_IOS = 0.3, 0.7

# Sheet layout: 6 tiles a row on a 1640 px sheet, each crop fitted into TILE, its number underneath.
SHEET_W, COLS, TILE, CAPTION, PAD = 1640, 6, (262, 236), 34, 8
BOX_COLOR, BG, INK, DIM = (255, 212, 0), (18, 18, 18), (240, 240, 240), (170, 170, 170)
LATIN = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
LATIN_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
CJK = "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def box_id(e: dict) -> str:
    """A proposal's id: its frame, label and a digest of what the detector wrote, stable across reorderings."""
    raw = json.dumps([e["S_Label"], e["S_At"], e["S_Box"], e["S_Conf"]], separators=(",", ":"))
    return f"{e['S_At']}/{e['S_Label']}/{hashlib.sha256(raw.encode()).hexdigest()[:8]}"


def load(view: str, stage: Path | None = None) -> tuple[dict, dict, Path]:
    masters_for(ROOT, view)
    view_dir = stage if stage is not None else ROOT / "content" / view
    proposals = view_dir / "proposals"
    stats = json.loads((proposals / "stats.json").read_bytes())
    tags = json.loads((proposals / "tags.json").read_bytes())
    return stats, tags, view_dir


def rubric_path(view_dir: Path, tags: dict) -> Path:
    return view_dir / "proposals" / "rubric.json" if tags["run"].get("D_Taxonomy") else RUBRIC


def proposals_of(stats: dict, tags: dict) -> list[dict]:
    """Every proposed box, Leo's labels first in stats.json's order, then the tags, each in frame order."""
    order = [label["L_Id"] for label in stats["statLabels"]] + sorted({e["S_Label"] for e in tags["stats"]})
    rank = {label_id: i for i, label_id in enumerate(order)}
    events = [e for e in stats["stats"] if e.get("S_Src") == "gdino"] + tags["stats"]
    return sorted(events, key=lambda e: (rank[e["S_Label"]], e["S_At"]))


def font(path: str, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def is_cjk(ch: str) -> bool:
    return "\u2e80" <= ch <= "\u9fff" or "\uf900" <= ch <= "\ufaff" or "\u3000" <= ch <= "\u303f"


def write(d: ImageDraw.ImageDraw, xy: tuple[float, float], text: str, size: int, fill, bold: bool = False) -> None:
    """Draws Latin runs in DejaVu and CJK runs in Droid Sans Fallback, which lacks Latin glyphs."""
    x, y = xy
    latin, cjk = font(LATIN_BOLD if bold else LATIN, size), font(CJK, size)
    run, kind = "", None
    for ch in text + "\0":
        k = is_cjk(ch) if ch != "\0" else None
        if run and k != kind:
            f = cjk if kind else latin
            d.text((x, y), run, font=f, fill=fill)
            x += d.textlength(run, font=f)
            run = ""
        run, kind = run + ch, k
    return None


def crop(image: Image.Image, b: dict, size: tuple[int, int] = TILE) -> Image.Image:
    """The box with context around it, drawn in yellow over a dark edge, fitted into a tile."""
    w, h = image.size
    x0, y0, x1, y1 = b["x"] * w, b["y"] * h, (b["x"] + b["w"]) * w, (b["y"] + b["h"]) * h
    margin = max(0.5 * max(x1 - x0, y1 - y0), 0.04 * w)
    left, top = max(0, int(x0 - margin)), max(0, int(y0 - margin))
    right, bottom = min(w, int(x1 + margin)), min(h, int(y1 + margin))
    c = image.crop((left, top, right, bottom))
    scale = min(size[0] / c.width, size[1] / c.height, 6.0)
    c = c.resize((max(1, round(c.width * scale)), max(1, round(c.height * scale))), Image.LANCZOS)
    d = ImageDraw.Draw(c)
    rect = [(x0 - left) * scale, (y0 - top) * scale, (x1 - left) * scale, (y1 - top) * scale]
    d.rectangle([rect[0] - 2, rect[1] - 2, rect[2] + 2, rect[3] + 2], outline=(0, 0, 0), width=1)
    d.rectangle(rect, outline=BOX_COLOR, width=3)
    return c


def header(label: dict, rule: str, part: str) -> Image.Image:
    name = label["L_Name"] + (f" {label['L_NameHant']}" if label.get("L_NameHant") else "")
    lines = textwrap.wrap(rule, 150)
    img = Image.new("RGB", (SHEET_W, 64 + 24 * len(lines)), BG)
    d = ImageDraw.Draw(img)
    write(d, (PAD, PAD), f"{name}   id: {label['L_Id']}   {part}", 28, INK, bold=True)
    for i, line in enumerate(lines):
        write(d, (PAD, 52 + 24 * i), line, 18, DIM)
    return img


def proposal_pins(view_dir: Path, tags: dict) -> dict[str, str]:
    return {"W_Rubric": sha256(rubric_path(view_dir, tags)),
            "W_Stats": sha256(view_dir / "proposals" / "stats.json"),
            "W_Tags": sha256(view_dir / "proposals" / "tags.json")}


def sheets(view: str, out: Path, per: int, stage: Path | None = None) -> None:
    stats, tags, view_dir = load(view, stage)
    rubric = json.loads(rubric_path(view_dir, tags).read_bytes())
    source_hashes = {row["E_At"]: row["E_Hash"] for row in tags["frameTags"]}
    verified = set()
    ext = json.loads((ROOT / "content" / view / "view.json").read_bytes()).get("V_MasterExt", "jpeg")
    labels = {label["L_Id"]: label for label in stats["statLabels"] + tags["statLabels"]}
    events = proposals_of(stats, tags)
    missing = sorted({e["S_Label"] for e in events} - set(rubric["labels"]))
    if missing:
        raise SystemExit(f"rubric.json has no rule for: {', '.join(missing)}")
    out.mkdir(parents=True, exist_ok=True)
    stills: OrderedDict[str, Image.Image] = OrderedDict()
    tiles, index = {}, {}
    width = len(str(len(events)))
    numbered = [(f"{n:0{width}d}", e) for n, e in enumerate(events, start=1)]
    by_label: dict[str, list[tuple[str, dict]]] = {}
    for tile, e in numbered:
        by_label.setdefault(e["S_Label"], []).append((tile, e))
        tiles[tile] = box_id(e)
    for label_id, group in by_label.items():
        parts = math.ceil(len(group) / per)
        for p in range(parts):
            chunk = group[p * per : (p + 1) * per]
            rows = math.ceil(len(chunk) / COLS)
            cell_w = SHEET_W // COLS
            grid = Image.new("RGB", (SHEET_W, rows * (TILE[1] + CAPTION + PAD)), BG)
            d = ImageDraw.Draw(grid)
            for i, (tile, e) in enumerate(chunk):
                at = e["S_At"]
                if at not in stills:
                    path = masters_for(ROOT, view) / f"{at[1:]}.{ext}"
                    if stage is not None and at not in verified:
                        if sha256(path) != source_hashes.get(at):
                            raise SystemExit(f"{path}: master differs from staged evidence")
                        verified.add(at)
                    with Image.open(path) as source:
                        stills[at] = source.convert("RGB")
                stills.move_to_end(at)
                if len(stills) > 4:
                    _, expired = stills.popitem(last=False)
                    expired.close()
                c = crop(stills[at], e["S_Box"])
                x, y = (i % COLS) * cell_w + PAD, (i // COLS) * (TILE[1] + CAPTION + PAD)
                grid.paste(c, (x, y))
                write(d, (x, y + TILE[1] + 4), f"{tile}  {at}", 22, INK, bold=True)
            head = header(labels[label_id], rubric["labels"][label_id], f"sheet {p + 1} of {parts}")
            sheet = Image.new("RGB", (SHEET_W, head.height + grid.height), BG)
            sheet.paste(head, (0, 0))
            sheet.paste(grid, (0, head.height))
            name = f"{len(index) + 1:03d}-{label_id.replace(':', '-')}-{p + 1}.jpg"
            sheet.save(out / name, quality=88)
            index[name] = {"label": label_id, "tiles": [tile for tile, _ in chunk]}
    (out / "index.json").write_text(json.dumps({"tiles": tiles, "sheets": index,
                                               "pins": proposal_pins(view_dir, tags)}, indent=1) + "\n",
                                    encoding="utf-8", newline="\n")
    print(f"{len(events)} proposals on {len(index)} sheets in {out}")


def overlap(a: dict, b: dict) -> tuple[float, float]:
    """Intersection over union, and over the smaller box."""
    ix = max(0.0, min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]))
    iy = max(0.0, min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]))
    inter, sa, sb = ix * iy, a["w"] * a["h"], b["w"] * b["h"]
    return inter / (sa + sb - inter), inter / min(sa, sb)


def verdict_of(raw: str, label_id: str, counts: set[str]) -> tuple[str, str | None]:
    """A pass's verdict as (verdict, relabel target); a relabel names another count label."""
    if raw in VERDICTS:
        return raw, None
    kind, _, to = raw.partition(":")
    if kind != "relabel" or to not in counts or to == label_id:
        raise SystemExit(f"{raw!r} on a {label_id} box is not accept, reject, uncertain or relabel:<another count label>")
    return kind, to


def nominees(events: list[dict], tiles: list[str], final: dict[str, tuple[str, str | None]]) -> dict[str, list[str]]:
    """Per relabelled tile, the tiles that might be the same object: boxes on the same frame proposed for the target
    label or relabelled to it, overlapping by NOMINATE_IOU or covering NOMINATE_IOS of the smaller box. Overlap only
    nominates; the adjudicator looks at every pair before a relabel merges."""
    out: dict[str, list[str]] = {}
    for t, e in zip(tiles, events):
        kind, to = final[t]
        if kind != "relabel":
            continue
        near = []
        for u, f in zip(tiles, events):
            if u == t or f["S_At"] != e["S_At"]:
                continue
            if f["S_Label"] == to or final[u] == ("relabel", to):
                iou, ios = overlap(e["S_Box"], f["S_Box"])
                if iou >= NOMINATE_IOU or ios >= NOMINATE_IOS:
                    near.append(u)
        out[t] = near
    return out


def merges(near: dict[str, list[str]], pairs: dict[str, dict], final: dict[str, tuple[str, str | None]],
           labels: dict[str, str]) -> tuple[dict[str, str], list[str]]:
    """Which relabels merge into which box, and which become uncertain, from the adjudicator's look at each pair.

    A relabel with nominees records `same`: the nominee showing the same object, null when none does, or "unclear".
    Confirmed links join relabels into one object per group. A group keeps its accepted box for the target label, or
    failing one its first relabel; the rest merge into that box."""
    unclear = [t for t, n in near.items() if n and pairs[t]["same"] == "unclear"]
    for t in unclear:
        final[t] = ("uncertain", None)
    parent: dict[str, str] = {}

    def root(t: str) -> str:
        while parent.get(t, t) != t:
            t = parent[t]
        return t

    for t, n in near.items():
        same = pairs[t]["same"] if n else None
        if same in (None, "unclear"):
            continue
        if same not in n:
            raise SystemExit(f"tile {t}: the same object, {same}, is not one of its nominees {n}")
        to = final[t][1]
        if labels[same] == to:
            if final[same] != ("accept", None):
                raise SystemExit(f"tile {t} is the same object as {same}, which is not accepted; adjudicate both")
        elif final[same] != ("relabel", to) or pairs.get(same, {}).get("same") in (None, "unclear"):
            raise SystemExit(f"tiles {t} and {same} are relabels of one object; record it on both")
        a, b = root(t), root(same)
        if a != b:
            parent[max(a, b)] = min(a, b)
    groups: dict[str, list[str]] = {}
    for t in parent.keys() | set(parent.values()):
        groups.setdefault(root(t), []).append(t)
    merged: dict[str, str] = {}
    for members in groups.values():
        kept = [t for t in members if final[t] == ("accept", None)]
        if len(kept) > 1:
            raise SystemExit(f"tiles {' '.join(sorted(kept))} are accepted boxes of one object; adjudicate them")
        keep = kept[0] if kept else min(members)
        merged.update({t: keep for t in members if t != keep})
    return merged, unclear


def record(view: str, index_path: Path, passes_dir: Path, adjudication: Path, reviewer: str, at: str,
           stage: Path | None = None) -> None:
    """review.json from the two passes' files, the adjudication of every disagreement and every nominated pair."""
    stats, tags, view_dir = load(view, stage)
    events = proposals_of(stats, tags)
    ids = [box_id(e) for e in events]
    index = json.loads(index_path.read_bytes())
    pins = proposal_pins(view_dir, tags)
    if "pins" in index and index["pins"] != pins:
        raise SystemExit(f"{index_path} no longer matches the proposals or rubric")
    tile_of = {b: t for t, b in index["tiles"].items()}
    if set(tile_of) != set(ids):
        raise SystemExit(f"{index_path} indexes other proposals; make the sheets again")
    tiles = [tile_of[b] for b in ids]
    counts = {label["L_Id"] for label in stats["statLabels"] if label["L_Kind"] == "count"}
    passes: dict[str, dict[str, str]] = {"A": {}, "B": {}}
    notes: dict[str, dict[str, str]] = {"A": {}, "B": {}}
    for f in sorted(passes_dir.glob("*.json")):
        d = json.loads(f.read_bytes())
        twice = set(d["verdicts"]) & set(passes[d["pass"]])
        if twice:
            raise SystemExit(f"{f.name}: pass {d['pass']} judged {sorted(twice)} twice")
        passes[d["pass"]].update(d["verdicts"])
        notes[d["pass"]].update(d.get("notes", {}))
    adj = json.loads(adjudication.read_bytes())
    final: dict[str, tuple[str, str | None]] = {}
    why: dict[str, str] = {}
    open_tiles = []
    for t, e in zip(tiles, events):
        a, b = passes["A"].get(t), passes["B"].get(t)
        if a is None or b is None:
            raise SystemExit(f"tile {t}: pass {'A' if a is None else 'B'} has no verdict")
        verdict_of(a, e["S_Label"], counts)
        verdict_of(b, e["S_Label"], counts)
        if t in adj["tiles"]:
            final[t], why[t] = verdict_of(adj["tiles"][t]["verdict"], e["S_Label"], counts), adj["tiles"][t]["why"]
        elif a == b:
            final[t] = verdict_of(a, e["S_Label"], counts)
        else:
            open_tiles.append(t)
    if open_tiles:
        raise SystemExit(f"{len(open_tiles)} disagreements need adjudication: {' '.join(open_tiles)}")

    near = nominees(events, tiles, final)
    pairs = adj.get("pairs", {})
    unchecked = [t for t, n in near.items() if n and sorted(pairs.get(t, {}).get("checked", [])) != sorted(n)]
    if unchecked:
        raise SystemExit("nominated pairs need a look: " + " ".join(f"{t}~{','.join(near[t])}" for t in unchecked))
    merged, unclear = merges(near, pairs, final, {t: e["S_Label"] for t, e in zip(tiles, events)})
    for t in [*merged, *unclear]:
        why[t] = pairs[t]["why"]

    rows = []
    for t, b in zip(tiles, ids):
        kind, to = final[t]
        row: dict = {"A_Box": b, "A_A": passes["A"][t], "A_B": passes["B"][t]}
        for p in ("A", "B"):
            if notes[p].get(t):
                row[f"A_Why{p}"] = notes[p][t]
        row["A_Verdict"] = "merge" if t in merged else kind
        if to:
            row["A_To"] = to
        if t in merged:
            row["A_Pair"] = dict(zip(tiles, ids))[merged[t]]
        if t in why:
            row["A_Why"] = why[t]
        rows.append(row)
    review = {
        **pins,
        "W_Reviewer": reviewer,
        "W_Audited": len(adj.get("audited", [])),
        "W_At": at,
    }
    (view_dir / "review.json").write_text(lines({"review": review, "boxes": rows}, ("boxes",)),
                                         encoding="utf-8", newline="\n")
    tally: dict[str, int] = {}
    for r in rows:
        tally[r["A_Verdict"]] = tally.get(r["A_Verdict"], 0) + 1
    agreed = sum(r["A_A"] == r["A_B"] for r in rows)
    print(f"{len(rows)} boxes, passes agreed on {agreed}: {tally}")


def reviewed(view: str) -> tuple[str, str]:
    """The site's stats.json and tags.json: accepted boxes as proposed, relabels as review boxes, hand boxes kept."""
    stats, tags, view_dir = load(view)
    site_path = view_dir / "stats.json"
    site = json.loads(site_path.read_bytes()) if site_path.exists() else {"statLabels": [], "stats": []}
    rows = {r["A_Box"]: r for r in json.loads((view_dir / "review.json").read_bytes())["boxes"]}

    def relabelled(e: dict, r: dict) -> dict:
        return {"S_Label": r["A_To"], "S_At": e["S_At"], "S_Box": e["S_Box"], "S_Src": "review", "S_From": e["S_Label"], "S_FromConf": e["S_Conf"]}

    boxes, tag_boxes = [], []
    for source, keep in ((stats["stats"], boxes), (tags["stats"], tag_boxes)):
        for e in source:
            r = rows[box_id(e)]
            if r["A_Verdict"] == "accept":
                keep.append(e)
            elif r["A_Verdict"] == "relabel":
                boxes.append(relabelled(e, r))
    boxes.sort(key=lambda e: int(e["S_At"][1:]))
    hand = [e for e in site["stats"] if e["S_Src"] == "hand"]
    labels = stats["statLabels"] if tags["run"].get("D_Taxonomy") else site["statLabels"]
    orphaned = {e["S_Label"] for e in hand} - {l["L_Id"] for l in labels}
    if orphaned:
        raise ValueError(f"Assign existing hand boxes to active taxonomy labels before applying: {', '.join(sorted(orphaned))}")
    return (
        lines({"statLabels": labels, "stats": hand + boxes}, ("stats",)),
        lines({**tags, "stats": tag_boxes}, ("statLabels", "stats", "frameTags")),
    )


def problems(view: str) -> list[str]:
    stats, tags, view_dir = load(view)
    path = view_dir / "review.json"
    if not path.exists():
        return [f"{path.relative_to(ROOT)} is missing; review the proposals"]
    review = json.loads(path.read_bytes())
    out = []
    taxonomy_hash = tags["run"].get("D_Taxonomy")
    if taxonomy_hash and taxonomy_hash != load_taxonomy()[1]:
        out.append("The keyword taxonomy changed after these proposals. Run analysis again and review the new proposals.")
    pins = {"W_Rubric": rubric_path(view_dir, tags), "W_Stats": view_dir / "proposals" / "stats.json", "W_Tags": view_dir / "proposals" / "tags.json"}
    for key, file in pins.items():
        if review["review"][key] != sha256(file):
            out.append(f"review.json {key}: {file.relative_to(ROOT)} changed since the review; review it again")
    ids = [box_id(e) for e in proposals_of(stats, tags)]
    judged = [r["A_Box"] for r in review["boxes"]]
    if judged != ids:
        out.append(f"review.json boxes: {len(set(ids) - set(judged))} proposals unjudged, {len(set(judged) - set(ids))} judged that aren't proposals")
    if out:
        return out
    for name, text in zip(("stats.json", "tags.json"), reviewed(view)):
        if not (view_dir / name).exists() or (view_dir / name).read_text(encoding="utf-8") != text:
            out.append(f"{name} is not the reviewed proposals; run review.py apply")
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("command", choices=["sheets", "record", "apply", "check"])
    parser.add_argument("--view", default="hk.nano-banana-pro")
    parser.add_argument("--out", type=Path, help="sheets: the folder for the sheets and index.json")
    parser.add_argument("--stage", type=Path, help="sheets/record: isolated view folder containing proposals/")
    parser.add_argument("--per", type=int, default=24, help="sheets: crops per sheet")
    parser.add_argument("--sheets", type=Path, help="record: the sheets' folder, for its index.json")
    parser.add_argument("--passes", type=Path, help="record: the folder of both passes' verdict files")
    parser.add_argument("--adjudication", type=Path, help="record: the adjudicator's verdicts and pair checks")
    parser.add_argument("--reviewer", help="record: who reviewed, and how")
    parser.add_argument("--at", help="record: when the review finished, ISO 8601 with its offset")
    args = parser.parse_args()
    if args.stage and (args.command not in ("sheets", "record")
                       or args.stage.resolve().is_relative_to(ROOT / "content")):
        parser.error("--stage is for sheets/record outside content")
    if args.command == "sheets":
        if args.out is None or args.per < 1:
            parser.error("sheets needs --out and a positive --per")
        sheets(args.view, args.out, args.per, args.stage)
    elif args.command == "record":
        if None in (args.sheets, args.passes, args.adjudication, args.reviewer, args.at):
            raise SystemExit("record needs --sheets, --passes, --adjudication, --reviewer and --at")
        record(args.view, args.sheets / "index.json", args.passes, args.adjudication, args.reviewer, args.at, args.stage)
    elif args.command == "apply":
        bad = [p for p in problems(args.view) if "run review.py apply" not in p]
        if bad:
            raise SystemExit("\n".join(bad))
        view_dir = ROOT / "content" / args.view
        view_path = view_dir / "view.json"
        view = json.loads(view_path.read_bytes())
        proposed = json.loads((view_dir / "proposals" / "tags.json").read_bytes())
        if view.get("V_AnalysisPending") or proposed["run"].get("D_Taxonomy"):
            expected_frames = [f"R{r:02d}" for r in range(1, view["V_Rounds"] + 1)]
            if ([row["E_At"] for row in proposed["frameTags"]] != expected_frames
                or proposed["run"].get("D_Taxonomy") != load_taxonomy()[1]):
                raise SystemExit("Rerun the current taxonomy on every master before applying a review.")
        for name, text in zip(("stats.json", "tags.json"), reviewed(args.view)):
            (view_dir / name).write_text(text, encoding="utf-8", newline="\n")
        if view.get("V_AnalysisPending"):
            view["V_ReviewedRounds"] = view["V_Rounds"]
            measures = json.loads((view_dir / "measures.json").read_bytes())["measures"]
            expected = {m["G_Id"] for m in json.loads((ROOT / "content" / "metrics.json").read_bytes())["metrics"]}
            if {m["G_Id"] for m in measures} >= expected and all(len(m["G_Values"]) == view["V_Rounds"] for m in measures):
                view.pop("V_AnalysisPending", None)
                view.pop("V_ReviewedRounds", None)
            view_path.write_text(json.dumps(view, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"wrote {view_dir.relative_to(ROOT)}/stats.json and tags.json from the reviewed proposals")
    else:
        bad = problems(args.view)
        if bad:
            raise SystemExit("\n".join(bad))
        print("stats.json and tags.json are the reviewed proposals")


if __name__ == "__main__":
    main()
