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

from PIL import Image, ImageDraw, ImageFont

import batch
import review
from taxonomy import load_taxonomy, prompts_for, review_cues, review_rubric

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
HUMAN_GROUPS = (
    ("person", "older-person", "crowd", "eating-at-a-stall", "vendor", "shopper"),
    ("person", "schoolgirl-in-uniform", "police-officer", "delivery-worker", "porter", "fisherman",
     "cantonese-opera-actor"),
    ("person", "movie-poster", "vintage-poster", "tv-screen", "statue", "buddha-statue"),
)
HUMAN_LABELS = set().union(*map(set, HUMAN_GROUPS), IDENTITY)
CONTRASTS = (
    ("square", "street-sign", "signage"),
    ("tv-screen", "vintage-poster", "film-star-portrait"),
    ("airplane", "tram", "peak-tram"),
    ("fisherman", "sampan", "floating-fish-farm-raft"),
    ("public-chinese-calligraphy", "corporate-logo", "signage", "street-sign", "neon-light"),
    ("dense-residential-facade", "building", "old-building", "commercial-building", "window-frame"),
    ("metal-security-gate", "window-frame"),
    ("music-release-cover", "movie-poster", "vintage-poster"),
    ("phone-booth", "rotary-dial-telephone"),
    ("street-market", "hawker-stall", "dai-pai-dong"),
    ("hanging-raw-meat", "siu-mei", "chinese-cured-meats"),
    ("red-plastic-lampshade", "lantern"),
)
ABSTENTIONS = {"none", "uncertain", "outside-shortlist"}


def load_inputs(view, stage):
    taxonomy, digest = load_taxonomy()
    targets = {tag["id"]: tag for tag in taxonomy}
    stats, tags, _ = review.load(view, stage)
    staged = tags["run"]["D_Prompts"]
    plan = dict(prompts_for(taxonomy))
    if tags["run"].get("D_Taxonomy") != digest:
        # Older additive stages remain usable for advisory classification, not publication.
        if not staged or not set(staged) < set(targets) or any(
            [prompt, *tags["run"].get("D_Distract", {}).get(key, [])] != plan[key]
            for key, prompt in staged.items() if key in plan
        ):
            raise ValueError("Staged detector prompts differ from the current taxonomy")
    elif set(staged) != set(targets):
        raise ValueError("Staged proposals must cover the recorded taxonomy")
    targets = {key: value for key, value in targets.items() if key in staged}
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
    if set(batch.read(review.rubric_path(stage, tags))["labels"]) != set(targets):
        raise ValueError("Staged rubric must have one rule per current target")
    rules = review_rubric(list(targets.values()))["labels"]
    return targets, {at: paths[str(int(at[1:]))] for at in frames}, events, review.proposal_pins(stage, tags), rules


def options_for(event, same_frame, targets, hints=()):
    label = event["S_Label"]
    overlaps = {}
    for other in same_frame:
        target = other["S_Label"]
        if target != label and target in targets and target not in IDENTITY:
            iou = review.overlap(event["S_Box"], other["S_Box"])[0]
            if iou >= .35:
                overlaps[target] = max(overlaps.get(target, 0), iou)
    neighbors = sorted(overlaps, key=lambda key: (-overlaps[key], key))
    human = any(key in HUMAN_LABELS for key in [label, *hints, *neighbors[:2]])
    human_choices = [key for group in HUMAN_GROUPS for key in group if key in targets] if human else []
    related = [key for seed in [label, *neighbors[:2]]
               for group in (*CONTRASTS, *GROUPS) if seed in group for key in group]
    prioritized = dict.fromkeys(key for key in [label, *hints[:3], *neighbors[:4], *human_choices, *related, *neighbors[4:]]
                                if key in targets and key not in IDENTITY)
    return sorted(list(prioritized)[:24 if human else 12])


def unwrapped(text):
    source = text.strip()
    return source[8:-3] if source.startswith("```json\n") and source.endswith("```") else source


def parsed_row(row, choices):
    """Keep ambiguous/invalid output explicit; never turn it into a rejection."""
    if not isinstance(row, dict) or set(row) != {"tag", "box", "reason"}:
        return None
    if (row["tag"] not in [*choices, *ABSTENTIONS]
        or row["box"] not in ("tight", "loose", "cut-off", "uncertain")
        or not isinstance(row["reason"], str) or not row["reason"].strip()):
        return None
    return {"C_Tag": row["tag"], "C_Box": row["box"], "C_Why": row["reason"].strip()}


def parse_verdict(text, choices):
    try:
        return parsed_row(json.loads(unwrapped(text)), choices)
    except ValueError:
        return None


def parse_sheet(text, choices):
    try:
        rows = json.loads(unwrapped(text))
    except ValueError:
        return {}
    if not isinstance(rows, list):
        return {}
    seen, results = set(), {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            continue
        key = row["id"]
        if key in seen:
            results.pop(key, None)
        elif key in choices:
            parsed = parsed_row({k: v for k, v in row.items() if k != "id"}, choices[key])
            if parsed:
                results[key] = parsed
        seen.add(key)
    return results


def ask(model, reasoning, prompt, image, max_tokens=880):
    buf = io.BytesIO()
    image.save(buf, format="JPEG", quality=94)
    image_url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    payload = {"model": model, "reasoning": reasoning, "temperature": 0, "store": False,
               "max_output_tokens": max_tokens, "input": [{"type": "text", "content": prompt},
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


def make_sheet(paths, events):
    tile, header = 400, 28
    panel = Image.new("RGB", (tile * 3, (tile + header) * 3), "#222")
    draw = ImageDraw.Draw(panel)
    font = ImageFont.load_default(size=21)
    for i, event in enumerate(events):
        x, y = (i % 3) * tile, (i // 3) * (tile + header)
        draw.text((x + 9, y + 3), f"C{i+1}", fill="white", font=font)
        with Image.open(paths[event["S_At"]]) as src:
            crop = review.crop(src.convert("RGB"), event["S_Box"], (tile, tile))
        panel.paste(crop, (x + (tile - crop.width) // 2, y + header + (tile - crop.height) // 2))
    return panel


def classify(out, view, targets, paths, events, pins, rules, model, reasoning, limit=None,
             layout=1, queue=None, full=False):
    spec = {"view": view, "inputs": pins, "model": model, "reasoning": reasoning,
            "layout": layout, "fullTaxonomy": full,
            "queue": batch.digest(batch.canonical(list(queue.items()))) if queue is not None else None,
            "code": {name: batch.hash_file(HERE / name) for name in ("quality.py", "review.py", "taxonomy.py")}}
    job = out / "run.json"
    if job.exists() and batch.read(job) != spec:
        raise ValueError("Classification directory belongs to another run")
    if not job.exists() and out.exists() and any(out.iterdir()):
        raise ValueError("Classification output is not an empty or resumable directory")
    batch.save(job, spec)
    by_frame, by_id = defaultdict(list), {}
    for event in events:
        by_frame[event["S_At"]].append(event)
        by_id[review.box_id(event)] = event
    keys = [review.box_id(e) for at in sorted(by_frame) for e in by_frame[at]] if queue is None else list(queue)
    pending = []
    for key in keys:
        path = out / "verdicts" / f"{batch.digest(key.encode())}.json"
        if not path.exists():
            pending.append((key, path, by_id[key]))
        if limit is not None and len(pending) >= limit:
            break
    groups, sheet = [], []
    for key, path, event in pending:
        choices = sorted(set(targets) - IDENTITY) if full else (
            queue[key] if queue is not None else options_for(event, by_frame[event["S_At"]], targets))
        item = (path, event, {"C_Id": key, "C_Choices": choices})
        if layout == 1 or event["S_Label"] in IDENTITY or min(event["S_Box"][k] for k in ("w", "h")) < .025:
            groups.append([item])
        else:
            sheet.append(item)
            if len(sheet) == layout:
                groups.append(sheet)
                sheet = []
    if sheet:
        groups.append(sheet)
    guidance = ('Classify only the object outlined yellow. Never guess identity or ancestry. '
                'For figures, distinguish a person in the scene from a statue, poster, or screen. '
                'Use a specific role only with visible evidence of its uniform, equipment, or activity. '
                'A bag alone is not shopping, a trolley is not a shoulder pole, and sitting at a stall is not eating. '
                'Use person when visible but the role is unsupported and person is offered. '
                'Use outside-shortlist when a clear object needs a different label, none if outside the taxonomy, '
                'or uncertain if unclear. Judge geometry separately: tight, loose, cut-off, or uncertain. '
                'Give a brief visible reason. Do not draw a box.')
    names = {key: f"{key}: {tag['en']} / {tag['zh']}" for key, tag in targets.items()}
    cues = review_cues()
    written = 0
    for group in groups:
        if len(group) == 1:
            path, event, entry = group[0]
            choices = entry["C_Choices"]
            if event["S_Label"] in IDENTITY:
                entry.update(C_Tag="uncertain", C_Box="uncertain",
                             C_Why="Identifying evidence requires independent review.")
            else:
                labels = "\n".join(names[key] if full else f"{names[key]}. {rules[key]}" for key in choices)
                prompt = (guidance + ' Return one JSON object, e.g. '
                          '{"tag":"uncertain","box":"tight","reason":"visible cue"}.\n' + labels)
                with Image.open(paths[event["S_At"]]) as src:
                    crop = review.crop(src.convert("RGB"), event["S_Box"], (760, 760))
                text, instance, stats = ask(model, reasoning, prompt, crop)
                entry.update(C_Text=text, C_Model=instance, C_Usage=stats)
                entry.update(parse_verdict(text, choices) or {"C_Tag": "unparsed", "C_Box": "uncertain"})
            batch.save(path, entry)
        else:
            choices = {f"C{i+1}": item[2]["C_Choices"] for i, item in enumerate(group)}
            labels = sorted({key for options in choices.values() for key in options})
            prompt = (guidance + ' Return only a JSON array with one verdict per visible ID, e.g. '
                      '[{"id":"C1","tag":"uncertain","box":"tight","reason":"visible cue"}]. '
                      'Never select a tag outside the choices for its crop; use outside-shortlist instead.\n'
                      + "\n".join(f"{key}: {', '.join(options)}" for key, options in choices.items())
                      + "\nBilingual labels:\n" + "\n".join(
                          f"{names[key]}. {cues[key]}" if key in cues else names[key] for key in labels))
            panel = make_sheet(paths, (event for _, event, _ in group))
            text, instance, stats = ask(model, reasoning, prompt, panel, max_tokens=1536)
            results = parse_sheet(text, choices)
            for i, (path, _, entry) in enumerate(group):
                entry.update(C_Text=text, C_Model=instance, C_Usage=stats, C_Slot=f"C{i+1}")
                entry.update(results.get(f"C{i+1}", {"C_Tag": "unparsed", "C_Box": "uncertain"}))
                batch.save(path, entry)
        written += len(group)
        print(f"{view}: {written}/{len(pending)} new crop verdicts", flush=True)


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


def queue_pack(out, paths, events, queue):
    """Render a bounded, label-blind sample for shortlist coverage checks."""
    if out.exists():
        raise ValueError(f"{out}: queue-pack destination already exists")
    index = {review.box_id(event): event for event in events}
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        pack = Path(temp) / "pack"
        pack.mkdir()
        sheets = pack / "reviewer-sheets"
        sheets.mkdir()
        mapping, keys = {}, list(queue)
        for offset in range(0, len(keys), 9):
            ids = keys[offset:offset+9]
            name = f"sheet-{offset//9+1:03d}.jpg"
            make_sheet(paths, (index[key] for key in ids)).save(sheets / name, quality=94)
            mapping[name] = {f"C{i+1}": key for i, key in enumerate(ids)}
        batch.save(pack / "controller-index.json", mapping)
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


def proposal_groups(events):
    frames = defaultdict(list)
    for event in events:
        frames[event["S_At"]].append(event)
    return frames


def plan_queue(events, targets, budget, hints=None, evidence=None, human=False):
    frames = proposal_groups(events)
    lookup = {review.box_id(e): e for e in events}
    hints = {} if hints is None else hints
    if not isinstance(hints, dict) or not set(hints) <= set(lookup) or any(
        not isinstance(tags, list) or not all(isinstance(t, str) and t in targets - IDENTITY for t in tags)
        for tags in hints.values()
    ):
        raise ValueError("Hints must map current box IDs to independent, non-identity tag IDs")
    eligible = {key: event for key, event in lookup.items() if event["S_Label"] not in IDENTITY
                and (not human or event["S_Label"] in HUMAN_LABELS)}
    shuffled = sorted(eligible, key=lambda key: batch.digest(key.encode()))
    if evidence is not None:
        reopen = {"outside-shortlist", "uncertain", "unparsed"}
        selected = [key for key in shuffled if evidence.get(key) in reopen][:budget]
    else:
        competing = [key for key in shuffled if any(
            other["S_Label"] != eligible[key]["S_Label"] and other["S_Label"] not in IDENTITY
            and review.overlap(eligible[key]["S_Box"], other["S_Box"])[0] >= .50
            for other in frames[eligible[key]["S_At"]])]
        # Reserve a deterministic sample even when disagreements alone would fill the queue.
        audit = shuffled[:max(1, budget // 5)]
        focus = []
        if human:
            pools = [[key for key in shuffled if eligible[key]["S_Label"] == label]
                     for label in ("person", "movie-poster", "eating-at-a-stall")]
            focus = [pool[i] for i in range(max(1, budget // 6)) for pool in pools if i < len(pool)]
        selected = list(dict.fromkeys([*audit, *focus, *competing, *shuffled]))[:budget]
    return [{"C_Id": key, "C_Choices": options_for(eligible[key], frames[eligible[key]["S_At"]],
                                                    targets, hints.get(key, []))}
            for key in selected]


def read_queue(path, view, pins, events, targets):
    data = batch.read(path)
    if data["view"] != view or data["inputs"] != pins:
        raise ValueError("Queue belongs to a different staged view")
    ids = {review.box_id(event) for event in events if event["S_Label"] not in IDENTITY}
    result = {}
    for row in data["items"]:
        key, choices = row["C_Id"], row["C_Choices"]
        if key in result or key not in ids or not isinstance(choices, list) or not choices or any(
            not isinstance(tag, str) or tag not in targets - IDENTITY for tag in choices
        ) or len(set(choices)) != len(choices):
            raise ValueError("Invalid queued crop or shortlist")
        result[key] = choices
    return result


def shortlist_score(events, targets, reference, queue=None):
    frames = proposal_groups(events)
    index = {review.box_id(e): e for e in events}
    if not isinstance(reference, dict) or not reference or not set(reference) <= set(index):
        raise ValueError("Shortlist references must use current box IDs")
    counts = Counter(concrete=0, covered=0, not_queued=0, human_only=0, non_concrete=0)
    items = {}
    for key, gold in reference.items():
        event = index[key]
        if not isinstance(gold, str) or gold not in targets | {"none", "uncertain"}:
            raise ValueError("Shortlist reference has an unknown tag")
        if gold in IDENTITY or event["S_Label"] in IDENTITY:
            counts["human_only"] += 1
        elif gold not in targets:
            counts["non_concrete"] += 1
        else:
            choices = (options_for(event, frames[event["S_At"]], targets) if queue is None else queue.get(key))
            counts["concrete"] += 1
            counts["not_queued"] += choices is None
            counts["covered"] += choices is not None and gold in choices
            items[key] = {"expected": gold, "choices": choices, "covered": choices is not None and gold in choices}
    return {"counts": counts, "boxes": items}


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
    parser.add_argument("command", choices=("classify", "queue", "queue-pack", "frames", "score", "label-score",
                                            "shortlist-score", "revise"))
    parser.add_argument("--view", required=True, choices=batch.VIEWS)
    parser.add_argument("--stage", required=True, type=Path, help="Staged view containing proposals/")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--model", default="deepfry-muse")
    parser.add_argument("--reasoning", choices=("low", "off"), default="low")
    parser.add_argument("--reference", type=Path)
    parser.add_argument("--evidence", type=Path, help="label-score evidence, or queue source for fallback candidates")
    parser.add_argument("--queue", type=Path, help="classify/queue-pack/shortlist-score: frozen queue JSON")
    parser.add_argument("--hints", type=Path, help="queue: optional independent suggestions keyed by box ID")
    parser.add_argument("--budget", type=int, default=100, help="queue: maximum number of crops to select")
    parser.add_argument("--human-figures", action="store_true", help="queue: focus on figure and depiction candidates")
    parser.add_argument("--layout", type=int, choices=(1, 9), default=1)
    parser.add_argument("--full-taxonomy", action="store_true", help="classify: individual-crop full-list fallback")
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
    if args.command == "shortlist-score" and not args.reference:
        parser.error("shortlist-score requires --reference")
    if args.command == "queue-pack" and not args.queue:
        parser.error("queue-pack requires --queue")
    if args.budget < 1:
        parser.error("--budget must be positive")
    if args.full_taxonomy and (args.command != "classify" or args.layout != 1):
        parser.error("--full-taxonomy is for individual-crop classification")
    if args.command == "classify" and (args.layout == 9 or args.full_taxonomy) and not args.queue:
        parser.error("3×3 and full-taxonomy classification require a bounded --queue")
    if args.command == "revise" and not (args.pilot and args.replace):
        parser.error("revise requires --pilot and at least one --replace FRAME TAG")
    if args.limit is not None and (args.command != "classify" or args.limit < 1):
        parser.error("--limit requires classify and a positive number")
    try:
        if args.command == "revise":
            revise(args.view, args.stage, args.pilot, args.out, set(map(tuple, args.replace)))
            return 0
        targets, paths, events, pins, rules = load_inputs(args.view, args.stage)
        queue = read_queue(args.queue, args.view, pins, events, set(targets)) if args.queue else None
        if args.command == "frames":
            frame_pack(args.out, paths, events)
        elif args.command == "queue-pack":
            queue_pack(args.out, paths, events, queue)
        elif args.command == "score":
            result = score(events, paths, targets, batch.read(args.reference), args.iou)
            batch.save(args.out, {"view": args.view, "inputs": pins, **result})
        elif args.command == "queue":
            if args.out.exists():
                raise ValueError(f"{args.out}: queue already exists; choose a new output")
            evidence = None
            if args.evidence:
                spec = batch.read(args.evidence / "run.json")
                if spec["inputs"] != pins or spec["view"] != args.view:
                    raise ValueError("Fallback evidence belongs to another staged proposal set")
                evidence = {row["C_Id"]: row["C_Tag"] for p in (args.evidence / "verdicts").glob("*.json")
                            if (row := batch.read(p))}
            hints = batch.read(args.hints) if args.hints else None
            items = plan_queue(events, set(targets), args.budget, hints, evidence, args.human_figures)
            batch.save(args.out, {"view": args.view, "inputs": pins, "items": items})
            print(f"{args.view}: queued {len(items)} of {len(events)} proposed crops", flush=True)
        elif args.command == "shortlist-score":
            result = shortlist_score(events, set(targets), batch.read(args.reference), queue)
            batch.save(args.out, {"view": args.view, "inputs": pins, **result})
        elif args.command == "label-score":
            spec = batch.read(args.evidence / "run.json")
            if spec["inputs"] != pins or spec["view"] != args.view:
                raise ValueError("Classification evidence belongs to another staged proposal set")
            verdicts = (batch.read(path) for path in (args.evidence / "verdicts").glob("*.json"))
            result = label_score(events, targets, batch.read(args.reference), verdicts)
            batch.save(args.out, {"view": args.view, "inputs": pins, "classifier": spec, **result})
        else:
            classify(args.out, args.view, targets, paths, events, pins, rules, args.model, args.reasoning, args.limit,
                     args.layout, queue, args.full_taxonomy)
    except (ValueError, KeyError, OSError) as exc:
        print(exc, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
