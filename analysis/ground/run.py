"""Analyze each still against the shared taxonomy and write proposals for review.

Every weight downloads from Hugging Face at the revision in models.lock.json, and both weight files are checked
against their size and sha256 before they load. Grounding DINO runs every taxonomy prompt on every still.
RAM++ supplies optional frame tags from the same vocabulary. Comparison terms and overlarge boxes are dropped.

These are proposals, not the site's boxes: review.py turns them into content/<view>/tags.json and stats.json once
every box has been judged by eye, and its check fails until a rerun's proposals are reviewed.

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
from rows import lines
from taxonomy import load_taxonomy, masters_for, prompts_for, review_rubric

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

LOCK = HERE / "models.lock.json"
CONFIG = HERE / "config.json"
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


def run_block(lock: dict, config: dict, count_phrases: dict[str, str], taxonomy_hash: str) -> dict:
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
        "D_Taxonomy": taxonomy_hash,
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
    masters = masters_for(ROOT, args.view)
    view = json.loads((view_dir / "view.json").read_text())
    if view.get("V_From"):
        raise SystemExit(f"{args.view} uses shared stills; analyze {view['V_From']} instead")
    rounds = view["V_Rounds"]
    stills = [masters / f"{r:02d}.jpeg" for r in range(1, rounds + 1)]
    missing = [str(p.relative_to(ROOT)) for p in stills if not p.exists()]
    if missing:
        raise SystemExit(f"missing stills: {', '.join(missing)}")

    taxonomy, taxonomy_hash = load_taxonomy()
    targets = {t["prompt"]: t for t in taxonomy}
    plan = prompts_for(taxonomy)
    count_phrases = {label_id: phrases[0] for label_id, phrases in plan}
    config["distractors"] = {label_id: phrases[1:] for label_id, phrases in plan if len(phrases) > 1}
    count_labels = [
        {
            "L_Id": t["id"], "L_Name": t["en"], "L_NameHant": t["zh"], "L_Category": t["category"],
            "L_Kind": "count", "L_Src": "hand", "L_Prompt": t["prompt"], "L_Color": color_of(t["id"], config["palette"]),
        }
        for t in taxonomy
    ]

    print("checking weights against models.lock.json", flush=True)
    tag_files = fetch(lock["tagger"])
    tok_files = fetch(lock["tagTokenizer"])
    fetch(lock["detector"])

    print("RAM++ tags", flush=True)
    model = tagger.load(tag_files[lock["tagger"]["weights"]], tok_files["vocab.txt"].parent, config["tagSize"])
    frames = []
    for r, path in enumerate(stills, start=1):
        image = Image.open(path).convert("RGB")
        tags = [t for t in tagger.tag_image(model, image, config["tagSize"]) if grounder.clean(t.name) in targets]
        frames.append({"round": r, "hash": sha256(path), "size": image.size, "tags": tags})
        print(f"  {anchor(r)} {len(tags)} tags", flush=True)
    del model

    print("Grounding DINO boxes", flush=True)
    d = lock["detector"]
    processor, detector = grounder.load(d["repo"], d["revision"])
    tag_labels: dict[str, dict] = {}
    count_events, frame_tags = [], []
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

        before = len(count_events)
        for label_id, phrases in plan:
            for i, event in boxes(phrases):
                if i == 0:
                    count_events.append({"S_Label": label_id, **event})
        boxed = len(count_events) - before
        frame_matches: dict[str, float] = {}
        for t in f["tags"]:
            target = targets[grounder.clean(t.name)]
            tid = f"tag:{target['id']}"
            frame_matches[tid] = max(frame_matches.get(tid, 0), round(t.score, 3))
            tag_labels.setdefault(
                tid,
                {
                    "L_Id": tid,
                    "L_Name": target["en"],
                    "L_Category": target["category"],
                    "L_NameZh": t.name_zh.strip(),
                    "L_Kind": "tag",
                    "L_Src": "ram",
                    "L_Prompt": target["prompt"],
                    "L_Color": color_of(tid, config["palette"]),
                },
            )
        frame_tags.append(
            {
                "E_At": anchor(r),
                "E_Hash": f["hash"],
                "E_Tags": [{"id": tid, "score": score} for tid, score in frame_matches.items()],
            }
        )
        print(f"  {anchor(r)} {boxed} boxes over {len(plan)} taxonomy targets", flush=True)

    tags_out = {
        "run": run_block(lock, config, count_phrases, taxonomy_hash),
        "statLabels": sorted(tag_labels.values(), key=lambda label: label["L_Id"]),
        "stats": [],
        "frameTags": frame_tags,
    }
    proposals = view_dir / "proposals"
    proposals.mkdir(exist_ok=True)
    (proposals / "tags.json").write_text(lines(tags_out, ("statLabels", "stats", "frameTags")))
    stats_out = {"statLabels": count_labels, "stats": count_events}
    (proposals / "stats.json").write_text(lines(stats_out, ("stats",)))

    (proposals / "rubric.json").write_text(lines(review_rubric(taxonomy), ()))

    secs = time.time() - started
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    print(
        f"{len(tag_labels)} RAM++ tags, {len(count_events)} taxonomy boxes, "
        f"{sum(len(f['tags']) for f in frames)} frame tags over {rounds} frames "
        f"in {secs:.0f} s, peak {peak:.0f} MB, {args.threads} CPU threads"
    )
    print(f"proposals in {proposals.relative_to(ROOT)}; review them before review.py apply (README, Reviewing the boxes)")


if __name__ == "__main__":
    main()
