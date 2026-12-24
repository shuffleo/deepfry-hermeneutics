"""Verify the integrated candidate uses the tested prompts and a fresh namespace."""
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch

home = Path.home() / "deepfry-tags"
old_state = home / "holdout-v1"
state = home / "candidate-smoke-v1"
key = "hk.gpt-image-005"
baseline = batch.read(old_state / f"{key}.json")
bench = batch.read(home / "handoff/gpu.json")
tested = batch.read(Path(__file__).parent / "holdout-v1/variants.json")[key]
view, r = baseline["view"], baseline["first"]
paths, hashes = batch.originals(view)
batch.check_masters(view, {str(r): hashes[str(r)]})
view_item = batch.view_spec(batch.provenance(), view, hashes, bench["profile"])
spec = batch.spec_for({"views": {view: view_item}}, view, r, r)
assert spec["signature"] != baseline["signature"]
job = state / "job.json"
batch.save(job, spec)
subprocess.run(batch.runner(sys.executable, bench["profile"]) + [
    "--view", view, "--batch", str(job), "--checkpoint-dir", str(state / "checkpoints")
], check=True)
paths = [
    old_state / "checkpoints" / view / baseline["signature"],
    state / "checkpoints" / view / spec["signature"],
]
before, after = [batch.read(p / f"ram-{r:03d}.json") for p in paths]
assert [(t["name"], round(t["score"], 3)) for t in before["value"]] == [
    (t["name"], round(t["score"], 3)) for t in after["value"]
]
taxonomy, _ = batch.load_taxonomy()
sets = batch.target_sets(taxonomy)
boxes = batch.frame_value((paths[1] / f"boxes-{r:03d}.json").read_bytes(),
                          "boxes", r, hashes[str(r)], sets)
for label in ("tram", "red-sailed-junk"):
    actual = [b["S_Box"] for b in boxes if b["S_Label"] == label]
    assert actual == tested[label], (label, actual, tested[label])
print("Candidate smoke passed: same RAM++ tags, both pilot box results reproduced, separate checkpoint namespace.")
