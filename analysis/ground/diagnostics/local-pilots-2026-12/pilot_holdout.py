"""Verify held-out masters, render source-only reference sheets, and run the locked baseline."""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch

home = Path.home() / "deepfry-tags"
bench = batch.read(home / "handoff/gpu.json")
state = home / "holdout-v1"
out = Path(__file__).parent / "holdout-v1"
samples = {
    "hk.nano-banana-pro": [7, 12, 37, 96, 260, 350],
    "hk.gpt-image": [5, 57, 166],
    "hk.krea": [8, 118, 340],
}
assert bench["source"] == batch.provenance()
out.mkdir(exist_ok=True)

for view, rounds in samples.items():
    paths, hashes = batch.originals(view)
    batch.check_masters(view, {str(r): hashes[str(r)] for r in rounds})
    item = batch.view_spec(bench["source"], view, hashes, bench["profile"])
    for r in rounds:
        spec = batch.spec_for({"views": {view: item}}, view, r, r)
        batch.save(state / f"{view}-{r:03}.json", spec)
        with Image.open(paths[str(r)]) as source:
            image = source.convert("RGB")
        image.thumbnail((600, 690))
        canvas = Image.new("RGB", (image.width, image.height + 30), "#14171c")
        canvas.paste(image, (0, 30))
        draw = ImageDraw.Draw(canvas)
        draw.text((8, 6), f"{view} R{r:03d} — reference only", font=ImageFont.load_default(size=16), fill="white")
        canvas.save(out / f"{view}-{r:03}-reference.jpg", quality=91)

if "--references-only" not in sys.argv:
    for view, rounds in samples.items():
        for r in rounds:
            path = state / f"{view}-{r:03}.json"
            subprocess.run(
                batch.runner(sys.executable, bench["profile"])
                + ["--view", view, "--batch", str(path), "--checkpoint-dir", str(state / "checkpoints")],
                check=True,
            )
            print(f"HOLDOUT COMPLETE: {view} R{r:03d}", flush=True)
