"""Export an offline box inspector and reproducible, stratified QA crops."""
import base64
import io
import json
import random
import sys
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path.cwd()
home = Path.home() / "deepfry-tags"
out = Path(__file__).parent
state = home / "inspection-v1"
if "--three-frame-full" in sys.argv:
    state = home / "three-frame-full"
    out = out / "three-frame-full"
    out.mkdir(exist_ok=True)
names = {"hk.nano-banana-pro": "Nano Banana", "hk.gpt-image": "GPT Image", "hk.krea": "Krea"}
taxonomy = json.loads((root / "content/keyword-taxonomy.json").read_text())
labels = {t["id"]: t["en"] for t in taxonomy["tags"]}
samples = []
tiles = []
rng = random.Random(1224)
font = ImageFont.load_default(size=14)
small = ImageFont.load_default(size=12)


def jpeg(image):
    buf = io.BytesIO()
    image.save(buf, "JPEG", quality=89)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def rect(box, w, h):
    return [box["x"] * w, box["y"] * h, (box["x"] + box["w"]) * w, (box["y"] + box["h"]) * h]


def iou(a, b):
    a, b = rect(a, 1, 1), rect(b, 1, 1)
    shared = max(0, min(a[2], b[2])-max(a[0], b[0])) * max(0, min(a[3], b[3])-max(a[1], b[1]))
    union = (a[2]-a[0])*(a[3]-a[1]) + (b[2]-b[0])*(b[3]-b[1]) - shared
    return shared / union if union else 0


for view, name in names.items():
    register = {r["round"]: r["master"] for r in json.loads((root / "content" / view / "import.json").read_text())["frames"]}
    for spec_path in sorted(state.glob(f"{view}-*.json"), key=lambda p: int(p.stem.rsplit("-", 1)[1])):
        spec = json.loads(spec_path.read_text())
        r = spec["first"]
        namespace = state / "checkpoints" / view / spec["signature"]
        ram = json.loads((namespace / f"ram-{r:03}.json").read_text())
        boxes = json.loads((namespace / f"boxes-{r:03}.json").read_text())
        assert ram["hash"] == boxes["hash"] == spec["hashes"][str(r)]
        image = Image.open(root / register.get(r, f"stills/{r:02d}.jpeg")).convert("RGB")
        title = f"{name} R{r:03}"
        assert all(b["S_Label"] in labels and b["S_At"] == f"R{r:02d}" for b in boxes["value"])
        assert all(0 <= min(b["S_Box"].values()) and max(b["S_Box"].values()) <= 1 for b in boxes["value"])
        ranked = sorted(boxes["value"], key=lambda b: -b["S_Conf"])
        if view == "hk.nano-banana-pro" and r in (1, 50):
            legacy = json.loads((root / "content" / view / "stats.json").read_text())["stats"]
            for label_id in ("tram", "minibus", "taxi", "lantern"):
                old = [b for b in legacy if b["S_At"] == f"R{r:02d}" and b["S_Label"] == label_id]
                new = [b for b in ranked if b["S_Label"] == label_id]
                candidates = sorted(((iou(a["S_Box"], b["S_Box"]), i, j)
                                     for i, a in enumerate(old) for j, b in enumerate(new)), reverse=True)
                seen_old, seen_new = set(), set()
                for overlap, i, j in candidates:
                    if overlap >= 0.5 and i not in seen_old and j not in seen_new:
                        seen_old.add(i)
                        seen_new.add(j)
                print("legacy overlap", title, label_id, "legacy", len(old), "proposals", len(new), "matches", len(seen_old))
        for low, high in ((0.25, 0.35), (0.35, 0.50), (0.50, 1.01)):
            band = [b for b in ranked if low <= b["S_Conf"] < high]
            for b in rng.sample(band, min(2, len(band))):
                x0, y0, x1, y1 = rect(b["S_Box"], *image.size)
                padx, pady = max(20, (x1-x0)*0.35), max(20, (y1-y0)*0.35)
                crop_bounds = (max(0, int(x0-padx)), max(0, int(y0-pady)),
                               min(image.width, int(x1+padx+1)), min(image.height, int(y1+pady+1)))
                crop = image.crop(crop_bounds)
                cw, ch = crop.size
                crop.thumbnail((210, 156))
                sx, sy = crop.width/cw, crop.height/ch
                ImageDraw.Draw(crop).rectangle(((x0-crop_bounds[0])*sx, (y0-crop_bounds[1])*sy,
                                                (x1-crop_bounds[0])*sx, (y1-crop_bounds[1])*sy),
                                               outline="#faff40", width=2)
                tiles.append((crop, title, labels[b["S_Label"]], b["S_Conf"]))
        image.thumbnail((1200, 1200))
        samples.append({"title": title, "image": jpeg(image), "boxes": ranked, "ram": ram["value"]})

sheet = Image.new("RGB", (880, 230 * ((len(tiles)+3)//4)), "#14171c")
draw = ImageDraw.Draw(sheet)
for i, (crop, title, label, score) in enumerate(tiles):
    x, y = (i%4)*220 + 5, (i//4)*230 + 5
    draw.text((x, y), f"{i+1:02d} · {title}", fill="white", font=font)
    sheet.paste(crop, (x, y+23))
    line = label
    if len(line) > 31:
        split = line.rfind(" ", 0, 32)
        if split > 0:
            line = line[:split] + "\n" + line[split+1:]
    draw.multiline_text((x, y+182), f"{line}  {score:.3f}", fill="white", font=small)
sheet.save(out / "tag-qa-crops.jpg", quality=91)
for base in range(0, len(tiles), 12):
    sheet.crop((0, (base//4)*230, 880, min(sheet.height, (base//4+3)*230))).save(out / f"tag-qa-crops-{base//12+1}.jpg", quality=91)
for sample in samples:
    counts = Counter(b["S_Label"] for b in sample["boxes"])
    print(sample["title"], "RAM", [t["name"] for t in sample["ram"]], "DINO", len(sample["boxes"]), "labels", len(counts),
          "top", counts.most_common(5), ">=.5", sum(b["S_Conf"] >= .5 for b in sample["boxes"]))
for i, (_, title, label, score) in enumerate(tiles, 1):
    print(i, title, label, score)

document = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Deepfry Hermeneutics — detector spot check</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:24px;max-width:1260px;font:16px/1.5 system-ui;color:#eee;background:#16181c}
h1{font-size:24px;margin:0}p{margin:8px 0 16px}.controls{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px}
label{display:flex;align-items:center;gap:6px}select,button,input{font:inherit;color:inherit;background:#292d34;border:1px solid #676e79;border-radius:4px;padding:4px}
.layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(240px,1fr);gap:20px}.stage{position:relative;align-self:start}
img{width:100%;display:block}svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
rect{fill:none;stroke:#faff40;stroke-width:2;vector-effect:non-scaling-stroke}rect.active{stroke:#59ffff;stroke-width:4}
#list{max-height:520px;overflow:auto;list-style:none;padding:0;margin:0}#list button{width:100%;text-align:left;margin-bottom:4px}
#list button[aria-pressed=true]{border-color:#59ffff}small{color:#c1c6ce}a{color:#bbd7ff}
@media(max-width:720px){.layout{grid-template-columns:1fr}}
</style>
<h1>Deepfry Hermeneutics — detector spot check</h1>
<p>Seven original stills · locked CUDA run · raw proposals, not reviewed labels. Choose a target or click a result to inspect its location. The confidence filter is for inspection only.</p>
<div class="controls">
<label>Frame <select id="frame"></select></label>
<label>Target <select id="label"></select></label>
<label>Minimum score <select id="score"><option>0.25</option><option>0.35</option><option>0.50</option><option>0.65</option></select></label>
<label><input id="show" type="checkbox" checked> Show boxes</label>
</div>
<div class="layout"><div class="stage"><img id="image" alt=""><svg id="overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"></svg></div>
<div><p id="summary"></p><p id="tags"></p><p id="count" aria-live="polite"></p><ul id="list"></ul></div></div>
<p><a href="tag-qa-crops.jpg">Open the confidence-stratified crop sheet</a></p>
<script>
const {frames, names} = PAYLOAD;
const el = id => document.getElementById(id);
let active = -1;
function options(node, pairs) { node.replaceChildren(...pairs.map(([value, name]) => new Option(name, value))); }
options(el("frame"), frames.map((f,i)=>[i,f.title]));
function load() {
  const f = frames[+el("frame").value];
  const counts = {};
  f.boxes.forEach(b => counts[b.S_Label] = (counts[b.S_Label] ?? 0) + 1);
  options(el("label"), [["", "All targets"], ...Object.keys(counts).sort((a,b)=>names[a].localeCompare(names[b])).map(id=>[id,`${names[id]} (${counts[id]})`])]);
  el("image").src=f.image; el("image").alt=f.title+" original still";
  el("summary").textContent=`Grounding DINO: ${f.boxes.length} proposals across ${Object.keys(counts).length} candidate labels.`;
  el("tags").textContent="RAM++ taxonomy matches: "+(f.ram.map(t=>`${t.name} (${t.score.toFixed(3)})`).join(", ") || "none");
  active=-1; draw();
}
function draw() {
  const boxes=frames[+el("frame").value].boxes.filter(b=>(!el("label").value || b.S_Label===el("label").value) && b.S_Conf>=+el("score").value);
  el("count").textContent=`${boxes.length} proposals match the filters`;
  const rects = [], rows = [];
  boxes.forEach((b,i)=>{
    if(el("show").checked) {
      const rect=document.createElementNS("http://www.w3.org/2000/svg","rect");
      for(const [k,v] of Object.entries({x:b.S_Box.x,y:b.S_Box.y,width:b.S_Box.w,height:b.S_Box.h})) rect.setAttribute(k,v);
      if(i===active) rect.setAttribute("class","active");
      rects.push(rect);
    }
    const row=document.createElement("li"), button=document.createElement("button");
    button.textContent=`${names[b.S_Label]} · ${b.S_Conf.toFixed(3)}`;
    button.setAttribute("aria-pressed",i===active);
    button.onclick=()=>{active=i===active?-1:i;draw();el("list").children[i].firstChild.focus();};
    row.append(button);rows.push(row);
  });
  if(active>=0 && rects[active]) rects.push(rects.splice(active,1)[0]);
  const list=el("list"), scroll=list.scrollTop;
  list.replaceChildren(...rows);list.scrollTop=scroll;
  el("overlay").replaceChildren(...rects);
}
el("frame").onchange=load;
for(const id of ["label","score","show"]) el(id).onchange=()=>{active=-1;draw();};
load();
</script></html>
"""
payload = json.dumps({"frames": samples, "names": labels}, ensure_ascii=True).replace("</", "<\\/")
(out / "tag-qa.html").write_text(document.replace("PAYLOAD", payload), encoding="utf-8")
