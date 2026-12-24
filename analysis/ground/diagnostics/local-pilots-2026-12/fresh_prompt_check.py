import csv
import sys
from pathlib import Path

import torch
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch
import grounder
from run import CONFIG, LOCK, fetch

out = Path(__file__).parent / "fresh-prompt-check"
out.mkdir(exist_ok=True)
frames = {"hk.nano-banana-pro": [3, 92, 102, 241], "hk.gpt-image": [9, 41], "hk.krea": [14, 220]}
cases = [
    ("neon-light", ["neon light"], ["glowing neon tubing forming a sign", "painted sign", "paper lantern"]),
    ("identity-card", ["identity card"], ["printed hong kong identity card with cardholder portrait and text", "poster", "playing card"]),
    ("british-queen", ["british queen"], ["portrait of queen victoria", "queen elizabeth ii", "cantonese opera performer"]),
]
if "--taxonomy-refresh" in sys.argv:
    from taxonomy import load_taxonomy, prompts_for
    prompts = dict(prompts_for(load_taxonomy()[0]))
    out = out.with_name("taxonomy-refresh-check")
    out.mkdir(exist_ok=True)
    cases = [
        ("tv-screen", ["tv screen"], prompts["tv-screen"]),
        ("fisherman", ["boat-dwelling people"], prompts["fisherman"]),
        ("british-people", ["british people"], prompts["british-people"]),
        ("square", ["square"], ["public pedestrian plaza", "street", "square geometric pattern"]),
        ("escalator", ["escalator"], ["inclined escalator with moving steps and two handrails", "street tram"]),
    ]
if "--three-frame-opportunities" in sys.argv:
    from taxonomy import load_taxonomy, prompts_for
    prompts = dict(prompts_for(load_taxonomy()[0]))
    out = out.with_name("three-frame-opportunities")
    out.mkdir(exist_ok=True)
    frames = {"hk.nano-banana-pro": [7], "hk.gpt-image": [57], "hk.krea": [14]}
    cases = [
        ("tv-screen", prompts["tv-screen"], ["television display inside a television cabinet", "framed picture", "window"]),
        ("square", prompts["square"], ["public pedestrian plaza", "street", "square geometric pattern"]),
        ("minibus", prompts["minibus"], ["front of a hong kong public light minibus", "double deck tram", "taxi"]),
    ]
frame_count = sum(map(len, frames.values()))
sheet = Image.new("RGB", (1080, 385*((frame_count+3)//4)), "#151515")
draw = ImageDraw.Draw(sheet)
anns = []
for view, rounds in frames.items():
    paths, hashes = batch.originals(view)
    batch.check_masters(view, {str(r): hashes[str(r)] for r in rounds})
    for r in rounds:
        with Image.open(paths[str(r)]) as src:
            img = src.convert("RGB")
        n = len(anns)
        thumb = img.copy()
        thumb.thumbnail((265, 348))
        x, y = 270*(n%4), 385*(n//4)
        sheet.paste(thumb, (x, y+20))
        draw.text((x+3,y+3), f"{view} R{r:03}", fill="white")
        anns.append((view,r,img))
sheet.save(out / "originals.jpg", quality=90)
if "--sources" in sys.argv:
    sys.exit(0)
torch.set_num_threads(4)
cfg = batch.read(CONFIG)
lock = batch.read(LOCK)["detector"]
fetch(lock)
processor, detector = grounder.load(lock["repo"], lock["revision"])
detector.to("cuda")
all_rows = []
for key, baseline, rewrite in cases:
    canvas = Image.new("RGB", (1100, 385*((frame_count+1)//2)), "#151515")
    title = ImageDraw.Draw(canvas)
    for n,(view,r,img) in enumerate(anns):
        counts = []
        for col, prompt in enumerate((baseline, rewrite)):
            thumb = img.copy()
            thumb.thumbnail((265,345))
            draw = ImageDraw.Draw(thumb)
            boxes = []
            for hit in grounder.detect(processor, detector, img, prompt, cfg["boxThreshold"],
                                       cfg["textThreshold"], cfg["nmsIou"], cfg["maxTextTokens"]):
                box = grounder.frame_box(hit.box,*img.size)
                if hit.phrase == 0 and box and box["w"]*box["h"] <= cfg["maxBoxArea"]:
                    boxes.append(box)
                    x0,y0 = box["x"]*thumb.width,box["y"]*thumb.height
                    draw.rectangle((x0,y0,x0+box["w"]*thumb.width,y0+box["h"]*thumb.height),outline="#ffff4b",width=2)
            counts.append(len(boxes))
            x,y = 275*((n%2)*2+col),385*(n//2)
            title.text((x+3,y+3),f"{view} R{r:03} {'new' if col else 'old'} ({len(boxes)})",fill="white")
            canvas.paste(thumb,(x,y+20))
        all_rows.append((key,view,r,*counts))
    canvas.save(out / f"{key}.jpg",quality=90)
with (out / "counts.csv").open("w",newline="",encoding="utf-8") as file:
    writer=csv.writer(file)
    writer.writerow(["TagId","View","Round","BaselineProposals","CandidateProposals"])
    writer.writerows(all_rows)
