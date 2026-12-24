"""Run every current taxonomy target on a three-model diagnostic sample."""
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch

home = Path.home() / "deepfry-tags"
bench = batch.read(home / "handoff/gpu.json")
state = home / "three-frame-full"
samples = {"hk.nano-banana-pro": 7, "hk.gpt-image": 57, "hk.krea": 14}
source = batch.provenance()
assert len(batch.load_taxonomy()[0]) == 131
for view, r in samples.items():
    _, hashes = batch.originals(view)
    batch.check_masters(view, {str(r): hashes[str(r)]})
    item = batch.view_spec(source, view, hashes, bench["profile"])
    job = state / f"{view}-{r}.json"
    batch.save(job, batch.spec_for({"views": {view: item}}, view, r, r))
    subprocess.run(batch.runner(sys.executable, bench["profile"]) + [
        "--view", view, "--batch", str(job), "--checkpoint-dir", str(state / "checkpoints")
    ], check=True)
