"""Restore source masters from a mounted Drive using recorded hashes.
Use the packaged repo for Nano Banana R01-365, and the original shared
GPT/Krea folders (or all bulk ZIP files via import_drive_archives.py).
"""
import argparse, hashlib, json, os, shutil, subprocess, tempfile
from pathlib import Path

PILOT_REF = "9c48ba504e9c3a2d180e9b761cae756954f01e6c"  # last tree before originals left Git

def sha256(p):
    digest = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def pilot_frames(root):
    baseline = json.loads((root / "content/hk.nano-banana-pro/tags.json").read_text())
    return [(f"stills/{int(row['E_At'][1:]):02d}.jpeg", row["E_Hash"]) for row in baseline["frameTags"][:50]]


def restore_pilot(root):
    for relative, expected in pilot_frames(root):
        destination = root / relative
        if destination.exists():
            if sha256(destination) != expected:
                raise ValueError(f"Refusing to overwrite altered original: {destination}")
            continue
        data = subprocess.check_output(["git", "show", f"{PILOT_REF}:{relative}"], cwd=root)
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(f"Historical master does not match the reviewed hash: {relative}")
        destination.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=destination.parent, prefix=".pilot-") as directory:
            staged = Path(directory) / destination.name
            staged.write_bytes(data)
            os.link(staged, destination)  # Atomic, and cannot overwrite a concurrently restored original.
    print("Nano Banana: 50 pilot originals verified", flush=True)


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
    for relative, expected in pilot_frames(root):
        path = root / relative
        if sha256(path) != expected:
            raise RuntimeError(f"Original pilot source mismatch: {path}")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,required=True)
    p.add_argument("--gpt",type=Path);p.add_argument("--krea",type=Path);p.add_argument("--nano",type=Path)
    p.add_argument("--restore-pilot-only", action="store_true", help="Restore missing Nano Banana R01–50 from Git history")
    a=p.parse_args()
    if a.restore_pilot_only:
        restore_pilot(a.root)
    else:
        restore(a.root,{"hk.nano-banana-pro":a.nano,"hk.gpt-image":a.gpt,"hk.krea":a.krea})
