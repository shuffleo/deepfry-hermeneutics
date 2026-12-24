"""Compare direct full-image localization and score-blind proposal verification."""
import base64
import io
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

out = Path(__file__).parent / "hybrid-pilot"
taxonomy = json.loads(Path("content/keyword-taxonomy.json").read_text(encoding="utf-8"))["tags"]
refs = json.loads((out/"references.json").read_text())["frames"]
focus = {"tram": "Hong Kong double-decker streetcar, not a minibus or bus",
         "red-sailed-junk": "traditional Chinese junk boat with visible red sail and hull",
         "tv-screen": "active television display, not a painting or window; outline the display only"}
model, reasoning, mode = sys.argv[1:4]


def ask(prompt, image, budget):
    buf = io.BytesIO()
    image.save(buf,format="JPEG",quality=92)
    url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    body = {"model":model,"store":False,"temperature":0,"reasoning":reasoning,"max_output_tokens":budget,
            "input":[{"type":"text","content":prompt},{"type":"image","data_url":url}]}
    request = urllib.request.Request("http://127.0.0.1:1234/api/v1/chat",json.dumps(body).encode(),
                                     {"Content-Type":"application/json"})
    t = time.monotonic()
    with urllib.request.urlopen(request,timeout=240) as response:
        result = json.load(response)
    return {"text":"\n".join(x["content"] for x in result["output"] if x["type"]=="message"),
            "seconds":round(time.monotonic()-t,2),"stats":result["stats"]}


def corners(box):
    return [box["x"],box["y"],box["x"]+box["w"],box["y"]+box["h"]]


def overlap(a,b):
    shared = max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
    return shared / ((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-shared)


def union(frame,label):
    result = list(frame["dino"].get(label,[]))
    for owl in frame["owl"].get(label,[]):
        if not any(overlap(corners(owl["box"]),corners(x["box"]))>=.5 for x in result):
            result.append(owl)
    return result


def sheet(image, entries):
    panel = Image.new("RGB",(840,420*((len(entries)+1)//2)), "#161616")
    font = ImageFont.load_default(size=20)
    draw = ImageDraw.Draw(panel)
    for i, box in enumerate(entries):
        x0,y0,x1,y1 = corners(box["box"])
        x0,x1,y0,y1 = x0*image.width,x1*image.width,y0*image.height,y1*image.height
        dx,dy = max(32,(x1-x0)*.4),max(32,(y1-y0)*.4)
        region = (max(0,int(x0-dx)),max(0,int(y0-dy)),min(image.width,int(x1+dx+1)),min(image.height,int(y1+dy+1)))
        crop = image.crop(region)
        w,h = crop.size
        crop.thumbnail((402,380))
        sx,sy = crop.width/w,crop.height/h
        ImageDraw.Draw(crop).rectangle(((x0-region[0])*sx,(y0-region[1])*sy,(x1-region[0])*sx,(y1-region[1])*sy),
                                       outline="yellow",width=3)
        x,y = i%2*420,i//2*420
        draw.text((x+8,y+3),f"B{i+1}",font=font,fill="white")
        panel.paste(crop,(x+(420-crop.width)//2,y+30+(380-crop.height)//2))
    return panel


results = {}
for key in refs:
    if "--one" in sys.argv and key != "gpt-014":
        continue
    if "--small" in sys.argv and key not in {"nano-003","gpt-014","krea-021"}:
        continue
    image = Image.open(out/f"{key}.jpg").convert("RGB")
    if mode == "verify":
        frame = json.loads((out/"detectors.json").read_text())[key]
        results[key] = {}
        for label in focus:
            entries = union(frame,label)
            runs = []
            # Keep all proposals in the reported union. Unreviewed extras are retained as uncertain.
            for start in range(0,min(len(entries),8),4):
                group = entries[start:start+4]
                panel = sheet(image,group)
                response = ask(f"Inspect only the yellow box in each tile. Target: {focus[label]}. "
                               "Give one line per tile in format B1: accept | reject | uncertain. Use actual tile IDs. "
                               "Accept only if the target is clear and the box tightly encloses it. "
                               "Reject clear mismatches; mark tiny, partial, or ambiguous crops uncertain.",panel,196)
                matches = re.findall(r"(?im)^\s*[*`]*(B[1-4])[*`]*\s*:\s*[*`]*(accept|reject|uncertain)\b",response["text"])
                response["verdicts"] = {name.upper():verdict.lower() for name,verdict in matches}
                runs.append(response)
            results[key][label] = runs
    else:
        if mode in {"full","shortlist"} and key not in {"nano-003","gpt-014","krea-021"}:
            continue
        vocab = focus if mode == "focus" else {row["id"]:row["en"] for row in taxonomy}
        if mode in {"full","shortlist"}:
            vocab.update(focus)
        prompt = (
            "Localize clearly visible individual objects in this Hong Kong artwork using the allowed taxonomy below. "
            "Include clear pictorial depictions. Do not infer identities or ancestry from appearance. "
            "Skip ambiguous objects and do not invent labels or boxes. Give one tight box per instance. "
            "Coordinates are integer [left,top,right,bottom], each 0–1000 relative to the original displayed artwork "
            "(not pixel coordinates and not a padded image). Return ONLY a JSON array, "
            'for example [["allowed-id",[120,200,300,600]]], or [] if none.\n'
            + "\n".join(f"{key}: {value}" for key,value in vocab.items())
        )
        if mode == "shortlist":
            prompt = ("Which of the allowed tags are clearly present in this artwork? "
                      "Check the whole list, return only a JSON array of unique exact IDs. "
                      "No boxes or prose. Skip ambiguous labels and never infer identity or ancestry from appearance.\n"
                      + "\n".join(f"{key}: {value}" for key,value in vocab.items()))
        answer = ask(prompt,image,(1000 if mode=="full" else 450)+(650 if reasoning!="off" else 0))
        text = re.sub(r"^```(?:json)?\s*|\s*```$","",answer["text"].strip(),flags=re.I)
        try:
            items = json.loads(text)
            if not isinstance(items,list):
                raise ValueError("not a JSON list")
            answer["parsed"] = True
        except ValueError:
            items = []
            answer["parsed"] = False
        if mode == "shortlist":
            answer["present"] = sorted({item for item in items if isinstance(item,str) and item in vocab})
            answer["invalid"] = len(items)-len(answer["present"])
            results[key] = answer
            print(key,mode,flush=True)
            (out/f"{model}-{mode}.json").write_text(json.dumps(results,indent=2),encoding="utf-8")
            continue
        found = {}
        invalid = 0
        for item in items:
            if (not isinstance(item,list) or len(item)!=2 or not isinstance(item[0],str)
                or item[0] not in vocab or not isinstance(item[1],list) or len(item[1])!=4
                or not all(type(v) is int and 0<=v<=1000 for v in item[1])
                or item[1][0]>=item[1][2] or item[1][1]>=item[1][3]):
                invalid += 1
                continue
            found.setdefault(item[0],[]).append([v/1000 for v in item[1]])
        results[key] = {**answer,"boxes":found,"invalid":invalid}
    print(key,mode,flush=True)
    (out/f"{model}-{mode}.json").write_text(json.dumps(results,indent=2),encoding="utf-8")
