"""Local, pinned OWLv2 challenger on the existing annotated holdout."""
import json
import os
import sys
import time
from pathlib import Path
from types import SimpleNamespace

import torch
from PIL import Image
from torchvision.ops import nms
from transformers import Owlv2ForObjectDetection, Owlv2Processor

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch
from grounder import frame_box
from taxonomy import prompts_for

repo = "google/owlv2-base-patch16-ensemble"
revision = "cfd3195ba4ea9592eec887ded089f4c08eff231d"
out = Path(__file__).parent
torch.set_num_threads(4)
device = os.getenv("OWL_DEVICE", "cuda")
model = Owlv2ForObjectDetection.from_pretrained(repo, revision=revision, use_safetensors=True).eval()
processor = Owlv2Processor.from_pretrained(repo, revision=revision)
if "--fetch-only" in sys.argv:
    sys.exit(0)
model.to(device)
holdout = out / "holdout-v1"
references = batch.read(holdout / "results.json")
plans = dict(prompts_for(batch.load_taxonomy()[0]))
targets = set(references["variants"])
thresholds = (.10, .20, .30)


def iou(a, b):
    a = [a["x"],a["y"],a["x"]+a["w"],a["y"]+a["h"]]
    area = max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
    return area/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-area)


def counts(boxes, gold, mode):
    used = {}

    def assign(p, seen):
        for i,b in enumerate(gold):
            if i in seen or iou(boxes[p],b) < .5:
                continue
            seen.add(i)
            if i not in used or assign(used[i],seen):
                used[i]=p
                return True
        return False

    matched = sum(assign(p,set()) for p in range(len(boxes)))
    return {"match":matched,"references":len(gold),"false":len(boxes)-matched if mode=="complete" else 0,
            "unresolved":len(boxes)-matched if mode=="partial" else 0}


summary = {label:{s:{"match":0,"references":0,"false":0,"unresolved":0}
                  for s in ("DINO","OWL.10","OWL.20","OWL.30")} for label in sorted(targets)}
output = {}
for key, item in references["frames"].items():
    view, index = key.rsplit("-",1)
    paths, hashes = batch.originals(view)
    r = str(int(index))
    batch.check_masters(view,{r:hashes[r]})
    with Image.open(paths[r]) as src:
        image=src.convert("RGB")
    keys = list(plans) if key in {"hk.nano-banana-pro-007","hk.gpt-image-057","hk.krea-340"} else sorted(targets)
    phrases = list(dict.fromkeys(t for k in keys for t in plans[k]))
    inputs = processor(text=[[f"a photo of {p}" for p in phrases]],images=image,return_tensors="pt").to(device)
    started = time.monotonic()
    with torch.inference_mode():
        result = model(**inputs)
        if device == "cuda":
            torch.cuda.synchronize()
    decoded = {}
    for label in keys:
        slots = [phrases.index(p) for p in plans[label]]
        logits = result.logits[:,:,slots]
        decoded_query = processor.image_processor.post_process_object_detection(
            SimpleNamespace(logits=logits,pred_boxes=result.pred_boxes), .10, [(image.height,image.width)]
        )[0]
        selected = decoded_query["labels"]==0
        scores, boxes = decoded_query["scores"][selected].cpu(),decoded_query["boxes"][selected].cpu()
        proposed = []
        for i in nms(boxes,scores,.5).tolist():
            box=frame_box(tuple(boxes[i].tolist()),image.width,image.height)
            if box and box["w"]*box["h"]<=.5:
                proposed.append({"score":scores[i].item(),"box":box})
        decoded[label]=proposed
        if label not in targets:
            continue
        case=item["labels"][label]
        if case["referenceStatus"]=="uncertain":
            continue
        gold,mode=case["reference"],case["referenceStatus"]
        dino=case["candidate"] if label!="square" else case["baseline"]
        outcomes={"DINO":counts(dino,gold,mode)}
        outcomes.update({f"OWL{t:.2f}" .replace("0.","."):counts([p["box"] for p in proposed if p["score"]>=t],gold,mode)
                         for t in thresholds})
        for name,val in outcomes.items():
            for metric,num in val.items():
                summary[label][name][metric]+=num
    output[key]={"targets":len(keys),"seconds":round(time.monotonic()-started,3),"proposals":decoded}
    print(key,len(keys),output[key]["seconds"],"s",flush=True)
    batch.save(out/"owlv2-local-pilot.json",{"model":repo,"revision":revision,"totals":summary,"frames":output})
print(json.dumps(summary,indent=2))
