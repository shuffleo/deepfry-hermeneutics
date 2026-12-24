"""Freeze source-only panels, then compare fixed full-frame and tile proposals."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path.cwd()/"analysis/ground"))
import batch

OUT = Path(__file__).parent/"overnight-holdout"
VIEWS = {"nano":("hk.nano-banana-pro",[5,22,61]),"gpt":("hk.gpt-image",[11,27,91]),
         "krea":("hk.krea",[9,46,170])}


def sources():
    OUT.mkdir(exist_ok=True)
    for alias,(view,rounds) in VIEWS.items():
        paths, hashes = batch.originals(view)
        batch.check_masters(view,{str(r):hashes[str(r)] for r in rounds})
        panel = Image.new("RGB",(960,460),"#171717")
        for i,r in enumerate(rounds):
            with Image.open(paths[str(r)]) as src:
                img=src.convert("RGB")
            img.thumbnail((310,430))
            left,top = 5+i*320, 25
            ImageDraw.Draw(panel).text((left,2),f"{alias}-{r:03}",font=ImageFont.load_default(size=17),fill="white")
            panel.paste(img,(left,top))
            print(f"{alias}-{r:03}",[left,top,left+img.width,top+img.height],flush=True)
        panel.save(OUT/f"{alias}.jpg",quality=94)


def compare():
    from collections import Counter, defaultdict
    import torch
    import grounder
    import localization
    import quality
    from run import CONFIG, LOCK, fetch
    from taxonomy import prompts_for

    refs = batch.read(OUT/"references.json")
    cfg = batch.read(CONFIG)
    lock = batch.read(LOCK)["detector"]
    torch.set_num_threads(4)
    fetch(lock)
    processor, detector = grounder.load(lock["repo"],lock["revision"])
    detector.to("cuda")
    plan = dict(prompts_for(batch.load_taxonomy()[0]))
    totals = defaultdict(lambda: {"full":Counter(),"union":Counter()})
    rows = {}
    master_lists = {k:batch.originals(v) for k,(v,_) in VIEWS.items()}
    for key, frame in refs.items():
        alias,index = key.split("-")
        r=str(int(index))
        paths, hashes=master_lists[alias]
        batch.check_masters(VIEWS[alias][0], {r:hashes[r]})
        with Image.open(paths[r]) as source:
            image=source.convert("RGB")
        left,top,right,bottom = frame["panel"]
        rows[key] = {}
        for label,(mode,expected) in frame["labels"].items():
            gold=[{"x":(x-left)/(right-left),"y":(y-top)/(bottom-top),
                   "w":(xx-x)/(right-left),"h":(yy-y)/(bottom-top)} for x,y,xx,yy in expected]
            assert all(map(quality.valid_box,gold)), key
            def detect(source,bounds=None):
                result=[]
                for hit in grounder.detect(processor,detector,source,plan[label],cfg["boxThreshold"],
                                           cfg["textThreshold"],cfg["nmsIou"],cfg["maxTextTokens"]):
                    if hit.phrase!=0:
                        continue
                    b=localization.tile_box(hit.box,bounds,image.size) if bounds else grounder.frame_box(hit.box,*image.size)
                    if b and b["w"]*b["h"]<=cfg["maxBoxArea"]:
                        result.append({"S_Conf":round(hit.score,3),"S_Box":b})
                return result
            full=detect(image)
            extra=[]
            for bounds in localization.tiles(*image.size):
                with image.crop(bounds) as tile:
                    extra.extend(detect(tile,bounds))
            union=localization.add_recoveries(full,extra,cfg["nmsIou"])
            scores={name:quality.measure([r["S_Box"] for r in v],gold,mode,.5)
                    for name,v in {"full":full,"union":union}.items()}
            for name,count in scores.items():
                totals[label][name].update(count)
            rows[key][label]={"status":mode,"reference":gold,"full":full,"union":union,"scores":scores}
        print(key,{label:{n:(s["matched"],s["reference"]) for n,s in data["scores"].items()}
                   for label,data in rows[key].items()},flush=True)
        batch.save(OUT/"results.json",{"byTag":dict(totals),"frames":rows})


if __name__=="__main__":
    (sources if sys.argv[1]=="sources" else compare)()
