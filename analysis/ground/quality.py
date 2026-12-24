"""Prepare blind frame review, classify fixed crops locally, and score labeled holdouts."""

import argparse
import base64
import io
import json
import math
import sys
import tempfile
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image, ImageDraw

import batch
import review
from taxonomy import load_taxonomy

HERE = Path(__file__).resolve().parent
GROUPS = (
    ("tram", "double-decker-bus", "peak-tram", "minibus", "taxi", "mtr-train"),
    ("signage", "street-sign", "neon-light", "vintage-poster", "tv-screen", "numeral-8"),
    ("star-ferry", "red-sailed-junk", "sampan", "floating-seafood-restaurant", "floating-fish-farm-raft"),
    ("building", "commercial-building", "old-building", "mall"),
    ("bridge", "pedestrian-footbridge", "escalator"),
    ("food", "seafood", "dried-seafood", "abalone", "fish-balls", "dim-sum"),
)
IDENTITY = {"asian-people", "white-people", "bruce-lee", "sun-yat-sen", "film-star-portrait"}


def load_inputs(view, stage):
    taxonomy, digest = load_taxonomy()
    targets = {tag["id"]: tag for tag in taxonomy}
    stats, tags, _ = review.load(view, stage)
    if tags["run"].get("D_Taxonomy") != digest or set(tags["run"]["D_Prompts"]) != set(targets):
        raise ValueError("Staged proposals must cover the current taxonomy")
    paths, originals = batch.originals(view)
    frames = {row["E_At"]: row["E_Hash"] for row in tags["frameTags"]}
    if not frames or len(frames) != len(tags["frameTags"]):
        raise ValueError("Missing or repeated frame evidence")
    hashes = {str(int(at[1:])): digest for at, digest in frames.items()}
    if any(originals.get(key) != digest for key, digest in hashes.items()):
        raise ValueError("Staged frame digests differ from the original source register")
    batch.check_masters(view, hashes)
    events = review.proposals_of(stats, tags)
    if any(event["S_At"] not in frames or event["S_Label"] not in targets for event in events):
        raise ValueError("A proposal uses an unknown frame or tag")
    if len({review.box_id(e) for e in events}) != len(events):
        raise ValueError("Duplicate proposal IDs in staged input")
    rules = batch.read(review.rubric_path(stage, tags))["labels"]
    if set(rules) != set(targets):
        raise ValueError("Staged rubric must have one rule per current target")
    return targets, {at: paths[str(int(at[1:]))] for at in frames}, events, review.proposal_pins(stage, tags), rules


def options_for(event, same_frame, targets):
    label = event["S_Label"]
    ids = {label}
    for group in GROUPS:
        if label in group:
            ids.update(group)
    neighbors = set()
    for other in same_frame:
        if other["S_Label"] != label and review.overlap(event["S_Box"], other["S_Box"])[0] >= .35:
            neighbors.add(other["S_Label"])
    ids.update(sorted(neighbors - ids - IDENTITY)[:max(0, 8 - len(ids))])
    return sorted(ids & set(targets))


def parse_verdict(text, choices):
    """Keep ambiguous/invalid output explicit; never turn it into a rejection."""
    source = text.strip()
    if source.startswith("```json\n") and source.endswith("```"):
        source = source[8:-3]
    try:
        row = json.loads(source)
    except ValueError:
        return None
    if not isinstance(row, dict) or set(row) != {"tag", "box", "reason"}:
        return None
    if (row["tag"] not in [*choices, "none", "uncertain"]
        or row["box"] not in ("tight", "loose", "cut-off", "uncertain")
        or not isinstance(row["reason"], str) or not row["reason"].strip()):
        return None
    return {"C_Tag": row["tag"], "C_Box": row["box"], "C_Why": row["reason"].strip()}


def ask(model, reasoning, prompt, image):
    buf = io.BytesIO()
    image.save(buf, format="JPEG", quality=94)
    image_url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    payload = {"model": model, "reasoning": reasoning, "temperature": 0, "store": False,
               "max_output_tokens": 880, "input": [{"type": "text", "content": prompt},
                                                   {"type": "image", "data_url": image_url}]}
    request = urllib.request.Request("http://127.0.0.1:1234/api/v1/chat", batch.canonical(payload),
                                     {"Content-Type": "application/json"})
    # Never follow redirects with local image data.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):
            return None
    with urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect()).open(request, timeout=180) as reply:
        result = json.load(reply)
    return ("".join(item["content"] for item in result["output"] if item["type"] == "message"),
            result.get("model_instance_id"), result.get("stats"))


def classify(out, view, targets, paths, events, pins, rules, model, reasoning, limit=None):
    spec = {"view": view, "inputs": pins, "model": model, "reasoning": reasoning,
            "code": {name: batch.hash_file(HERE / name) for name in ("quality.py", "review.py")}}
    job = out / "run.json"
    if job.exists() and batch.read(job) != spec:
        raise ValueError("Classification directory belongs to another run")
    if not job.exists() and out.exists() and any(out.iterdir()):
        raise ValueError("Classification output is not an empty or resumable directory")
    batch.save(job, spec)
    by_frame = defaultdict(list)
    for event in events:
        by_frame[event["S_At"]].append(event)
    written = 0
    for at, frame in sorted(by_frame.items()):
        with Image.open(paths[at]) as opened:
            image = opened.convert("RGB")
        for event in frame:
            identifier = review.box_id(event)
            path = out / "verdicts" / f"{batch.digest(identifier.encode())}.json"
            if path.exists():
                continue
            if limit is not None and written >= limit:
                return
            choices = options_for(event, frame, targets)
            entry = {"C_Id": identifier, "C_Choices": choices}
            if event["S_Label"] in IDENTITY:
                entry.update(C_Tag="uncertain", C_Box="uncertain",
                             C_Why="Identifying evidence requires independent review.")
            else:
                labels = "\n".join(f"{key}: {targets[key]['en']} / {targets[key]['zh']}. {rules[key]}" for key in choices)
                prompt = ('Classify the object outlined yellow. Ignore objects outside it except for identifying context. '
                          'Never guess identity or ancestry. Choose one exact ID below, none if the object is outside '
                          'the list, or uncertain if unclear. Assess the supplied box separately. Do not draw one. '
                          'Choose one box judgment: tight, loose, cut-off, or uncertain. '
                          'Return only JSON, for example {"tag":"uncertain","box":"tight","reason":"visible cue"}.\n'
                          + labels)
                text, instance, stats = ask(model, reasoning, prompt, review.crop(image, event["S_Box"], (760, 760)))
                entry.update(C_Text=text, C_Model=instance, C_Usage=stats)
                entry.update(parse_verdict(text, choices) or {"C_Tag": "unparsed", "C_Box": "uncertain"})
            batch.save(path, entry)
            written += 1
        print(f"{at}: {len(frame)} fixed proposals covered", flush=True)


def frame_pack(out, paths, events):
    if out.exists():
        raise ValueError(f"{out}: frame-pack destination already exists")
    out.parent.mkdir(parents=True, exist_ok=True)
    counts = Counter(event["S_At"] for event in events)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        pack = Path(temp) / "pack"
        pack.mkdir()
        for at, path in paths.items():
            with Image.open(path) as source:
                image = source.convert("RGB")
            image.thumbnail((1200, 1200))
            image.save(pack / f"{at}.jpg", quality=94)
        # Keep this index off reviewer copies; the JPGs contain no proposal information.
        batch.save(pack / "controller-index.json", {at: {"F_Proposals": counts[at]} for at in paths})
        pack.rename(out)


def valid_box(box):
    return (isinstance(box, dict) and set(box) == {"x", "y", "w", "h"}
            and all(type(value) in (float, int) and math.isfinite(value) for value in box.values())
            and 0 <= box["x"] < 1 and 0 <= box["y"] < 1 and box["w"] > 0 and box["h"] > 0
            and box["x"] + box["w"] <= 1.000000001 and box["y"] + box["h"] <= 1.000000001)


def measure(found, gold, mode, threshold):
    owned = {}

    def assign(p, seen):
        for i, target in enumerate(gold):
            if i in seen or review.overlap(found[p], target)[0] < threshold:
                continue
            seen.add(i)
            if i not in owned or assign(owned[i], seen):
                owned[i] = p
                return True
        return False

    hits = sum(assign(p, set()) for p in range(len(found)))
    return Counter(reference=len(gold), matched=hits, missed=len(gold) - hits,
                   false_positive=len(found) - hits if mode == "complete" else 0,
                   unresolved=len(found) - hits if mode == "partial" else 0)


def score(events, paths, targets, reference, threshold):
    proposals = defaultdict(list)
    for event in events:
        proposals[event["S_At"], event["S_Label"]].append(event["S_Box"])
    totals, frames = defaultdict(Counter), {}
    for at, labels in reference.items():
        if at not in paths:
            raise ValueError(f"{at}: reference frame missing from candidates")
        frames[at] = {}
        for label, item in labels.items():
            if label not in targets:
                raise ValueError(f"{at}: unknown label {label}")
            mode, gold = item["status"], item["boxes"]
            if mode not in ("complete", "partial", "uncertain") or not all(map(valid_box, gold)):
                raise ValueError(f"{at}/{label}: invalid reference")
            if mode == "uncertain":
                if gold:
                    raise ValueError(f"{at}/{label}: uncertain references cannot supply boxes")
                continue
            counts = measure(proposals[at, label], gold, mode, threshold)
            totals[label].update(counts)
            frames[at][label] = counts
    return {"iou": threshold, "labels": dict(totals), "frames": frames}


def label_score(events, targets, reference, evidence):
    proposed = {review.box_id(e): e["S_Label"] for e in events}
    if not reference or not set(reference) <= set(proposed):
        raise ValueError("Classification references must name at least one current box ID")
    if any(label not in [*targets, "none", "uncertain"] for label in reference.values()):
        raise ValueError("Classification references must use a current tag, none or uncertain")
    rows = {entry["C_Id"]: entry for entry in evidence}
    counts = Counter()
    items = {}
    for key, gold in reference.items():
        suggested = rows.get(key, {}).get("C_Tag", "missing")
        counts["references"] += 1
        counts["detector_exact"] += proposed[key] == gold
        counts["classifier_exact"] += suggested == gold
        counts["classifier_abstained"] += suggested == "uncertain" and gold != "uncertain"
        counts["classifier_missing_or_unparsed"] += suggested in ("missing", "unparsed")
        items[key] = {"expected": gold, "proposed": proposed[key], "suggested": suggested}
    return {"counts": counts, "boxes": items}


def revise(view, stage, pilot, out, changes):
    """Make a new view stage; replace only explicitly named frame/tag pairs."""
    _, paths, _, pins, _ = load_inputs(view, stage)
    _, pilot_paths, pilot_events, pilot_pins, _ = load_inputs(view, pilot)
    if not changes or any(at not in paths or at not in pilot_paths for at, _ in changes):
        raise ValueError("Each revision must name a frame covered by both stages")
    _, tags, _ = review.load(view, stage)
    _, pilot_tags, _ = review.load(view, pilot)
    for key in ("D_Taxonomy", "D_Detector", "D_BoxThr", "D_TextThr", "D_NmsIou", "D_MaxArea",
                "D_Distract", "D_Prompts", "D_Device", "D_Libs"):
        if tags["run"][key] != pilot_tags["run"][key]:
            raise ValueError(f"Pilot and staged detector settings differ: {key}")
    stats = batch.read(stage / "proposals" / "stats.json")
    active = {label["L_Id"] for label in stats["statLabels"]}
    if any(label not in active for _, label in changes):
        raise ValueError("Revision names a tag outside the current taxonomy")
    replacements = defaultdict(list)
    for event in pilot_events:
        replacements[event["S_At"], event["S_Label"]].append(event)
    if any(not replacements[key] for key in changes):
        raise ValueError("Revision needs at least one proposal for every selected pair; use review to reject old boxes")
    stats["stats"] = [event for event in stats["stats"] if (event["S_At"], event["S_Label"]) not in changes]
    stats["stats"].extend(event for key in sorted(changes) for event in replacements[key])
    stats["stats"].sort(key=lambda event: (int(event["S_At"][1:]), event["S_Label"]))
    if out.exists():
        raise ValueError(f"{out}: revision destination already exists")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        revised = Path(temp) / "view"
        proposals = revised / "proposals"
        batch.save(proposals / "stats.json", stats)
        for name in ("tags.json", "rubric.json"):
            (proposals / name).write_bytes((stage / "proposals" / name).read_bytes())
        batch.save(revised / "revision.json", {"view": view, "base": pins, "pilot": pilot_pins,
                                              "replaced": sorted(changes),
                                              "region": batch.read(pilot / "proposals" / "localization-pilot.json")
                                              if (pilot / "proposals" / "localization-pilot.json").is_file() else None})
        revised.rename(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("classify", "frames", "score", "label-score", "revise"))
    parser.add_argument("--view", required=True, choices=batch.VIEWS)
    parser.add_argument("--stage", required=True, type=Path, help="Staged view containing proposals/")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--model", default="deepfry-muse")
    parser.add_argument("--reasoning", choices=("low", "off"), default="low")
    parser.add_argument("--reference", type=Path)
    parser.add_argument("--evidence", type=Path, help="label-score: classify output directory")
    parser.add_argument("--pilot", type=Path, help="revise: isolated view with replacement proposals")
    parser.add_argument("--replace", action="append", nargs=2, metavar=("FRAME", "TAG"),
                        help="revise: explicitly replace this frame/tag proposal group")
    parser.add_argument("--iou", type=float, default=.5)
    parser.add_argument("--limit", type=int, help="classify: stop after this many new verdicts (resume by rerunning)")
    args = parser.parse_args()
    if args.out.resolve().is_relative_to(batch.ROOT / "content"):
        parser.error("--out must be outside content")
    if args.command == "score" and (not args.reference or not 0 < args.iou <= 1):
        parser.error("score requires --reference and 0 < --iou <= 1")
    if args.command == "label-score" and not (args.reference and args.evidence):
        parser.error("label-score requires --reference and --evidence")
    if args.command == "revise" and not (args.pilot and args.replace):
        parser.error("revise requires --pilot and at least one --replace FRAME TAG")
    if args.limit is not None and (args.command != "classify" or args.limit < 1):
        parser.error("--limit requires classify and a positive number")
    try:
        if args.command == "revise":
            revise(args.view, args.stage, args.pilot, args.out, set(map(tuple, args.replace)))
            return 0
        targets, paths, events, pins, rules = load_inputs(args.view, args.stage)
        if args.command == "frames":
            frame_pack(args.out, paths, events)
        elif args.command == "score":
            result = score(events, paths, targets, batch.read(args.reference), args.iou)
            batch.save(args.out, {"view": args.view, "inputs": pins, **result})
        elif args.command == "label-score":
            spec = batch.read(args.evidence / "run.json")
            if spec["inputs"] != pins or spec["view"] != args.view:
                raise ValueError("Classification evidence belongs to another staged proposal set")
            verdicts = (batch.read(path) for path in (args.evidence / "verdicts").glob("*.json"))
            result = label_score(events, targets, batch.read(args.reference), verdicts)
            batch.save(args.out, {"view": args.view, "inputs": pins, "classifier": spec, **result})
        else:
            classify(args.out, args.view, targets, paths, events, pins, rules, args.model, args.reasoning, args.limit)
    except (ValueError, KeyError, OSError) as exc:
        print(exc, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
