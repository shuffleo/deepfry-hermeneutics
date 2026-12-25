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
import tempfile
import time
from collections import defaultdict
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
import localization
import tagger
from proposals import anchor, proposal_run, write_proposals
from taxonomy import load_taxonomy, masters_for, normalized_name, prompts_for, ram_targets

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


def extending(stage, taxonomy, digest, lock, config, profile, source_hashes, complete):
    directory = stage / "proposals"
    previous = json.loads((directory / "tags.json").read_bytes())
    stats = json.loads((directory / "stats.json").read_bytes())
    run = previous["run"]
    expected = proposal_run(taxonomy, digest, lock, config, profile)
    labels = set(run["D_Prompts"])
    if not labels or not labels < set(expected["D_Prompts"]):
        raise ValueError("Extension requires a staged run with a strict subset of the current targets")
    for key in ("D_Prompts", "D_Distract"):
        expected[key] = {label: value for label, value in expected[key].items() if label in labels}
    for key in set(run) | set(expected):
        if key not in {"D_Taxonomy", "D_At"} and run.get(key) != expected.get(key):
            raise ValueError(f"Cannot reuse detections with different {key}")
    prior_hashes = {row["E_At"]: row["E_Hash"] for row in previous["frameTags"]}
    if len(prior_hashes) != len(previous["frameTags"]) or (
        complete and set(prior_hashes) != {anchor(r) for r in source_hashes}
    ) or any(prior_hashes.get(anchor(r)) != value for r, value in source_hashes.items()):
        raise ValueError("Extension source hashes do not match the previous stage")
    if {row["L_Id"] for row in stats["statLabels"]} != labels:
        raise ValueError("Extension labels do not match the previous detector plan")
    output = defaultdict(list)
    for row in stats["stats"]:
        if row["S_Label"] not in labels or row["S_At"] not in prior_hashes or row["S_Src"] != "gdino":
            raise ValueError("Extension requires unedited detector proposals")
        output[row["S_At"]].append(row)
    return labels, output


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--view", default="hk.nano-banana-pro")
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    parser.add_argument("--checkpoint-dir", type=Path, help="Persistent directory for hash-verified frame checkpoints")
    parser.add_argument("--threads", type=int, default=os.cpu_count() or 4)
    parser.add_argument("--out", type=Path, help="Write proposals to an isolated directory instead of content")
    parser.add_argument("--extend-stage", type=Path, help="Reuse unchanged DINO targets from an assembled view")
    parser.add_argument("--round", type=int, action="append", help="Pilot round; repeat with --out")
    parser.add_argument("--tile-tag", action="append", help="Override tiled tags for an isolated pilot")
    parser.add_argument("--region", nargs=5, action="append", metavar=("TAG", "X0", "Y0", "X1", "Y1"),
                        help="Also re-ground a normalized region for one tag on a single --round pilot")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--profile", action="store_true", help="Print runtime profile without loading models")
    modes.add_argument("--batch", type=Path, help="Run the assigned batch spec; write checkpoints only")
    args = parser.parse_args()

    if (args.round or args.tile_tag or args.region) and (not args.out or args.batch or args.profile):
        parser.error("--round, --tile-tag and --region require an isolated --out")
    if args.region and len(set(args.round or [])) != 1:
        parser.error("--region requires exactly one --round")
    if args.extend_stage and (not args.out or args.batch or args.profile or args.region or args.tile_tag):
        parser.error("--extend-stage requires --out and cannot override localization settings")
    if args.out and (args.batch or args.profile or args.out.resolve().is_relative_to(ROOT / "content")):
        parser.error("--out must be outside content and only used for a standalone proposal run")
    if args.out and args.out.exists():
        parser.error("--out must not exist")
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
    selected = sorted(set(args.round)) if args.round else range(first, last + 1)
    if any(not 1 <= r <= rounds for r in selected):
        parser.error(f"--round must be within 1–{rounds}")
    stills = {r: masters / f"{r:02d}.{view.get('V_MasterExt', 'jpeg')}" for r in selected}
    missing = [str(p.relative_to(ROOT)) for p in stills.values() if not p.is_file()]
    if missing:
        raise SystemExit(f"missing stills: {', '.join(missing)}")

    taxonomy, taxonomy_hash = load_taxonomy()
    targets = ram_targets(taxonomy)
    plan = prompts_for(taxonomy)
    tiled = set(args.tile_tag if args.tile_tag is not None else config.get("tileTags", []))
    regions = {}
    for label, *coords in args.region or []:
        try:
            x0, y0, x1, y1 = map(float, coords)
        except ValueError:
            parser.error("--region bounds must be normalized numbers")
        if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1):
            parser.error("--region needs ordered bounds in [0,1]")
        regions.setdefault(label, []).append((x0, y0, x1, y1))
    if unknown := (tiled | regions.keys()) - set(dict(plan)):
        parser.error(f"unknown tiled tags: {', '.join(sorted(unknown))}")
    config = {**config, "tileTags": sorted(tiled)}
    digests = {r: sha256(path) for r, path in stills.items()}
    reused = {}
    extension = None
    if args.extend_stage:
        try:
            labels, reused = extending(args.extend_stage, taxonomy, taxonomy_hash, lock, config, profile, digests,
                                       complete=not args.round)
        except (ValueError, KeyError, OSError) as exc:
            parser.error(str(exc))
        plan = [(label, phrases) for label, phrases in plan if label not in labels]
        extension = {name: sha256(args.extend_stage / "proposals" / name) for name in ("stats.json", "tags.json")}
        print(f"Reusing {len(labels)} DINO targets; detecting {len(plan)} new targets per frame", flush=True)
    # A new taxonomy, configuration, weights, code, runtime or source hash gets
    # a different checkpoint namespace; never reuse stale proposals.
    effective = {**config, "distractors": {key: phrases[1:] for key, phrases in plan if len(phrases) > 1}}
    signature = hashlib.sha256(json.dumps({"taxonomy": taxonomy_hash, "lock": lock, "config": effective, "regions": regions,
        "device": args.device, "torch": torch.__version__, "transformers": transformers.__version__, "extension": extension,
        "code": [sha256(HERE / f) for f in ("run.py", "grounder.py", "localization.py", "tagger.py")]}, sort_keys=True).encode()).hexdigest()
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

    if batch and digests != {int(r): h for r, h in batch["hashes"].items()}:
        raise ValueError("batch masters do not match the recorded originals")
    print("checking weights against models.lock.json", flush=True)
    tag_files = fetch(lock["tagger"])
    tok_files = fetch(lock["tagTokenizer"])
    fetch(lock["detector"])

    print("RAM++ tags", flush=True)
    model = tagger.load(tag_files[lock["tagger"]["weights"]], tok_files["vocab.txt"].parent, config["tagSize"]).to(args.device)
    frames = []
    for index, (r, path) in enumerate(stills.items(), 1):
        with Image.open(path) as source:
            image = source.convert("RGB")
        digest = digests[r]
        tags = cached("ram", r, digest, lambda: [
            asdict(t) for t in tagger.tag_image(model, image, config["tagSize"]) if normalized_name(t.name) in targets
        ])
        frames.append((r, digest, tags))
        print(f"  RAM++ {anchor(r)} ({index}/{len(stills)}): {len(tags)} tags", flush=True)
    del model
    if args.device == "cuda": torch.cuda.empty_cache()

    print("Grounding DINO boxes", flush=True)
    d = lock["detector"]
    processor, detector = grounder.load(d["repo"], d["revision"])
    detector.to(args.device)
    results = []
    for frame_index, (r, digest, tags) in enumerate(frames, 1):
        with Image.open(stills[r]) as source:
            image = source.convert("RGB")
        w, h = image.size

        def boxes(label_id, phrases, source, tile=None):
            found = grounder.detect(
                processor,
                detector,
                source,
                phrases,
                config["boxThreshold"],
                config["textThreshold"],
                config["nmsIou"],
                config["maxTextTokens"],
            )
            out = []
            for det in sorted(found, key=lambda x: -x.score):
                if det.phrase != 0:
                    continue
                box = localization.tile_box(det.box, tile, (w, h)) if tile else grounder.frame_box(det.box, w, h)
                if box is None or box["w"] * box["h"] > config["maxBoxArea"]:
                    continue
                out.append({"S_Label": label_id, "S_At": anchor(r), "S_Box": box,
                            "S_Conf": round(det.score, 3), "S_Src": "gdino"})
            return out

        def detect_frame():
            events = list(reused.get(anchor(r), ()))
            for index, (label_id, phrases) in enumerate(plan, 1):
                full = boxes(label_id, phrases, image)
                if label_id in tiled:
                    recovered = []
                    for bounds in localization.tiles(w, h):
                        with image.crop(bounds) as tile:
                            recovered.extend(boxes(label_id, phrases, tile, bounds))
                    full = localization.add_recoveries(full, recovered, config["nmsIou"])
                if label_id in regions:
                    localized = []
                    for x0, y0, x1, y1 in regions[label_id]:
                        bounds = (int(x0 * w), int(y0 * h), min(w, int(x1 * w) + 1), min(h, int(y1 * h) + 1))
                        with image.crop(bounds) as tile:
                            localized.extend(boxes(label_id, phrases, tile, bounds))
                    # The isolated pilot deliberately gives region geometry priority for comparison.
                    regional = localization.add_recoveries([], localized, config["nmsIou"])
                    full = localization.add_recoveries(regional, full, config["nmsIou"])
                events.extend(full)
                if batch and index % 20 == 0:
                    print(f"  DINO {anchor(r)}: {index}/{len(plan)} targets", flush=True)
            return events
        frame_started = time.monotonic()
        found = cached("boxes", r, digest, detect_frame)
        results.append((r, digest, tags, found))
        print(f"  DINO {anchor(r)} ({frame_index}/{len(stills)}): {len(found)} boxes over {len(plan)} targets "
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
    proposals = args.out or view_dir / "proposals"
    if extension:
        proposals.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=proposals.parent, prefix=".extension-") as directory:
            staged = Path(directory) / "proposals"
            write_proposals(staged, taxonomy, taxonomy_hash, lock, config, profile, results)
            (staged / "extension.json").write_text(json.dumps({
                "base": extension, "newTargets": [label for label, _ in plan],
            }, indent=2) + "\n", encoding="utf-8")
            staged.rename(proposals)
    else:
        write_proposals(proposals, taxonomy, taxonomy_hash, lock, config, profile, results)
    if regions:
        (proposals / "localization-pilot.json").write_text(json.dumps({"round": selected[0], "regions": regions}) + "\n")
    print(f"proposals in {proposals}; review them before review.py apply (README, Reviewing the boxes)")


if __name__ == "__main__":
    main()
