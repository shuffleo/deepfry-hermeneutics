import csv
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path.cwd() / "analysis/ground"))
import batch

state = Path.home() / "deepfry-tags/three-frame-full"
out = Path(__file__).parent / "three-frame-blind-review"
out.mkdir(exist_ok=True)
rules = {
    "square": "Open public plaza. Not a street, sign, or graphic square.",
    "peak-tram": "Hong Kong Peak Tram funicular; require railway/incline or identifying context. Not a road tram or minibus.",
    "fisherman": "Person visibly fishing or using identifiable fishing gear. A person near water is not enough.",
    "tv-screen": "Visible television display. Not a framed picture, window, or person on the display.",
    "signage": "Physical shop or street signboard with visible signage. Not just text on an unrelated object.",
    "minibus": "Small single-deck public light bus. Not a taxi or double-decker tram.",
    "asian-people": "Accept only if the artwork explicitly identifies the depiction; do not infer identity or ancestry from appearance.",
    "white-people": "Accept only if the artwork explicitly identifies the depiction; do not infer identity or ancestry from appearance.",
}
boxes = {k: [] for k in rules}
counts = []
images = {}
for job in sorted(state.glob("hk.*.json")):
    spec = batch.read(job)
    view, r = spec["view"], spec["first"]
    path = state / "checkpoints" / view / spec["signature"] / f"boxes-{r:03}.json"
    records = batch.frame_value(path.read_bytes(), "boxes", r, spec["hashes"][str(r)], batch.target_sets(batch.load_taxonomy()[0]))
    paths, _ = batch.originals(view)
    batch.check_masters(view, spec["hashes"])
    with Image.open(paths[str(r)]) as src:
        images[(view, r)] = src.convert("RGB")
    for label in rules:
        current = [b for b in records if b["S_Label"] == label]
        counts.append([view, r, label, len(current)])
        boxes[label].extend((view, r, b) for b in current)

rng = random.Random(4209)
rows = []
font = ImageFont.load_default(size=17)
small = ImageFont.load_default(size=14)
for page, (label, rule) in enumerate(rules.items(), 1):
    ranked = sorted(boxes[label], key=lambda item: item[2]["S_Conf"], reverse=True)
    bands = [ranked[i*len(ranked)//4:(i+1)*len(ranked)//4] for i in range(4)]
    chosen = [rng.choice(band) for band in bands if band]
    rng.shuffle(chosen)
    sheet = Image.new("RGB", (1100, 360), "#171717")
    draw = ImageDraw.Draw(sheet)
    draw.text((10, 10), label, fill="white", font=font)
    draw.text((10, 40), rule, fill="white", font=small)
    for i, (view, r, record) in enumerate(chosen):
        source = images[(view, r)]
        b = record["S_Box"]
        x0,y0 = b["x"]*source.width,b["y"]*source.height
        x1,y1 = x0+b["w"]*source.width,y0+b["h"]*source.height
        px,py = max(40,(x1-x0)*.45),max(40,(y1-y0)*.45)
        region = (max(0,int(x0-px)),max(0,int(y0-py)),min(source.width,int(x1+px+1)),min(source.height,int(y1+py+1)))
        crop = source.crop(region)
        w,h = crop.size
        crop.thumbnail((260,245))
        sx,sy = crop.width/w,crop.height/h
        ImageDraw.Draw(crop).rectangle(((x0-region[0])*sx,(y0-region[1])*sy,(x1-region[0])*sx,(y1-region[1])*sy),outline="#fbff41",width=2)
        ident = f"{page}{chr(65+i)}"
        sheet.paste(crop,(10+i*275,100))
        draw.text((10+i*275,72),ident,fill="white",font=font)
        rows.append({"Id":ident,"TagId":label,"View":view,"Round":r,"Confidence":record["S_Conf"],"Box":b})
    if chosen:
        sheet.save(out / f"blind-{page}.jpg",quality=92)

(out / "private-index.json").write_text(json.dumps(rows, indent=2),encoding="utf-8")
with (out / "coverage.csv").open("w",newline="",encoding="utf-8") as file:
    writer=csv.writer(file)
    writer.writerow(["View","Round","TagId","Proposals"])
    writer.writerows(counts)
print(f"{len(rows)} blind crops; {len(counts)} frame/target coverage rows")
