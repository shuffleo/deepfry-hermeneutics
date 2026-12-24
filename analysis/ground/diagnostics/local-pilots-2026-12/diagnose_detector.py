"""Compare exact same inputs and detector on CPU and CUDA; trial wording on CUDA."""
import json
import sys
from pathlib import Path

import torch
from PIL import Image

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import grounder
from run import CONFIG, LOCK, fetch
from taxonomy import ROOT, load_taxonomy, masters_for, prompts_for

torch.set_num_threads(4)
cfg = json.loads(CONFIG.read_text())
locked = json.loads(LOCK.read_text())["detector"]
fetch(locked)
proc, model = grounder.load(locked["repo"], locked["revision"])
prompts = dict(prompts_for(load_taxonomy()[0]))
cases = [
    ("hk.nano-banana-pro", 1, "tram"), ("hk.nano-banana-pro", 1, "red-sailed-junk"),
    ("hk.nano-banana-pro", 183, "red-sailed-junk"), ("hk.gpt-image", 89, "square"),
    ("hk.gpt-image", 89, "british-governor"), ("hk.krea", 183, "ceiling"),
]
variants = {
    "tram": [["double-decker streetcar on rails", "minibus", "bus"]],
    "red-sailed-junk": [
        ["traditional chinese junk boat with red sails"],
        ["traditional chinese junk boat with red sails", "red taxi", "car"],
    ],
    "square": [["public plaza"], ["open pedestrian plaza", "square graphic"]],
    "british-governor": [["portrait of a british colonial governor", "cantonese opera performer"]],
    "ceiling": [["indoor ceiling", "outdoor sky"]],
}


def detect(view, round_, phrases):
    metadata = json.loads((ROOT / "content" / view / "view.json").read_text())
    extension = metadata.get("V_MasterExt", "jpeg")
    with Image.open(masters_for(ROOT, view) / f"{round_:02d}.{extension}") as source:
        image = source.convert("RGB")
    boxes = []
    for row in grounder.detect(proc, model, image, phrases, cfg["boxThreshold"], cfg["textThreshold"],
                               cfg["nmsIou"], cfg["maxTextTokens"]):
        x = grounder.frame_box(row.box, *image.size)
        if row.phrase == 0 and x and x["w"] * x["h"] <= cfg["maxBoxArea"]:
            boxes.append([row.score, x])
    return sorted(boxes, key=lambda x: -x[0])


def similarity(a, b):
    w = max(0, min(a["x"]+a["w"], b["x"]+b["w"])-max(a["x"], b["x"]))
    h = max(0, min(a["y"]+a["h"], b["y"]+b["h"])-max(a["y"], b["y"]))
    return w*h / (a["w"]*a["h"] + b["w"]*b["h"] - w*h)


results = []
model.to("cuda")
for view, r, label in cases:
    old = detect(view, r, prompts[label])
    trials = [{"prompt": p, "detections": detect(view, r, p)} for p in variants[label]]
    results.append({"view": view, "round": r, "label": label, "cuda": old, "trials": trials})
model.to("cpu")
for row in results:
    cpu = detect(row["view"], row["round"], prompts[row["label"]])
    row["cpu"] = cpu
    gpu = row["cuda"]
    pairs = sorted(((similarity(a[1], b[1]), i, j)
                    for i, a in enumerate(cpu) for j, b in enumerate(gpu)), reverse=True)
    m_cpu, m_gpu, ious, deltas = set(), set(), [], []
    for iou, i, j in pairs:
        if iou >= .5 and i not in m_cpu and j not in m_gpu:
            m_cpu.add(i)
            m_gpu.add(j)
            ious.append(iou)
            deltas.append(abs(cpu[i][0] - gpu[j][0]))
    row["parity"] = {"matches": len(ious), "minIou": min(ious, default=None), "maxScoreDelta": max(deltas, default=None)}
    for trial in row["trials"]:
        trial["oldBoxesRetainedAtIoU50"] = sum(any(similarity(a[1], b[1]) >= .5 for b in trial["detections"]) for a in gpu)
    print(row["view"], row["round"], row["label"], "CPU/CUDA", len(cpu), len(gpu), row["parity"],
          "variants (count, overlapping old)", [(len(t["detections"]), t["oldBoxesRetainedAtIoU50"]) for t in row["trials"]], flush=True)

Path(__file__).with_name("gpu-cpu-diagnosis.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
