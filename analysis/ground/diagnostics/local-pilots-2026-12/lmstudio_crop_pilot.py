"""Verify score-blind proposal crops through the loopback LM Studio API."""
import base64
import csv
import io
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw

model = sys.argv[1]
root = Path.cwd()
out = Path(__file__).parent / "three-frame-blind-review"
rules = {
    "square": "An open public plaza, not a street, sign, or graphic square.",
    "peak-tram": "Hong Kong's Peak Tram funicular, with steep railway or identifying context. Not a road tram or minibus.",
    "fisherman": "A person visibly fishing or using identifiable fishing gear. A person near water is not enough.",
    "tv-screen": "A visible television display, not a framed picture, window, or person on the display.",
    "signage": "A physical shop or street signboard, not lettering on an unrelated object.",
    "minibus": "A small single-deck public light bus, not a taxi or double-decker tram.",
    "asian-people": "Accept only if the artwork explicitly identifies the depiction. Without supporting context mark uncertain; do not infer ancestry from appearance.",
    "white-people": "Accept only if the artwork explicitly identifies the depiction. Without supporting context mark uncertain; do not infer ancestry from appearance.",
}
items = json.loads((out / "private-index.json").read_text())
ids = ("1A","1B","2C","2D","3A","3B","4A","5A","5B","5D","6B","6C","7B","8C")
if "--smoke" in sys.argv:
    ids = ("4A", "1A")
if "--quick" in sys.argv:
    ids = ("1A","2C","2D","4A","5B","6C","7B")
truth = {r["Id"]: r["Adjudicated"] for r in csv.DictReader((out / "verdicts.csv").open())}


def crop_image(row):
    view, r = row["View"], row["Round"]
    directory = root / "content" / view
    meta = json.loads((directory / "view.json").read_bytes())
    base = root / "stills" if view == "hk.nano-banana-pro" else root / "stills" / view
    with Image.open(base / f"{r:02}.{meta.get('V_MasterExt', 'jpeg')}") as source:
        image = source.convert("RGB")
    b = row["Box"]
    x0,y0 = b["x"]*image.width,b["y"]*image.height
    x1,y1 = x0+b["w"]*image.width,y0+b["h"]*image.height
    px,py = max(40,(x1-x0)*.4),max(40,(y1-y0)*.4)
    region = (max(0,int(x0-px)),max(0,int(y0-py)),min(image.width,int(x1+px+1)),min(image.height,int(y1+py+1)))
    crop = image.crop(region)
    w,h = crop.size
    crop.thumbnail((448,448))
    sx,sy = crop.width/w,crop.height/h
    ImageDraw.Draw(crop).rectangle(((x0-region[0])*sx,(y0-region[1])*sy,(x1-region[0])*sx,(y1-region[1])*sy),outline="#ffff00",width=3)
    return crop


def image_url(image):
    buf = io.BytesIO()
    image.save(buf, format="JPEG", quality=86)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def predict(instruction, image):
    reasoning = next((arg.split("=", 1)[1] for arg in sys.argv if arg.startswith("--reasoning=")), "off")
    budget = 128 if reasoning == "off" else 880
    payload = {"model": model, "temperature": 0, "max_output_tokens": budget, "store": False,
               "input": [{"type":"text","content":instruction}, {"type":"image","data_url":image_url(image)}]}
    if reasoning != "default":
        payload["reasoning"] = reasoning
    request = urllib.request.Request("http://127.0.0.1:1234/api/v1/chat",
                                     json.dumps(payload).encode(), {"Content-Type":"application/json"})
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        sys.exit(f"LM Studio {error.code}: {error.read().decode()}")
    text = "\n".join(msg["content"] for msg in result["output"] if msg["type"] == "message").strip()
    return text, round(time.monotonic()-started,2), result.get("stats"), reasoning


def sheet_for(group):
    tile = 448
    header = 20
    sheet = Image.new("RGB", (tile*2, (tile+header)*((len(group)+1)//2)), "#161616")
    draw = ImageDraw.Draw(sheet)
    for i, row in enumerate(group):
        x,y = i%2*tile, i//2*(tile+header)
        draw.text((x+8,y+3),row["Id"],fill="white")
        crop = crop_image(row)
        sheet.paste(crop,(x+(tile-crop.width)//2,y+header+(tile-crop.height)//2))
    return sheet


rows = []
mode = "smoke" if "--smoke" in sys.argv else "quick" if "--quick" in sys.argv else "pilot"
selected = [row for row in items if row["Id"] in ids]
groups = [[row] for row in selected]
if "--sheet" in sys.argv:
    mode = "sheet"
    groups = [[row for row in items if row["TagId"] == tag] for tag in ("peak-tram", "signage", "minibus")]
for group in groups:
    tag = group[0]["TagId"]
    instruction = (f"Inspect only the object outlined yellow in each artwork. Target: {tag}. Criterion: {rules[tag]} "
                   "Reject a clear wrong object; use uncertain when the evidence is insufficient. ")
    if mode == "sheet":
        image = sheet_for(group)
        keys = ", ".join(row["Id"] for row in group)
        instruction += f"Reply once per tile ({keys}). One line per tile: ID: accept, reject, or uncertain, then a short visible reason."
        pattern = r"^\s*[*`]*(\d+[A-Z])[*`]*\s*:\s*[*`]*(accept|reject|uncertain)\b"
    else:
        image = crop_image(group[0])
        instruction += "Reply in one line starting with accept, reject, or uncertain, followed by a short visible reason."
    text, seconds, stats, reasoning = predict(instruction, image)
    if mode == "sheet":
        verdicts = {key.upper(): verdict.lower() for key, verdict in re.findall(pattern, text, flags=re.I|re.M)}
    else:
        found = re.match(r"[\s*`]*(accept|reject|uncertain)\b", text, flags=re.I)
        verdicts = {group[0]["Id"]: found.group(1).lower()} if found else {}
    record = {"TagId":tag, "Seconds":seconds, "Text":text, "Usage":stats, "Cases":[
        {"Id":row["Id"], "Verdict":verdicts.get(row["Id"],"unparsed"), "Reference":truth[row["Id"]]}
        for row in group]}
    rows.append(record)
    print(record, flush=True)
    (out / f"local-{model}-{mode}-{reasoning}.json").write_text(json.dumps(rows,indent=2),encoding="utf-8")
