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
from dataclasses import asdict
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

import timm
import torch
import torchvision
import transformers
from huggingface_hub import hf_hub_download
from PIL import Image

import grounder
import tagger
from proposals import anchor, write_proposals
from taxonomy import load_taxonomy, masters_for, prompts_for

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

LOCK = HERE / "models.lock.json"
CONFIG = HERE / "config.json"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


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


def runtime_profile(device: str, threads: int) -> dict:
    return {
        "device": device,
        "threads": threads,
        "platform": f"{platform.system()}/{platform.machine()}",
        "accelerator": list(torch.cuda.get_device_capability()) if device == "cuda" else None,
        "libs": {
            "python": platform.python_version(),
            "torch": torch.__version__,
            "torchvision": torchvision.__version__,
            "transformers": transformers.__version__,
            "timm": timm.__version__,
        },
    }


def batch_profile(device: str, threads: int) -> dict:
    profile = runtime_profile(device, threads)
    dependencies = {}
    for package in ("numpy", "scipy", "pillow", "huggingface_hub", "fairscale", "tokenizers", "safetensors"):
        try:
            dependencies[package] = version(package)
        except PackageNotFoundError:
            continue
    return {**profile, "dependencies": dependencies, "cudaRuntime": torch.version.cuda if device == "cuda" else None}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--view", default="hk.nano-banana-pro")
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    parser.add_argument("--checkpoint-dir", type=Path, help="Persistent directory for hash-verified frame checkpoints")
    parser.add_argument("--threads", type=int, default=os.cpu_count() or 4)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--profile", action="store_true", help="Print runtime profile without loading models")
    modes.add_argument("--batch", type=Path, help="Run the assigned batch spec; write checkpoints only")
    args = parser.parse_args()

    if args.threads < 1:
        parser.error("--threads must be positive")
    torch.set_num_threads(args.threads)
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA is unavailable; select a GPU runtime or use --device cpu")
    profile = (batch_profile if args.batch or args.profile else runtime_profile)(args.device, args.threads)
    if args.profile:
        print(json.dumps(profile))
        return
    batch = json.loads(args.batch.read_text()) if args.batch else None
    if batch and (not args.checkpoint_dir or batch["profile"] != profile or batch["view"] != args.view):
        parser.error("batch requires its matching runtime, view and a checkpoint directory")
    started = time.monotonic()
    lock = json.loads(LOCK.read_text())
    config = json.loads(CONFIG.read_text())
    view_dir = ROOT / "content" / args.view
    masters = masters_for(ROOT, args.view)
    view = json.loads((view_dir / "view.json").read_text())
    if view.get("V_From"):
        raise SystemExit(f"{args.view} uses shared stills; analyze {view['V_From']} instead")
    rounds = view["V_Rounds"]
    first, last = (batch["first"], batch["last"]) if batch else (1, rounds)
    if not 1 <= first <= last <= rounds:
        parser.error(f"round range must be within 1–{rounds}")
    stills = {r: masters / f"{r:02d}.{view.get('V_MasterExt', 'jpeg')}" for r in range(first, last + 1)}
    missing = [str(p.relative_to(ROOT)) for p in stills.values() if not p.is_file()]
    if missing:
        raise SystemExit(f"missing stills: {', '.join(missing)}")

    taxonomy, taxonomy_hash = load_taxonomy()
    targets = {t["prompt"]: t for t in taxonomy}
    plan = prompts_for(taxonomy)
    # A new taxonomy, configuration, weights, code, runtime or source hash gets
    # a different checkpoint namespace; never reuse stale proposals.
    effective = {**config, "distractors": {key: phrases[1:] for key, phrases in plan if len(phrases) > 1}}
    signature = hashlib.sha256(json.dumps({"taxonomy": taxonomy_hash, "lock": lock, "config": effective,
        "device": args.device, "torch": torch.__version__, "transformers": transformers.__version__,
        "code": [sha256(HERE / f) for f in ("run.py", "grounder.py", "tagger.py")]}, sort_keys=True).encode()).hexdigest()
    checkpoint = args.checkpoint_dir / args.view / (batch["signature"] if batch else signature) if args.checkpoint_dir else None
    if checkpoint:
        checkpoint.mkdir(parents=True, exist_ok=True)

    def cached(kind: str, r: int, digest: str, compute):
        if not checkpoint:
            return compute()
        path = checkpoint / f"{kind}-{r:03d}.json"
        if path.exists():
            prior = json.loads(path.read_text(encoding="utf-8"))
            if prior.get("hash") == digest:
                print(f"  {kind} {anchor(r)} cached", flush=True)
                return prior["value"]
            if batch:
                raise ValueError(f"{path}: checkpoint source hash mismatch")
        value = compute()
        temp = path.with_suffix(".tmp")
        with temp.open("w", encoding="utf-8") as file:
            json.dump({"hash": digest, "value": value}, file)
            file.flush()
            os.fsync(file.fileno())
        temp.replace(path)
        print(f"  {kind} {anchor(r)} saved", flush=True)
        return value

    digests = {r: sha256(path) for r, path in stills.items()}
    if batch and digests != {int(r): h for r, h in batch["hashes"].items()}:
        raise ValueError("batch masters do not match the recorded originals")
    print("checking weights against models.lock.json", flush=True)
    tag_files = fetch(lock["tagger"])
    tok_files = fetch(lock["tagTokenizer"])
    fetch(lock["detector"])

    print("RAM++ tags", flush=True)
    model = tagger.load(tag_files[lock["tagger"]["weights"]], tok_files["vocab.txt"].parent, config["tagSize"]).to(args.device)
    frames = []
    for r, path in stills.items():
        with Image.open(path) as source:
            image = source.convert("RGB")
        digest = digests[r]
        tags = cached("ram", r, digest, lambda: [
            asdict(t) for t in tagger.tag_image(model, image, config["tagSize"]) if grounder.clean(t.name) in targets
        ])
        frames.append((r, digest, tags))
        print(f"  RAM++ {anchor(r)} ({r - first + 1}/{len(stills)}): {len(tags)} tags", flush=True)
    del model
    if args.device == "cuda": torch.cuda.empty_cache()

    print("Grounding DINO boxes", flush=True)
    d = lock["detector"]
    processor, detector = grounder.load(d["repo"], d["revision"])
    detector.to(args.device)
    results = []
    for r, digest, tags in frames:
        with Image.open(stills[r]) as source:
            image = source.convert("RGB")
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

        def detect_frame():
            events = []
            for index, (label_id, phrases) in enumerate(plan, 1):
                for i, event in boxes(phrases):
                    if i == 0:
                        events.append({"S_Label": label_id, **event})
                if batch and index % 20 == 0:
                    print(f"  DINO {anchor(r)}: {index}/{len(plan)} targets", flush=True)
            return events
        frame_started = time.monotonic()
        found = cached("boxes", r, digest, detect_frame)
        results.append((r, digest, tags, found))
        print(f"  DINO {anchor(r)} ({r - first + 1}/{len(stills)}): {len(found)} boxes over {len(plan)} targets "
              f"in {time.monotonic() - frame_started:.2f} s", flush=True)

    secs = time.monotonic() - started
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (1024 ** (2 if sys.platform == "darwin" else 1))
    print(
        f"{sum(len(row[3]) for row in results)} taxonomy boxes, "
        f"{sum(len(row[2]) for row in results)} frame tags over {len(stills)} frames "
        f"in {secs:.1f} s, peak {peak:.0f} MiB RSS, {args.threads} CPU threads", flush=True
    )
    if batch:
        if args.device == "cuda":
            print(f"peak CUDA allocated: {torch.cuda.max_memory_allocated() / 1024**2:.0f} MiB", flush=True)
        return
    proposals = view_dir / "proposals"
    write_proposals(proposals, taxonomy, taxonomy_hash, lock, config, profile, results)
    print(f"proposals in {proposals.relative_to(ROOT)}; review them before review.py apply (README, Reviewing the boxes)")


if __name__ == "__main__":
    main()
