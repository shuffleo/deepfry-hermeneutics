"""Import numbered image archives without recompression or overwriting a different master."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
from zipfile import ZipFile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
STILLS = ROOT / "stills"
ORIGINAL = "hk.nano-banana-pro"
MODELS = {
    ORIGINAL: ("Nano Banana", "Google", 1, 51, 365, "jpeg", 56, 75),
    "hk.gpt-image": ("GPT Image", "OpenAI", 2, 1, 177, "png", 3, 4),
    "hk.krea": ("Krea", "Krea", 3, 1, 365, "png", 3, 4)
}
SOURCES = {
    ORIGINAL: "https://drive.google.com/drive/folders/1Nip5v4c0V2_YzNEZ9hLIa5CiuWvxBvZJ",
    "hk.gpt-image": "https://drive.google.com/drive/folders/1Fejc-gHdk4V2btTYbU2ZXn-NSMzQsRF9",
    "hk.krea": "https://drive.google.com/drive/folders/1TSf3XKWAZFHnjXsOHren3NpDEHofiuoe",
}
def read(path):
    return json.loads(path.read_text())
def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()
def import_view(key, archives):
    label, vendor, order, first, last, ext, w, h = MODELS[key]
    if not archives:
        record = CONTENT / key / "import.json"
        if not record.exists():
            raise ValueError(f"Provide archives for {key}")
        frames = read(record)["frames"]
        if [f["round"] for f in frames] != list(range(first,last+1)) or any(
            not (ROOT/f["master"]).is_file() or digest(ROOT/f["master"]) != f["sha256"] for f in frames
        ):
            raise ValueError(f"Missing or changed master in {key}; provide its archive(s)")
        print(f"{key}: existing imported masters verified", flush=True)
        return {"M_Id":key.split(".")[1],"M_Label":label,"M_Vendor":vendor,"M_Order":order}
    dest = STILLS if key == ORIGINAL else STILLS / key
    dest.mkdir(parents=True, exist_ok=True)
    seen = {}
    for path in archives:
        with ZipFile(path) as z:
            for info in z.infolist():
                name = Path(info.filename).name
                if not name.lower().endswith("." + ext):
                    continue
                index = int(Path(name).stem.removeprefix("A-"))
                round_ = index + 1 if key == "hk.gpt-image" else index
                if not first <= round_ <= last:
                    raise ValueError(f"Unexpected frame {name}")
                target = dest / f"{round_:02d}.{ext}"
                # Drive may split a folder into ZIPs with overlapping entries.
                # Duplicate rounds are accepted only if the bytes match.
                tmp = target.with_suffix(f".{ext}.importing")
                with z.open(info) as source, tmp.open("wb") as out:
                    shutil.copyfileobj(source, out)
                with Image.open(tmp) as image:
                    if abs(image.width / image.height / (w/h) - 1) > .005:
                        raise ValueError(f"Wrong aspect ratio: {name} {image.size}")
                    shape = list(image.size)
                    image.verify()
                sha = digest(tmp)
                if round_ in seen and seen[round_]["sha256"] != sha:
                    raise ValueError(f"Conflicting duplicate round {key} {round_}")
                if target.exists():
                    if digest(target) != sha:
                        raise ValueError(f"Refusing to replace different existing master {target}")
                    tmp.unlink()
                else:
                    tmp.rename(target)
                seen[round_] = {"round": round_, "sourceFilename": name, "sha256": sha, "dimensions": shape, "master": str(target.relative_to(ROOT))}
    if sorted(seen) != list(range(first, last+1)):
        raise ValueError(f"Missing rounds {key}: {sorted(set(range(first,last+1))-seen.keys())}")
    folder = CONTENT / key
    original = key == ORIGINAL
    old = read(folder/"frames.json")["frames"] if (folder/"frames.json").exists() else []
    prior_import = read(folder/"import.json") if (folder/"import.json").exists() else None
    # A restoration must never overwrite reviewed content, notes or metrics.
    if prior_import:
        prior_hashes = {f["round"]: f["sha256"] for f in prior_import["frames"]}
        if prior_hashes != {r: f["sha256"] for r, f in seen.items()}:
            raise ValueError(f"Source archive does not match the recorded import: {key}")
    seed = "A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing."
    followup = "Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong"
    frames = old + [
        {"F_Round": r, "F_Prompt": seed if r == 1 else followup}
        for r in range(max(first, len(old)+1), last+1)
    ]
    view = {"V_Key": key,"V_Place": "hk","V_Model": key.split(".")[1],"V_Label": f"Hong Kong · {label}","V_Rounds": last,"V_AspectW": w,"V_AspectH": h,"V_TMs": 3000,"V_MasterExt": ext,"V_ReviewedRounds": 50 if original else 0,"V_AnalysisPending": True}
    if not prior_import:
        write(folder/"view.json", view)
        write(folder/"frames.json", {"frames": frames})
    elif read(folder/"view.json")["V_Rounds"] != last or len(old) != last:
        raise ValueError(f"Existing imported view has inconsistent length: {key}")
    if not original:
        for name, value in {
            "notes.json": {"noteKinds": [],"notes": []},
            "stats.json": {"statLabels": [],"stats": []},
            "tags.json": {"statLabels": [],"stats": [],"run": None,"frameTags": []},
            "measures.json": {"measures": []},
        }.items():
            if not (folder/name).exists(): write(folder/name, value)
    write(folder/"import.json", {"source":label,"sourceFolder":SOURCES[key],"sourceFrameOffset":1 if key=="hk.gpt-image" else 0,"frames": [seen[r] for r in sorted(seen)]})
    print(f"{key}: {len(seen)} imported, {last} total", flush=True)
    return {"M_Id":key.split(".")[1],"M_Label":label,"M_Vendor":vendor,"M_Order":order}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--nano", nargs="+", type=Path)
    p.add_argument("--krea", nargs="+", type=Path)
    p.add_argument("--gpt", nargs="+", type=Path)
    a=p.parse_args()
    models=[import_view(ORIGINAL,a.nano),import_view("hk.gpt-image",a.gpt),import_view("hk.krea",a.krea)]
    registry=read(CONTENT/"registry.json")
    registry["models"]=models
    write(CONTENT/"registry.json",registry)
if __name__=="__main__": main()
