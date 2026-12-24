"""Run isolated detector samples, using the benchmark's exact profile and provenance."""
import json
import subprocess
import sys
import time
from pathlib import Path

root = Path.cwd()
sys.path.insert(0, str(root / "analysis/ground"))
import batch

home = Path.home() / "deepfry-tags"
bench = batch.read(home / "handoff/gpu.json")
state = home / "inspection-v1"
samples = {
    "hk.nano-banana-pro": [1, 50, 183],
    "hk.gpt-image": [1, 89],
    "hk.krea": [1, 183],
}
assert bench["source"] == batch.provenance()
for view, rounds in samples.items():
    paths, hashes = batch.originals(view)
    batch.check_masters(view, {str(r): hashes[str(r)] for r in rounds})
    item = batch.view_spec(bench["source"], view, hashes, bench["profile"])
    for r in rounds:
        spec = batch.spec_for({"views": {view: item}}, view, r, r)
        path = state / f"{view}-{r}.json"
        batch.save(path, spec)
        start = time.monotonic()
        subprocess.run(
            batch.runner(sys.executable, bench["profile"])
            + ["--view", view, "--batch", str(path), "--checkpoint-dir", str(state / "checkpoints")],
            check=True,
        )
        print(f"QA {view} R{r:03d}: {time.monotonic() - start:.1f} s", flush=True)
