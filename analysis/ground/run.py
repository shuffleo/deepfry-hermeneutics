"""RAM++ tags and Grounding DINO boxes for every still of a view, written to content/<view>/tags.json and stats.json.

Every weight downloads from Hugging Face at the revision in models.lock.json, and both weight files are checked
against their size and sha256 before they load. Per still, in round order: RAM++ tags it, then Grounding DINO boxes
its tags in one prompt and each count label's phrase in a prompt of its own, next to that label's distractors from
config.json. Boxes on tags go to tags.json, boxes on count labels to stats.json; boxes on distractors and boxes over
maxBoxArea of the frame go nowhere.

    analysis/ground/.venv/bin/python analysis/ground/run.py [--view hk.nano-banana-pro] [--threads 4]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import resource
import sys
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import timm
import torch
import torchvision
import transformers
from huggingface_hub import hf_hub_download
from PIL import Image

import grounder
import tagger

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

LOCK = HERE / "models.lock.json"
CONFIG = HERE / "config.json"
# Where each view's JPEG masters live, as in scripts/media/content.ts.
MASTERS = {"hk.nano-banana-pro": ROOT / "stills"}
ZONE = ZoneInfo("Asia/Hong_Kong")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def anchor(round_: int) -> str:
    return f"R{round_:02d}"


def color_of(label_id: str, palette: list[str]) -> str:
    return palette[int(hashlib.sha256(label_id.encode()).hexdigest(), 16) % len(palette)]


def fetch(part: dict) -> dict[str, Path]:
    """Downloads every file of one locked part and checks sizes, and sha256 where the lock has one."""
    paths = {}
    for f in part["files"]:
        path = Path(hf_hub_download(part["repo"], f["name"], revision=part["revision"]))
        size = path.stat().st_size
        if size != f["size"]:
            raise SystemExit(f"{part['repo']}/{f['name']}: {size} bytes, the lock says {f['size']}")
        if "sha256" in f and sha256(path) != f["sha256"]:
            raise SystemExit(f"{part['repo']}/{f['name']}: sha256 differs from models.lock.json")
        paths[f["name"]] = path
    return paths


def run_block(lock: dict, config: dict, count_phrases: dict[str, str]) -> dict:
    t, c, k, d = lock["tagger"], lock["tagCode"], lock["tagTokenizer"], lock["detector"]
    return {
        "D_Tagger": f"{t['repo']}@{t['revision']}:{t['weights']}",
        "D_TagCode": f"{c['repo'].removeprefix('https://github.com/')}@{c['revision']}",
        "D_TagSize": config["tagSize"],
        "D_TagTok": f"{k['repo']}@{k['revision']}",
        "D_Detector": f"{d['repo']}@{d['revision']}:{d['weights']}",
        "D_BoxThr": config["boxThreshold"],
        "D_TextThr": config["textThreshold"],
        "D_NmsIou": config["nmsIou"],
        "D_MaxArea": config["maxBoxArea"],
        "D_Distract": config["distractors"],
        "D_Prompts": count_phrases,
        "D_Libs": {
            "python": platform.python_version(),
            "torch": torch.__version__,
            "torchvision": torchvision.__version__,
            "transformers": transformers.__version__,
            "timm": timm.__version__,
        },
        "D_Device": "cpu",
        "D_At": datetime.now(ZONE).isoformat(timespec="seconds"),
    }


def lines(obj: dict, rows: tuple[str, ...]) -> str:
    """Pretty JSON with one line per row of each listed array, so a rerun's diff reads per box."""
    parts = []
    for key, value in obj.items():
        if key in rows:
            body = ",\n".join("    " + json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in value)
            parts.append(f'  "{key}": [\n{body}\n  ]' if value else f'  "{key}": []')
        else:
            text = json.dumps(value, ensure_ascii=False, indent=2).replace("\n", "\n  ")
            parts.append(f'  "{key}": {text}')
    return "{\n" + ",\n".join(parts) + "\n}\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--view", default="hk.nano-banana-pro")
    parser.add_argument("--threads", type=int, default=os.cpu_count() or 4)
    args = parser.parse_args()

    torch.set_num_threads(args.threads)
    started = time.time()
    lock = json.loads(LOCK.read_text())
    config = json.loads(CONFIG.read_text())
    view_dir = ROOT / "content" / args.view
    rounds = json.loads((view_dir / "view.json").read_text())["V_Rounds"]
    masters = MASTERS.get(args.view)
    if masters is None:
        raise SystemExit(f"no masters are known for {args.view}; add its folder to MASTERS in analysis/ground/run.py")
    stills = [masters / f"{r:02d}.jpeg" for r in range(1, rounds + 1)]
    missing = [str(p.relative_to(ROOT)) for p in stills if not p.exists()]
    if missing:
        raise SystemExit(f"missing stills: {', '.join(missing)}")

    stats_path = view_dir / "stats.json"
    stats = json.loads(stats_path.read_text())
    counts = [label for label in stats["statLabels"] if label["L_Kind"] == "count"]
    unphrased = [label["L_Id"] for label in counts if not label.get("L_Prompt")]
    if unphrased:
        raise SystemExit(f"stats.json: count labels without an L_Prompt: {', '.join(unphrased)}")
    unclean = [label["L_Id"] for label in counts if grounder.clean(label["L_Prompt"]) != label["L_Prompt"]]
    if unclean:
        raise SystemExit(f"stats.json: write L_Prompt lowercase, without periods or extra spaces: {', '.join(unclean)}")
    count_phrases = {label["L_Id"]: label["L_Prompt"] for label in counts}
    distractors = config["distractors"]
    stray = sorted(set(distractors) - set(count_phrases))
    if stray:
        raise SystemExit(f"config.json: distractors for labels stats.json does not count: {', '.join(stray)}")
    hidden = set(config["hide"])

    print("checking weights against models.lock.json", flush=True)
    tag_files = fetch(lock["tagger"])
    tok_files = fetch(lock["tagTokenizer"])
    fetch(lock["detector"])

    print("RAM++ tags", flush=True)
    model = tagger.load(tag_files[lock["tagger"]["weights"]], tok_files["vocab.txt"].parent, config["tagSize"])
    frames = []
    for r, path in enumerate(stills, start=1):
        image = Image.open(path).convert("RGB")
        tags = [t for t in tagger.tag_image(model, image, config["tagSize"]) if tagger.tag_id(t.name) not in hidden]
        frames.append({"round": r, "hash": sha256(path), "size": image.size, "tags": tags})
        print(f"  {anchor(r)} {len(tags)} tags", flush=True)
    del model

    print("Grounding DINO boxes", flush=True)
    d = lock["detector"]
    processor, detector = grounder.load(d["repo"], d["revision"])
    tag_labels: dict[str, dict] = {}
    tag_events, count_events, frame_tags = [], [], []
    for f in frames:
        r = f["round"]
        image = Image.open(stills[r - 1]).convert("RGB")
        w, h = image.size

        def boxes(phrases: list[str]) -> list[tuple[int, dict]]:
            found = grounder.detect(
                processor,
                detector,
                image,
                phrases,
                config["boxThreshold"],
                config["textThreshold"],
                config["nmsIou"],
                config["maxTextTokens"],
            )
            out = []
            for det in sorted(found, key=lambda x: (x.phrase, -x.score)):
                box = grounder.frame_box(det.box, w, h)
                if box is None or box["w"] * box["h"] > config["maxBoxArea"]:
                    continue
                out.append((det.phrase, {"S_At": anchor(r), "S_Box": box, "S_Conf": round(det.score, 3), "S_Src": "gdino"}))
            return out

        tag_phrases = {grounder.clean(t.name): tagger.tag_id(t.name) for t in f["tags"]}
        # A phrase that is both a tag and a count label is grounded only in the count label's pass.
        shared = [p for p in tag_phrases if p not in count_phrases.values()]
        before = len(tag_events) + len(count_events)
        for i, event in boxes(shared) if shared else []:
            tag_events.append({"S_Label": tag_phrases[shared[i]], **event})
        # With the frame's 6 to 29 tags in the same prompt, the tags took nearly every box a count label should get.
        for label_id, phrase in count_phrases.items():
            for i, event in boxes([phrase, *distractors.get(label_id, [])]):
                if i == 0:
                    count_events.append({"S_Label": label_id, **event})
        boxed = len(tag_events) + len(count_events) - before
        for t in f["tags"]:
            tid = tagger.tag_id(t.name)
            tag_labels.setdefault(
                tid,
                {
                    "L_Id": tid,
                    "L_Name": t.name,
                    "L_NameZh": t.name_zh.strip(),
                    "L_Kind": "tag",
                    "L_Src": "ram",
                    "L_Prompt": grounder.clean(t.name),
                    "L_Color": color_of(tid, config["palette"]),
                },
            )
        frame_tags.append(
            {
                "E_At": anchor(r),
                "E_Hash": f["hash"],
                "E_Tags": [{"id": tagger.tag_id(t.name), "score": round(t.score, 3)} for t in f["tags"]],
            }
        )
        print(f"  {anchor(r)} {boxed} boxes over {len(shared)} tags and {len(count_phrases)} labels", flush=True)

    tags_out = {
        "run": run_block(lock, config, count_phrases),
        "statLabels": sorted(tag_labels.values(), key=lambda label: label["L_Id"]),
        "stats": tag_events,
        "frameTags": frame_tags,
    }
    (view_dir / "tags.json").write_text(lines(tags_out, ("statLabels", "stats", "frameTags")))

    # A rerun replaces only gdino events. A fixture file's events were never real, so they go with the flag.
    kept = [] if stats.get("fixture") else [e for e in stats["stats"] if e.get("S_Src") == "hand"]
    stats_out = {"statLabels": stats["statLabels"], "stats": kept + count_events}
    stats_path.write_text(lines(stats_out, ("stats",)))

    secs = time.time() - started
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    print(
        f"{len(tag_labels)} tag labels, {len(tag_events)} tag boxes, {len(count_events)} label boxes, "
        f"{sum(len(f['tags']) for f in frames)} frame tags over {rounds} frames "
        f"in {secs:.0f} s, peak {peak:.0f} MB, {args.threads} CPU threads"
    )


if __name__ == "__main__":
    main()
