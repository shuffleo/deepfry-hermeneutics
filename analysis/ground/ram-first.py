"""Run legacy-style RAM++ frame tags on CUDA and stage them beside curated boxes."""

import argparse
from pathlib import Path
from dataclasses import asdict
from runpy import run_path

from PIL import Image
import torch

import batch
import tagger
from run import LOCK, fetch, runtime_profile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--proposals", type=Path, required=True)
    args = parser.parse_args()
    if args.out.resolve().is_relative_to(batch.ROOT / "content"):
        parser.error("--out must be outside content")
    torch.set_num_threads(4)
    if not torch.cuda.is_available():
        parser.error("CUDA is required for this pass")
    lock = batch.read(LOCK)
    plan = run_path(str(Path(__file__).with_name("legacy-pass.py")))
    selected = set(plan["LEGACY"]) | set(plan["ADDITIONS"])
    size = 384
    inputs = {"runtime": runtime_profile("cuda", 4), "tagger": lock["tagger"], "tokenizer": lock["tagTokenizer"],
              "size": size, "code": {name: batch.hash_file(Path(__file__).with_name(name))
                                     for name in ("tagger.py", "ram-first.py", "legacy-pass.py")}}
    namespace = batch.digest(batch.canonical(inputs))
    weights = fetch(lock["tagger"])
    tokenizer = fetch(lock["tagTokenizer"])
    model = tagger.load(weights[lock["tagger"]["weights"]], tokenizer["vocab.txt"].parent, size).to("cuda")
    print(f"RAM++ on {torch.cuda.get_device_name()}", flush=True)
    for view in batch.VIEWS:
        paths, originals = batch.originals(view)
        batch.check_masters(view, originals)
        root = args.out / view
        legacy_path = root / "legacy-dino.json"
        legacy = batch.read(legacy_path)
        if legacy["view"] != view or legacy["originals"] != originals:
            raise ValueError(f"{view}: legacy boxes do not match these originals")
        source = args.proposals / view / "proposals"
        stats, tags = (batch.read(source / name) for name in ("stats.json", "tags.json"))
        expected = {batch.anchor(int(number)): digest for number, digest in originals.items()}
        if {row["E_At"]: row["E_Hash"] for row in tags["frameTags"]} != expected:
            raise ValueError(f"{view}: curated boxes do not cover the same original frames")
        boxes = {at: list(legacy["frames"][at]) for at in expected}
        for box in stats["stats"] + tags["stats"]:
            if box["S_Label"] in selected:
                boxes[box["S_At"]].append(box)
        frames = {}
        for number, image in paths.items():
            at = batch.anchor(int(number))
            checkpoint = root / "ram-checkpoints" / namespace / f"{at}.json"
            if checkpoint.exists():
                saved = batch.read(checkpoint)
                if saved["F_Hash"] != originals[number]:
                    raise ValueError(f"{view}/{at}: stale RAM++ checkpoint")
            else:
                with Image.open(image) as src:
                    found = tagger.tag_image(model, src.convert("RGB"), size)
                saved = {"F_Hash": originals[number], "F_RamTags": [asdict(tag) for tag in found]}
                batch.save(checkpoint, saved)
            frames[at] = {**saved, "F_BoxProposals": boxes[at]}
            print(f"{view} {at}: {len(saved['F_RamTags'])} RAM++ tags; {len(boxes[at])} curated boxes", flush=True)
        batch.save(root / "ram-first.json", {"view": view, "inputs": inputs, "status": "advisory",
                   "boxInputs": {str(path.name): batch.hash_file(path)
                                 for path in (legacy_path, source / "stats.json", source / "tags.json")},
                   "frames": frames})
        print(f"{view}: RAM++ results staged for all {len(frames)} frames", flush=True)


if __name__ == "__main__":
    main()
