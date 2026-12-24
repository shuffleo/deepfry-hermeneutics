"""Score localization and render the same frames with reference and model boxes."""
import json
import re
from collections import Counter
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path(__file__).parent / "hybrid-pilot"
load = lambda name: json.loads((out/name).read_text(encoding="utf-8"))
refs = load("references.json")["frames"]
detectors = load("detectors.json")
labels = {"tram":"#55e8ff","red-sailed-junk":"#ffba55","tv-screen":"#fa7edf"}


def iou(a,b):
    overlap = max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
    return overlap / ((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-overlap)


def corners(row):
    b = row["box"]
    return [b["x"],b["y"],b["x"]+b["w"],b["y"]+b["h"]]


def combine(primary, secondary, threshold=.5):
    result = list(primary)
    for box in secondary:
        if not any(iou(box,p)>=threshold for p in result):
            result.append(box)
    return result


def measure(found, expected, status, threshold=.5):
    pairs = {}
    def assign(p, seen):
        for i,b in enumerate(expected):
            if i in seen or iou(found[p],b)<threshold:
                continue
            seen.add(i)
            if i not in pairs or assign(pairs[i],seen):
                pairs[i] = p
                return True
        return False
    for p in range(len(found)):
        assign(p,set())
    matched = len(pairs)
    return Counter(ref=len(expected), found=len(found), matched=matched,
                   false=len(found)-matched if status=="complete" else 0,
                   unresolved=len(found)-matched if status=="partial" else 0)


assert measure([[0,0,.5,1],[0,0,.5,1]],[[0,0,1,1]],"complete") == Counter(ref=1,found=2,matched=1,false=1)
assert measure([[0,0,.5,1]],[],"partial")["false"]==0
assert len(combine([[0,0,1,1]],[[0,0,.5,1]]))==1

file_names = ("deepfry-qwen-focus","deepfry-qwen-full","deepfry-muse-focus","deepfry-muse-full")
direct = {name:load(f"{name}.json") for name in file_names if (out/f"{name}.json").exists()}
verify = load("deepfry-qwen-verify.json") if (out/"deepfry-qwen-verify.json").exists() else {}
tag_ids = {row["id"] for row in json.loads(Path("content/keyword-taxonomy.json").read_text(encoding="utf-8"))["tags"]}
for name,run in direct.items():
    vocab = set(labels) if name.endswith("-focus") else tag_ids
    for r in run.values():
        r["recovered"] = 0
        if not r["parsed"]:
            continue
        text = re.sub(r"^```(?:json)?\s*|\s*```$","",r["text"].strip(),flags=re.I)
        for item in json.loads(text):
            if not isinstance(item,dict):
                continue
            tag = item.get("label",item.get("id"))
            if not isinstance(tag,str) or tag not in vocab:
                continue
            box = item.get("bbox_2d",item.get("bbox"))
            if (isinstance(box,list) and len(box)==4 and all(type(v) is int and 0<=v<=1000 for v in box)
                and box[0]<box[2] and box[1]<box[3]):
                r["boxes"].setdefault(tag,[]).append([v/1000 for v in box])
                r["recovered"] += 1
summary = {name:{"requests":len(run),"parsed":sum(r["parsed"] for r in run.values()),
                 "validBoxes":sum(len(b) for r in run.values() for b in r["boxes"].values()),
                 "schemaRecovered":sum(r["recovered"] for r in run.values()),
                 "invalid":sum(r["invalid"]-r["recovered"] for r in run.values()),
                 "seconds":round(sum(r["seconds"] for r in run.values()),2)} for name,run in direct.items()}
summary["review"] = Counter()
if (out/"deepfry-qwen-shortlist.json").exists():
    shortlist = load("deepfry-qwen-shortlist.json")
    positive = [(key,label) for key in shortlist for label in labels if refs[key][label][1]]
    summary["shortlist"] = {
        "parsed":sum(r["parsed"] for r in shortlist.values()),
        "requests":len(shortlist),
        "knownPositiveFrameTags":len(positive),
        "coveredFrameTags":sum(label in shortlist[key]["present"] for key,label in positive),
        "missedFrameTags":[[key,label] for key,label in positive if label not in shortlist[key]["present"]],
    }
detail, totals = {}, {}
for key, annotations in refs.items():
    a,b,c,d = annotations["panel"]
    reference = {}
    sources = {"dino":{}, "owl-junk":{}, "detector-union":{}, "owl-first-union":{},
               **{name:{} for name,run in direct.items() if key in run}}
    if "deepfry-qwen-focus" in sources:
        sources["union-plus-direct"] = {}
    if key in verify:
        sources.update({"discard-qwen-reject":{}, "qwen-accept-only":{}})
        if "deepfry-qwen-focus" in sources:
            sources["rescue-cross-pass-agreement"] = {}
            sources["rescue-dino-only-subset"] = {}
    frame_scores = {}
    for label in labels:
        status, gold = annotations[label]
        reference[label] = [[(x-a)/(c-a),(y-b)/(d-b),(xx-a)/(c-a),(yy-b)/(d-b)] for x,y,xx,yy in gold]
        dino = [corners(x) for x in detectors[key]["dino"].get(label,[])]
        owl = [corners(x) for x in detectors[key]["owl"].get(label,[])]
        merged = combine(dino,owl)
        sources["dino"][label],sources["owl-junk"][label],sources["detector-union"][label] = dino,owl,merged
        sources["owl-first-union"][label] = combine(owl,dino)
        for name,run in direct.items():
            if key in run:
                sources[name][label] = run[key]["boxes"].get(label,[])
        if "union-plus-direct" in sources:
            sources["union-plus-direct"][label] = combine(merged,sources["deepfry-qwen-focus"][label])
        if key in verify:
            verdicts = []
            for start,r in enumerate(verify[key][label]):
                summary["review"]["seconds"] += r["seconds"]
                summary["review"]["calls"] += 1
                for i in range(min(4,len(merged)-start*4)):
                    verdicts.append(r["verdicts"].get(f"B{i+1}","unparsed"))
            verdicts.extend(["unreviewed"]*(len(merged)-len(verdicts)))
            summary["review"].update(verdicts)
            for source in ("discard-qwen-reject","qwen-accept-only"):
                allowed = (lambda v:v!="reject") if source=="discard-qwen-reject" else (lambda v:v=="accept")
                sources[source][label] = [box for box,v in zip(merged,verdicts) if allowed(v)]
            if "rescue-cross-pass-agreement" in sources:
                # Exploratory: a direct box corroborates a proposal spatially but never enters final geometry.
                full_frame = sources["deepfry-qwen-focus"][label]
                keep = [v!="reject" or any(iou(box,b)>=.5 for b in full_frame) for box,v in zip(merged,verdicts)]
                sources["rescue-cross-pass-agreement"][label] = [box for box,retain in zip(merged,keep) if retain]
                sources["rescue-dino-only-subset"][label] = [box for box,retain in zip(dino,keep) if retain]

        for method, boxes in sources.items():
            if method == "owl-junk" and label != "red-sailed-junk":
                continue
            count = measure(boxes[label],reference[label],status)
            frame_scores.setdefault(method,{})[label] = count
            if method in ("dino","detector-union") and key in direct.get("deepfry-qwen-full",{}):
                totals.setdefault(method+"-full-subset",{}).setdefault(label,Counter()).update(count)
            if method in ("dino","deepfry-qwen-focus") and key in direct.get("deepfry-muse-focus",{}):
                totals.setdefault(method+"-muse-subset",{}).setdefault(label,Counter()).update(count)
            totals.setdefault(method,{}).setdefault(label,Counter()).update(count)
    detail[key] = {"reference":reference,"boxes":sources,"scores":frame_scores}

(out/"scores.json").write_text(json.dumps({"summary":summary,"totals":totals,"frames":detail},indent=2))
print(json.dumps({"summary":summary,"totals":totals},indent=2))

examples = ("nano-003","krea-065","krea-021")
methods = {"reference":"Reference (partial where noted)","dino":"DINO",
           "detector-union":"DINO + OWLv2 junk","deepfry-qwen-focus":"Qwen direct (3 tags)",
           "discard-qwen-reject":"Union after Qwen rejects"}
canvas = Image.new("RGB",(1275,1045),"#171717")
draw = ImageDraw.Draw(canvas)
font = ImageFont.load_default(size=17)
for i,(label,color) in enumerate(labels.items()):
    draw.text((10+i*245,7),label,fill=color,font=font)
for j, method in enumerate(methods.values()):
    draw.text((10+j*255,36),method,fill="white",font=font)
for i,key in enumerate(examples):
    source = Image.open(out/f"{key}.jpg").convert("RGB")
    source.thumbnail((244,294))
    for j,method in enumerate(methods):
        image = source.copy()
        painter = ImageDraw.Draw(image)
        boxes = detail[key]["reference"] if method=="reference" else detail[key]["boxes"].get(method,{})
        for label,boxes_for_label in boxes.items():
            for x0,y0,x1,y1 in boxes_for_label:
                painter.rectangle((x0*image.width,y0*image.height,x1*image.width,y1*image.height),outline=labels[label],width=2)
        x,y = 10+j*255,63+i*325
        canvas.paste(image,(x,y))
        if j==0:
            draw.text((x,y+299),key,fill="white",font=font)
canvas.save(out/"box-comparison.jpg",quality=92)
