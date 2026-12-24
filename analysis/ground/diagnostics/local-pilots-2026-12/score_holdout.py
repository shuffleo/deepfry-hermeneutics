"""Score the fixed holdout against three candidate prompt changes (no publication)."""
import json
import sys
from collections import Counter
from pathlib import Path

import torch
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch
import grounder
from run import CONFIG, LOCK, fetch

home = Path.home() / "deepfry-tags"
out = Path(__file__).parent / "holdout-v1"
state = home / "holdout-v1"
refs = batch.read(out / "references.json")
cfg = batch.read(CONFIG)
variants = {
    "tram": ["double-decker streetcar on rails", "minibus", "bus"],
    "red-sailed-junk": ["traditional chinese junk boat with red sails", "red taxi", "car"],
    "square": ["public plaza"],
}


def iou(a, b):
    aw = a[2] - a[0]
    ah = a[3] - a[1]
    bw = b[2] - b[0]
    bh = b[3] - b[1]
    shared = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    return shared / (aw * ah + bw * bh - shared)


def corner(box):
    return [box["x"], box["y"], box["x"] + box["w"], box["y"] + box["h"]]


def match(boxes, targets, floor):
    edges = [sorted(((iou(corner(b), t), i) for i, t in enumerate(targets)), reverse=True) for b in boxes]
    owned = {}

    def assign(p, seen):
        for overlap, target in edges[p]:
            if overlap < floor or target in seen:
                continue
            seen.add(target)
            if target not in owned or assign(owned[target], seen):
                owned[target] = p
                return True
        return False

    for p in range(len(boxes)):
        assign(p, set())
    return sorted(owned.items())


def tally(boxes, targets, state_, floor):
    matched = match(boxes, targets, floor)
    if state_ == "uncertain":
        return Counter(excluded=len(boxes), proposals=len(boxes))
    return Counter(
        matched=len(matched), missed=len(targets) - len(matched), references=len(targets), proposals=len(boxes),
        false_positives=len(boxes) - len(matched) if state_ == "complete" else 0,
        unresolved=len(boxes) - len(matched) if state_ == "partial" else 0,
    )


assert iou([0, 0, 1, 1], [.5, 0, 1, 1]) == .5
assert match([{"x":0,"y":0,"w":1,"h":1}]*2, [[0,0,1,1]], .5) == [(0, 0)]

if "--variants-only" in sys.argv:
    torch.set_num_threads(4)
    lock = batch.read(LOCK)["detector"]
    fetch(lock)
    processor, detector = grounder.load(lock["repo"], lock["revision"])
    detector.to("cuda")
    results = {}
    for key in refs["frames"]:
        spec = batch.read(state / f"{key}.json")
        view, r = spec["view"], spec["first"]
        paths, _ = batch.originals(view)
        with Image.open(paths[str(r)]) as source:
            image = source.convert("RGB")
        results[key] = {}
        for label, phrases in variants.items():
            trial = []
            for hit in grounder.detect(processor, detector, image, phrases, cfg["boxThreshold"],
                                       cfg["textThreshold"], cfg["nmsIou"], cfg["maxTextTokens"]):
                box = grounder.frame_box(hit.box, *image.size)
                if hit.phrase == 0 and box is not None and box["w"] * box["h"] <= cfg["maxBoxArea"]:
                    trial.append(box)
            results[key][label] = trial
        print(f"Variants complete: {key}", flush=True)
    batch.save(out / "variants.json", results)
    sys.exit(0)

trial = batch.read(out / "variants.json")
totals = {str(f): {label: {name: Counter() for name in ("baseline", "candidate")} for label in variants}
          for f in (.3, .5)}
per_frame = {}
for key, labels in refs["frames"].items():
    spec = batch.read(state / f"{key}.json")
    r = spec["first"]
    raw = batch.read(state / "checkpoints" / spec["view"] / spec["signature"] / f"boxes-{r:03d}.json")
    assert raw["hash"] == spec["hashes"][str(r)]
    with Image.open(out / f"{key}-reference.jpg") as ref_image:
        width, height = ref_image.width, ref_image.height - 30
    counts = Counter(b["S_Label"] for b in raw["value"])
    per_frame[key] = {"allProposals": len(raw["value"]), "candidateLabels": len(counts), "labels": {}}
    for label, (status, coords) in labels.items():
        assert status in {"complete", "partial", "uncertain"} and (not coords or status != "uncertain")
        for x0,y0,x1,y1 in coords:
            assert 0 <= x0 < x1 <= width and 30 <= y0 < y1 <= height + 30
        target = [[x0/width, (y0-30)/height, x1/width, (y1-30)/height] for x0,y0,x1,y1 in coords]
        baseline = [b["S_Box"] for b in raw["value"] if b["S_Label"] == label]
        boxes = {"baseline": baseline, "candidate": trial[key][label]}
        record = {"referenceStatus": status, "reference": target, **boxes}
        per_frame[key]["labels"][label] = record
        for floor in (.3, .5):
            scores = {name: tally(b, target, status, floor) for name, b in boxes.items()}
            record[f"IoU{floor}"] = scores
            for name, score in scores.items():
                totals[str(floor)][label][name].update(score)

report = {
    "method": refs["method"],
    "variants": variants,
    "fullTaxonomy": {"frames": len(per_frame), "targetsPerFrame": len(batch.load_taxonomy()[0]),
                     "proposals": sum(f["allProposals"] for f in per_frame.values())},
    "totals": totals, "frames": per_frame,
}
batch.save(out / "results.json", report)
print(json.dumps({k: report[k] for k in ("fullTaxonomy", "totals")}, indent=2))

# Compact side-by-side visual for the known-positive and difficult mixed scenes.
examples = [
    ("hk.nano-banana-pro-007", "tram"),
    ("hk.gpt-image-005", "red-sailed-junk"),
    ("hk.krea-340", "tram"),
]
sheet = Image.new("RGB", (850, 970), "#171717")
draw = ImageDraw.Draw(sheet)
font = ImageFont.load_default(size=15)
for row, (key, label) in enumerate(examples):
    item = per_frame[key]["labels"][label]
    source = Image.open(out / f"{key}-reference.jpg").convert("RGB")
    source = source.crop((0,30,source.width,source.height))
    source.thumbnail((250,280))
    for col, method in enumerate(("reference", "baseline", "candidate")):
        img = source.copy()
        layer = ImageDraw.Draw(img)
        entries = item[method] if method == "reference" else [corner(b) for b in item[method]]
        for x0,y0,x1,y1 in entries:
            layer.rectangle((x0*img.width,y0*img.height,x1*img.width,y1*img.height), outline="#faff40", width=2)
        x, y = 10 + col*280, 10 + row*322
        draw.text((x,y), f"{method.capitalize()} ({len(entries)})", fill="white", font=font)
        sheet.paste(img, (x,y+23))
        if col == 0:
            draw.text((x,y+305), f"{key.removeprefix('hk.')} / {label}", fill="white", font=font)
sheet.save(out / "pilot-comparison.jpg", quality=91)
