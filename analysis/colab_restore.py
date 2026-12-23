"""Restore source masters from a mounted Drive using recorded hashes.
Use the packaged repo for Nano Banana R01-365, and the original shared
GPT/Krea folders (or all bulk ZIP files via import_drive_archives.py).
"""
import argparse, hashlib, json, shutil
from pathlib import Path

def sha256(p):
    digest = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def restore(root, folders):
    for key, folder in folders.items():
        register = json.loads((root / "content" / key / "import.json").read_text())
        files = {}
        if folder:
            for source in folder.rglob("*"):
                if source.is_file(): files.setdefault(source.name.lower(), []).append(source)
        for row in register["frames"]:
            destination = root / row["master"]
            if destination.exists() and sha256(destination)==row["sha256"]: continue
            options = files.get(row["sourceFilename"].lower(), [])
            source = next((p for p in options if sha256(p)==row["sha256"]),None)
            if source is None: raise FileNotFoundError(f"Missing or altered original {row['sourceFilename']} for {key} round {row['round']}")
            destination.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(source,destination)
        print(f"{key}: {len(register['frames'])} registered source images verified",flush=True)
    # Validate the original 50 files too, against the exact original reviewed hashes.
    baseline=json.loads((root/"content/hk.nano-banana-pro/tags.json").read_text())
    for row in baseline["frameTags"][:50]:
        path=root/"stills"/f"{int(row['E_At'][1:]):02d}.jpeg"
        if sha256(path)!=row["E_Hash"]: raise RuntimeError(f"Original pilot source mismatch: {path}")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,required=True)
    p.add_argument("--gpt",type=Path);p.add_argument("--krea",type=Path);p.add_argument("--nano",type=Path)
    a=p.parse_args()
    restore(a.root,{"hk.nano-banana-pro":a.nano,"hk.gpt-image":a.gpt,"hk.krea":a.krea})
