"""Per-frame measures for the inspector's chart (ST5), written to content/<view>/measures.json.

Each still is read as 8-bit luma (Pillow's "L", ITU-R 601) at 896 x 1200, the native size of frames 01 to 12.
Frames 13 to 50 are 1792 x 2400 and are box-averaged down by exactly 2, so every frame is measured at one scale.
Measures with G_Src "hand" already in the file are kept, after the script's.

    pip install -r analysis/requirements.txt
    python3 analysis/measure.py [--view hk.nano-banana-pro]
"""

import argparse
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image
from skimage.feature import canny
from skimage.measure import shannon_entropy
from skimage.restoration import estimate_sigma

ROOT = Path(__file__).resolve().parent.parent
SIZE = (896, 1200)


def luma(path: Path) -> np.ndarray:
    image = Image.open(path).convert("L")
    if image.size != SIZE:
        image = image.resize(SIZE, Image.Resampling.BOX)
    return np.asarray(image)


def noise(y: np.ndarray) -> float:
    # Donoho's wavelet estimate: the median absolute finest diagonal coefficient over 0.6745, in 8-bit levels.
    return float(estimate_sigma(y.astype(np.float64)))


def edges(y: np.ndarray) -> float:
    return float(canny(y.astype(np.float64) / 255, sigma=2).mean() * 100)


def entropy(y: np.ndarray) -> float:
    return float(shannon_entropy(y))


MEASURES = [
    ("noise", "Noise", "wavelet noise sigma of luma at 896 × 1200, in 8-bit levels", "#12a594", noise),
    ("edges", "Edges", "share of Canny edge pixels (sigma 2) in luma at 896 × 1200, in percent", "#8e4ec6", edges),
    ("entropy", "Entropy", "Shannon entropy of 8-bit luma at 896 × 1200, in bits", "#0090ff", entropy),
]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--view", default="hk.nano-banana-pro")
    args = parser.parse_args()

    view_dir = ROOT / "content" / args.view
    rounds = json.loads((view_dir / "view.json").read_text())["V_Rounds"]
    stills = [ROOT / "stills" / f"{r:02d}.jpeg" for r in range(1, rounds + 1)]
    missing = [str(p.relative_to(ROOT)) for p in stills if not p.exists()]
    if missing:
        raise SystemExit(f"missing stills: {', '.join(missing)}")

    frames = [luma(p) for p in stills]
    out = view_dir / "measures.json"
    hand = [m for m in json.loads(out.read_text())["measures"] if m["G_Src"] == "hand"] if out.exists() else []
    script = [
        {
            "G_Id": g_id,
            "G_Name": name,
            "G_Method": method,
            "G_Src": "script",
            "G_Color": color,
            "G_Values": [round(fn(y), 4) for y in frames],
        }
        for g_id, name, method, color, fn in MEASURES
    ]
    text = json.dumps({"measures": script + hand}, ensure_ascii=False, indent=2)
    # One line per measure's values.
    text = re.sub(r"\[\n\s+([-\d.,\s]+?)\n\s+\]", lambda m: "[" + re.sub(r",\s+", ", ", m.group(1)) + "]", text)
    out.write_text(text + "\n")
    print(f"{out.relative_to(ROOT)}: {', '.join(m['G_Id'] for m in script + hand)} over {rounds} frames")


if __name__ == "__main__":
    main()
