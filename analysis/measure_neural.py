"""Compute the two locked neural measures, checkpointing every source frame.

This writes only drift and quality into measures.json, preserving validated
weight-free metrics and never synthesising values. Run with the metrics venv.
"""
import argparse
import hashlib
import json
from pathlib import Path
import torch
from measure import ROOT, WEIGHTS, Lpips, ClipIqa, rgb, sha256, stills_of, weights, write

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--view", required=True)
    p.add_argument("--device", choices=("cpu","cuda"), default="cuda")
    p.add_argument("--checkpoint-dir", type=Path, required=True)
    args = p.parse_args()
    if args.device == "cuda" and not torch.cuda.is_available():
        p.error("CUDA not available; choose a free GPU runtime")
    paths = stills_of(args.view)
    hashes = [sha256(path) for path in paths]
    output = ROOT / "content" / args.view / "measures.json"
    baseline = {g["G_Id"]:g for g in json.loads((ROOT / "analysis/baselines/nano-banana-50/measures.json").read_text())["measures"]}
    signature = hashlib.sha256((sha256(WEIGHTS) + sha256(Path(__file__)) + sha256(Path(__file__).with_name("measure.py")) + torch.__version__ + args.device).encode()).hexdigest()
    root = args.checkpoint_dir / args.view / signature
    root.mkdir(parents=True, exist_ok=True)
    weights()
    ref = rgb(paths[0])
    for key, factory in [("drift", Lpips), ("quality", ClipIqa)]:
        model = factory(args.device)
        vals = []
        for i, (path, digest) in enumerate(zip(paths, hashes), 1):
            filename = root / f"{key}-{i:03}.json"
            cached = json.loads(filename.read_text()) if filename.exists() else {}
            if cached.get("sha256") == digest and cached.get("reference") == hashes[0]:
                value = cached["value"]
            else:
                image = rgb(path)
                value = round(model(ref,image) if key == "drift" else model(image),4)
                tmp = filename.with_suffix(".tmp")
                tmp.write_text(json.dumps({"sha256":digest,"reference":hashes[0],"value":value}))
                tmp.replace(filename)
            vals.append(value)
            if i % 10 == 0 or i == len(paths):
                print(f"{args.view} {key} R{i}/{len(paths)}",flush=True)
        del model
        if args.device == "cuda": torch.cuda.empty_cache()
        if args.view == "hk.nano-banana-pro":
            delta = max(abs(x-y) for x,y in zip(vals[:50],baseline[key]["G_Values"]))
            print(f"Original pilot {key} max absolute delta {delta:.5f}",flush=True)
            if delta > .002:
                raise RuntimeError("Neural reference mismatch; inspect device/weights before committing")
        rows = [g for g in json.loads(output.read_text())["measures"] if g["G_Id"] != key]
        row = {k:v for k,v in baseline[key].items() if k != "G_Through"}
        row["G_Values"] = vals
        row["G_Method"] += f" (locked weights, {args.device} inference)"
        rows.append(row)
        temp = output.with_suffix(".tmp")
        temp.write_text(json.dumps({"measures":rows},ensure_ascii=False,indent=2)+"\n")
        temp.replace(output)
if __name__ == "__main__": main()
