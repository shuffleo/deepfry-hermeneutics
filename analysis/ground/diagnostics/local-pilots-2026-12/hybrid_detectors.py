"""Run focused local detectors with the settings fixed by the prior pilot."""
import sys
from pathlib import Path
from types import SimpleNamespace

import torch
from PIL import Image
from torchvision.ops import nms
from transformers import Owlv2ForObjectDetection, Owlv2Processor

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch
import grounder
from run import CONFIG, LOCK, fetch
from taxonomy import prompts_for

out = Path(__file__).parent / "hybrid-pilot"
frames = batch.read(out / "references.json")["frames"]
plans = dict(prompts_for(batch.load_taxonomy()[0]))
views = {"gpt":"hk.gpt-image", "nano":"hk.nano-banana-pro", "krea":"hk.krea"}
cfg = batch.read(CONFIG)
lock = batch.read(LOCK)["detector"]
torch.set_num_threads(4)
fetch(lock)
processor, dino = grounder.load(lock["repo"], lock["revision"])
dino.to("cuda").eval()
repo = "google/owlv2-base-patch16-ensemble"
revision = "cfd3195ba4ea9592eec887ded089f4c08eff231d"
owl = Owlv2ForObjectDetection.from_pretrained(repo, revision=revision, use_safetensors=True).to("cuda").eval()
owl_processor = Owlv2Processor.from_pretrained(repo, revision=revision)
results = {}
for key, labels in frames.items():
    alias, r = key.split("-")
    view, index = views[alias], str(int(r))
    paths, hashes = batch.originals(view)
    batch.check_masters(view,{index:hashes[index]})
    with Image.open(paths[index]) as src:
        image = src.convert("RGB")
    data = {"dino": {}, "owl": {}}
    for label in labels.keys() - {"panel"}:
        hits = grounder.detect(processor,dino,image,plans[label],cfg["boxThreshold"],
                               cfg["textThreshold"],cfg["nmsIou"],cfg["maxTextTokens"])
        data["dino"][label] = [
            {"box":b,"score":float(h.score)} for h in hits if h.phrase == 0
            and (b := grounder.frame_box(h.box,*image.size)) and b["w"]*b["h"] <= cfg["maxBoxArea"]
        ]
    label = "red-sailed-junk"
    inputs = owl_processor(text=[[f"a photo of {p}" for p in plans[label]]],
                           images=image,return_tensors="pt").to("cuda")
    with torch.inference_mode():
        prediction = owl(**inputs)
        decoded = owl_processor.image_processor.post_process_object_detection(
            SimpleNamespace(logits=prediction.logits,pred_boxes=prediction.pred_boxes),
            .30,[(image.height,image.width)])[0]
    keep = decoded["labels"] == 0
    boxes, scores = decoded["boxes"][keep].cpu(), decoded["scores"][keep].cpu()
    data["owl"][label] = [
        {"box":b,"score":float(scores[i])} for i in nms(boxes,scores,.5).tolist()
        if (b := grounder.frame_box(boxes[i].tolist(),*image.size)) and b["w"]*b["h"] <= cfg["maxBoxArea"]
    ]
    results[key] = data
    batch.save(out/"detectors.json",results)
    print(key,{m:{l:len(p) for l,p in v.items()} for m,v in data.items()},flush=True)
