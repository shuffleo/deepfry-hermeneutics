"""Ground only the two retired legacy prompts; never write into content."""

import argparse
from pathlib import Path

from PIL import Image
import torch

import batch
import grounder
from run import LOCK, fetch, runtime_profile


PROMPTS = {"neon-sign": "neon sign", "chinese-chars": "chinese characters"}
CONFIG = {"boxThreshold": .25, "textThreshold": .2, "nmsIou": .5, "maxTextTokens": 256, "maxBoxArea": .5}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    if args.out.resolve().is_relative_to(batch.ROOT / "content"):
        parser.error("--out must be outside content")
    torch.set_num_threads(4)
    lock = batch.read(LOCK)["detector"]
    profile = runtime_profile("cuda", 4)
    pins = {"config": CONFIG, "detector": lock, "runtime": profile,
            "code": {name: batch.hash_file(Path(__file__).with_name(name))
                     for name in ("legacy-dino.py", "grounder.py", "run.py")}}
    namespace = batch.digest(batch.canonical({"pins": pins, "prompts": PROMPTS}))
    fetch(lock)
    processor, detector = grounder.load(lock["repo"], lock["revision"])
    detector.to("cuda")
    for view in batch.VIEWS:
        paths, originals = batch.originals(view)
        batch.check_masters(view, originals)
        frames = {}
        for number, path in paths.items():
            at = batch.anchor(int(number))
            checkpoint = args.out / view / "legacy-checkpoints" / namespace / f"{at}.json"
            if checkpoint.exists():
                saved = batch.read(checkpoint)
                if saved["hash"] != originals[number]:
                    raise ValueError(f"{view}/{at}: stale source hash")
                frames[at] = saved["boxes"]
                continue
            with Image.open(path) as src:
                image = src.convert("RGB")
            rows = []
            for label, prompt in PROMPTS.items():
                found = grounder.detect(processor, detector, image, [prompt], .25, .2, .5, 256)
                for det in found:
                    box = grounder.frame_box(det.box, *image.size)
                    if det.phrase == 0 and box is not None and box["w"] * box["h"] <= CONFIG["maxBoxArea"]:
                        rows.append({"S_Label": label, "S_At": at, "S_Box": box,
                                     "S_Conf": round(det.score, 3), "S_Src": "gdino"})
            batch.save(checkpoint, {"hash": originals[number], "boxes": rows})
            frames[at] = rows
            print(f"{view} {at}: {len(rows)} legacy boxes saved", flush=True)
        batch.save(args.out / view / "legacy-dino.json", {
            "view": view, "originals": originals, "prompts": PROMPTS, "pins": pins, "frames": frames})
        print(f"{view}: all {len(frames)} frames have legacy detections staged", flush=True)


if __name__ == "__main__":
    main()
