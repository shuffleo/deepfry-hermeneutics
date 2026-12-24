"""Paired prompt trials on hash-verified holdout stills, without changing production."""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

import torch
from PIL import Image

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch
import grounder
from run import CONFIG, LOCK, fetch

out = Path(__file__).parent
qa = out / "holdout-v1"
state = Path.home() / "deepfry-tags/holdout-v1"
trial = {
    "square": ["public pedestrian plaza", "street", "square geometric pattern"],
    "ceiling": ["visible ceiling of an indoor room", "outdoor sky", "wall"],
    "escalator": ["moving staircase with handrails", "tram", "ordinary stairs"],
    "british-governor": ["identifiable portrait of a british colonial governor of hong kong", "cantonese opera performer", "ordinary man"],
    "british-queen": ["recognizable formal portrait of queen elizabeth ii", "cantonese opera performer"],
    "identity-card": ["printed hong kong identity card with cardholder portrait and text", "poster", "playing card"],
    "octopus-card": ["hong kong octopus transit card with octopus logo", "store sign", "identity card"],
    "aerial-tramway": ["cable car cabin suspended from an overhead cable", "street tram", "sailboat"],
    "taxi": ["taxi car with a roof taxi sign", "minibus", "ordinary car"],
    "minibus": ["small single deck public light bus with a route sign", "taxi", "double deck tram"],
    "signage": ["shop or street signboard with lettering", "poster", "vehicle"],
    "lantern": ["hanging round red paper lantern", "neon sign", "round light bulb"],
    "airplane": ["airplane with wings and a tail in flight", "sailboat", "cable car"],
    "mtr-train": ["hong kong mtr passenger train on tracks", "double deck street tram", "bus"],
    "neon-light": ["glowing neon tubing forming a sign", "painted sign", "paper lantern"],
    "dragon-boat": ["long narrow dragon boat with a row of paddlers", "red sailed boat", "ferry"],
    "star-ferry": ["green and white double deck hong kong star ferry on water", "red sailed junk boat", "street tram"],
}
# Source sheet x1,y1,x2,y2, including the 30-pixel title strip.
# Partial positive references measure recovery, never precision. Negative cases are only clear absences.
labels = {
    "square": ({}, ["n007","n012","n037","g005","k008","k118","k340"]),
    "ceiling": ({"k008": [(0,30,515,135)]}, ["n007","n012","k118","k340"]),
    "escalator": ({}, ["n007","n012","g005","k008","k118","k340"]),
    "british-governor": ({}, ["n007","n012","g005","k118","k340"]),
    "british-queen": ({}, ["n007","n012","g005","k118","k340"]),
    "identity-card": ({"n096": [(377,453,507,536)]}, ["n007","k008","k118","k340"]),
    "octopus-card": ({}, ["n007","n012","k118","k340"]),
    "aerial-tramway": ({"g057": [(432,32,475,67),(478,30,515,63)]}, ["n007","n012","g005","k008","k340"]),
    "taxi": ({"g005": [(387,511,515,651)],"n096": [(343,642,461,707)],"k340": [(157,552,239,622)]}, []),
    "minibus": ({"n007": [(279,409,355,506)],"n012": [(279,409,355,506)],"n037": [(219,420,277,491)]}, []),
    "signage": ({"n007": [(82,197,239,248),(241,231,410,294)],"g005": [(16,73,55,216)],"k340": [(110,261,197,316)]}, []),
    "lantern": ({"k008": [(145,30,223,108)],"n007": [(427,490,456,524)]}, []),
    "airplane": ({"k118": [(137,52,256,99)],"k340": [(309,40,416,86)]}, ["n007","n012","n037","k008"]),
    "mtr-train": ({}, ["n007","n012","n037","k008","k118","k340"]),
    "neon-light": ({"n007": [(82,197,239,248),(241,231,410,294)],"g005": [(48,41,157,327)]}, ["k118","k340"]),
    "dragon-boat": ({"k118": [(227,348,366,380)],"k340": [(297,362,386,398)]}, ["n007","n012","n037","k008"]),
    "star-ferry": ({"g005": [(295,227,350,253)],"g166": [(177,309,247,343)],"k118": [(136,361,229,389)],"k340": [(308,325,355,360)]}, ["n007","n012","n037"]),
}
views = {"n":"hk.nano-banana-pro","g":"hk.gpt-image","k":"hk.krea"}
cfg = batch.read(CONFIG)


def iou(a, b):
    a = (a["x"], a["y"], a["x"]+a["w"], a["y"]+a["h"])
    w = max(0, min(a[2], b[2])-max(a[0], b[0]))
    h = max(0, min(a[3], b[3])-max(a[1], b[1]))
    return w*h / ((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-w*h)


def matches(boxes, targets, floor):
    owned = {}

    def assign(p, seen):
        for i, t in enumerate(targets):
            if i in seen or iou(boxes[p], t) < floor:
                continue
            seen.add(i)
            if i not in owned or assign(owned[i], seen):
                owned[i] = p
                return True
        return False

    return sum(assign(p, set()) for p in range(len(boxes)))


torch.set_num_threads(4)
lock = batch.read(LOCK)["detector"]
fetch(lock)
processor, detector = grounder.load(lock["repo"], lock["revision"])
detector.to("cuda")
taxonomy, _ = batch.load_taxonomy()
counts = Counter()
detail = {}
for job in sorted(state.glob("hk.*.json")):
    spec = batch.read(job)
    view, r = spec["view"], spec["first"]
    key = next(k for k, v in views.items() if v == view) + f"{r:03}"
    raw = batch.read(state / "checkpoints" / view / spec["signature"] / f"boxes-{r:03d}.json")
    assert raw["hash"] == spec["hashes"][str(r)]
    counts.update(b["S_Label"] for b in raw["value"])
    targets = {label: (positives.get(key, []), key in negatives) for label,(positives, negatives) in labels.items()
               if key in positives or key in negatives}
    if not targets:
        continue
    with Image.open(qa / f"{job.stem}-reference.jpg") as ref:
        w, h = ref.width, ref.height - 30
    paths, _ = batch.originals(view)
    batch.check_masters(view, spec["hashes"])
    with Image.open(paths[str(r)]) as source:
        image = source.convert("RGB")
    for label, (regions, negative) in targets.items():
        refs = [[x0/w,(y0-30)/h,x1/w,(y1-30)/h] for x0,y0,x1,y1 in regions]
        assert all(0 <= box[0] < box[2] <= 1 and 0 <= box[1] < box[3] <= 1 for box in refs)
        old = [b["S_Box"] for b in raw["value"] if b["S_Label"] == label]
        new = []
        for hit in grounder.detect(processor, detector, image, trial[label], cfg["boxThreshold"],
                                   cfg["textThreshold"], cfg["nmsIou"], cfg["maxTextTokens"]):
            box = grounder.frame_box(hit.box, *image.size)
            if hit.phrase == 0 and box is not None and box["w"] * box["h"] <= cfg["maxBoxArea"]:
                new.append(box)
        detail.setdefault(label, {})[key] = {
            "negative": negative, "reference": refs, "baseline": old, "rewrite": new,
            "matches50": [matches(old, refs, .5), matches(new, refs, .5)],
            "matches30": [matches(old, refs, .3), matches(new, refs, .3)],
        }
    print(key, len(targets), "paired trials", flush=True)

rows = []
for t in taxonomy:
    label = t["id"]
    records = list(detail.get(label, {}).values())
    positive = sum(len(x["reference"]) for x in records)
    negative = [x for x in records if x["negative"]]
    row = {
        "TagId": label, "Category": t["category"], "English": t["en"], "Chinese": t["zh"],
        "CurrentPrompt": t["prompt"], "TrialPrompt": trial[label][0] if records else "",
        "TrialLookalikes": "; ".join(trial[label][1:]) if records else "",
        "BaselineAll12Proposals": counts[label], "PositiveRefs": positive if records else "",
        "BaselineMatch50": sum(x["matches50"][0] for x in records) if records else "",
        "TrialMatch50": sum(x["matches50"][1] for x in records) if records else "",
        "BaselineMatch30": sum(x["matches30"][0] for x in records) if records else "",
        "TrialMatch30": sum(x["matches30"][1] for x in records) if records else "",
        "NegativeFrames": len(negative) if records else "",
        "BaselineFalsePos": sum(len(x["baseline"]) for x in negative) if records else "",
        "TrialFalsePos": sum(len(x["rewrite"]) for x in negative) if records else "",
        "Status": "Trial, not promoted" if records else ("Previous pilot, in working tree" if label in {"tram","red-sailed-junk"} else "Not tested"),
    }
    rows.append(row)
rows.sort(key=lambda r: (r["Status"] == "Not tested", -r["BaselineAll12Proposals"], r["TagId"]))
with (out / "tag-prompt-trials-v2.csv").open("w", newline="", encoding="utf-8-sig") as file:
    writer = csv.DictWriter(file, fieldnames=rows[0])
    writer.writeheader()
    writer.writerows(rows)
batch.save(out / "tag-prompt-trials-v2.json", {"summary":rows,"frames":detail})
for r in rows:
    if r["Status"] == "Trial, not promoted":
        print(r["TagId"], "match50", r["BaselineMatch50"], "->", r["TrialMatch50"], "/", r["PositiveRefs"],
              "FP", r["BaselineFalsePos"], "->", r["TrialFalsePos"], "on", r["NegativeFrames"], "negative frames")
