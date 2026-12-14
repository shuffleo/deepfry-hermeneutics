"""Per-frame metrics for the analyzer's screen, written to content/<view>/measures.json.

The six panel metrics follow the formulas in Leo's Figma annotations: Colorfulness, Color Harmony and COLOR Entropy on
COLOR; Drift, Similarity and Visual Quality on DECAY. Six more from the artistic narrative are stored beside them.
Their labels, tabs and hover-card text live in content/metrics.json.

Every still is read as sRGB at 896 x 1200, the native size of frames 01 to 12. Frames 13 to 50 are 1792 x 2400 and are
box-averaged down by exactly 2, so every frame is measured at one scale. Measures with G_Src "hand" already in the file
are kept, after the script's.

    analysis/.venv/bin/python analysis/measure.py [--view hk.nano-banana-pro]
    analysis/.venv/bin/python analysis/measure.py --check-narrative
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import lpips
import numpy as np
import piq
import torch
from PIL import Image
from skimage.color import rgb2gray, rgb2hsv, rgb2lab
from skimage.metrics import structural_similarity
from skimage.restoration import estimate_sigma

ROOT = Path(__file__).resolve().parent.parent
WEIGHTS = Path(__file__).resolve().parent / "weights.lock.json"
SIZE = (896, 1200)
NARRATIVE_SIZE = (448, 600)
# Where each view's JPEG masters live, as in scripts/media/content.ts.
MASTERS = {"hk.nano-banana-pro": ROOT / "stills"}


# ---------- reading ----------


def rgb(path: Path, size: tuple[int, int] = SIZE) -> np.ndarray:
    """8-bit sRGB, H x W x 3, box-averaged to size."""
    image = Image.open(path).convert("RGB")
    if image.size != size:
        image = image.resize(size, Image.Resampling.BOX)
    return np.asarray(image)


def luma8(path: Path, size: tuple[int, int] = SIZE) -> np.ndarray:
    """Pillow's 8-bit "L" luma (ITU-R 601), box-averaged to size, as main's noise measure read it."""
    image = Image.open(path).convert("L")
    if image.size != size:
        image = image.resize(size, Image.Resampling.BOX)
    return np.asarray(image)


def gray(image: np.ndarray) -> np.ndarray:
    """Luma on 0..1 from skimage's rgb2gray (Rec. 709 weights on the encoded values)."""
    return rgb2gray(image)


# ---------- COLOR ----------


def colorfulness(image: np.ndarray) -> float:
    """Hasler and Suesstrunk 2003: M = sqrt(sd_rg^2 + sd_yb^2) + 0.3 sqrt(mu_rg^2 + mu_yb^2) on 0..255."""
    r, g, b = (image[..., i].astype(np.float64) for i in range(3))
    rg = r - g
    yb = 0.5 * (r + g) - b
    return float(np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean()))


# Matsuda's hue templates as Cohen-Or et al. 2006 draw them: (centre, width) of each sector in degrees.
TEMPLATES: dict[str, list[tuple[float, float]]] = {
    "i": [(0.0, 18.0)],
    "V": [(0.0, 93.6)],
    "L": [(0.0, 18.0), (90.0, 79.2)],
    "I": [(0.0, 18.0), (180.0, 18.0)],
    "T": [(0.0, 180.0)],
    "Y": [(0.0, 93.6), (180.0, 18.0)],
    "X": [(0.0, 93.6), (180.0, 93.6)],
}
BIN_CENTRES = np.arange(360) + 0.5


def arc(a: np.ndarray, b: float) -> np.ndarray:
    d = np.abs(a - b) % 360
    return np.minimum(d, 360 - d)


def template_distance(name: str) -> np.ndarray:
    """Arc distance from each hue bin's centre to the nearest border of the template at alpha = 0, 0 inside it."""
    return np.min([np.maximum(arc(BIN_CENTRES, c) - w / 2, 0.0) for c, w in TEMPLATES[name]], axis=0)


DISTANCES = {name: template_distance(name) for name in TEMPLATES}
# ROLLS[a][k] = (k - a) mod 360: the template turned by a degrees, read at bin k.
ROLLS = (np.arange(360)[None, :] - np.arange(360)[:, None]) % 360


def hue_histogram(image: np.ndarray) -> np.ndarray:
    """Saturation-weighted 360-bin HSV hue histogram."""
    hsv = rgb2hsv(image)
    bins = np.minimum((hsv[..., 0] * 360).astype(np.int64), 359)
    return np.bincount(bins.ravel(), weights=hsv[..., 1].ravel(), minlength=360)


def harmony_of(hist: np.ndarray) -> tuple[float, str]:
    """1 - min over templates m and turns alpha of F(m, alpha) / (90 deg x sum S), with the winning template.

    F(m, alpha) = sum over pixels of the arc distance from the pixel's hue to the nearest border of m turned by alpha,
    times its saturation (Cohen-Or et al. 2006, eq. 1), on the histogram with alpha in 1 degree steps. Template T
    bounds every distance by 90 degrees, so the result stays in 0..1.
    """
    total = hist.sum()
    if total <= 0:
        return 1.0, "i"
    best, fit = np.inf, "i"
    for name, dist in DISTANCES.items():
        f = (dist[ROLLS] @ hist).min()
        if f < best - 1e-9:
            best, fit = f, name
    return float(1 - best / (90 * total)), fit


def harmony(image: np.ndarray) -> tuple[float, str]:
    return harmony_of(hue_histogram(image))


def color_entropy(image: np.ndarray) -> float:
    """Shannon entropy in bits of the 8 x 8 x 8 RGB histogram, 512 bins."""
    q = image.astype(np.int64) >> 5
    counts = np.bincount((q[..., 0] * 64 + q[..., 1] * 8 + q[..., 2]).ravel(), minlength=512)
    p = counts[counts > 0] / counts.sum()
    return float(-(p * np.log2(p)).sum())


# ---------- DECAY ----------


def ssim(a: np.ndarray, b: np.ndarray) -> float:
    """SSIM (Wang et al. 2004) on 0..1 luma with the paper's Gaussian window, sigma 1.5, K1 0.01, K2 0.03."""
    return float(
        structural_similarity(
            a, b, gaussian_weights=True, sigma=1.5, use_sample_covariance=False, data_range=1.0, K1=0.01, K2=0.03
        )
    )


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def weights(lock: Path = WEIGHTS) -> None:
    """Puts every locked weight file where piq, torchvision and lpips look for it, and checks its size and sha256.

    piq checks nothing it downloads, so this runs before LPIPS and CLIP-IQA load and stops on a mismatch.
    """
    roots = {
        "clip": Path.home() / ".cache" / "clip",
        "torch-hub": Path(torch.hub.get_dir()) / "checkpoints",
        "lpips": Path(lpips.__file__).parent / "weights" / "v0.1",
    }
    for f in json.loads(lock.read_text())["files"]:
        path = roots[f["root"]] / f["name"]
        if not path.exists():
            if "url" not in f:
                raise SystemExit(f"{path} is missing; reinstall analysis/requirements.txt")
            path.parent.mkdir(parents=True, exist_ok=True)
            urllib.request.urlretrieve(f["url"], path)
        if path.stat().st_size != f["size"] or sha256(path) != f["sha256"]:
            raise SystemExit(f"{path}: size or sha256 differs from {lock.name}")


class Lpips:
    """LPIPS (Zhang et al. 2018), AlexNet, v0.1 linear weights, on frames scaled to -1..1."""

    def __init__(self) -> None:
        self.model = lpips.LPIPS(net="alex", version="0.1", verbose=False).eval()

    def tensor(self, image: np.ndarray) -> torch.Tensor:
        t = torch.from_numpy(np.ascontiguousarray(image)).permute(2, 0, 1).float()
        return (t / 127.5 - 1).unsqueeze(0)

    def __call__(self, a: np.ndarray, b: np.ndarray) -> float:
        with torch.no_grad():
            return float(self.model(self.tensor(a), self.tensor(b)).item())


class ClipIqa:
    """CLIP-IQA (Wang, Chan and Loy 2023): softmax of the image's cosine similarity to "Good photo." and "Bad photo.".

    piq's CLIPIQA: the RN50 CLIP weights and prompt tokens from piq's v0.7.1 release, the model torchmetrics'
    CLIPImageQualityAssessment loads by default. The whole frame goes in at 896 x 1200, without CLIP's positional
    embedding, as the authors evaluate it.
    """

    def __init__(self) -> None:
        self.model = piq.CLIPIQA(data_range=1.0).eval()

    def __call__(self, image: np.ndarray) -> float:
        t = torch.from_numpy(np.ascontiguousarray(image)).permute(2, 0, 1).float().unsqueeze(0) / 255
        with torch.no_grad():
            return float(self.model(t).item())


# ---------- hidden extras from the narrative ----------


def lab(image: np.ndarray) -> np.ndarray:
    return rgb2lab(image)


def chroma(lab_image: np.ndarray) -> float:
    """Mean CIELAB C*ab = sqrt(a*^2 + b*^2), D65."""
    return float(np.hypot(lab_image[..., 1], lab_image[..., 2]).mean())


def red_cast(lab_image: np.ndarray) -> float:
    """Mean CIELAB a*: negative is green, positive red."""
    return float(lab_image[..., 1].mean())


def near_black(y: np.ndarray) -> float:
    """Share of pixels with luma under 0.08."""
    return float((y < 0.08).mean())


def rms_contrast(y: np.ndarray) -> float:
    """Standard deviation of luma on 0..1 (Peli 1990)."""
    return float(y.std())


def noise(y8: np.ndarray) -> float:
    """Donoho's wavelet estimate: the median absolute finest diagonal coefficient over 0.6745, in 8-bit levels."""
    return float(estimate_sigma(y8.astype(np.float64)))


# ---------- the run ----------


@dataclass
class Frame:
    rgb: np.ndarray
    gray: np.ndarray
    lab: np.ndarray
    luma8: np.ndarray


def read(path: Path, size: tuple[int, int]) -> Frame:
    image = rgb(path, size)
    return Frame(image, gray(image), lab(image), luma8(path, size))


@dataclass
class Spec:
    id: str
    method: str
    digits: int
    fn: Callable[[list[Frame], int], float]


def measure(paths: list[Path], log: Callable[[str], None] = print) -> list[dict]:
    frames = []
    for i, p in enumerate(paths, start=1):
        frames.append(read(p, SIZE))
        log(f"  read R{i:02d}")
    ref = frames[0]
    weights()
    log("  LPIPS")
    lp = Lpips()
    drift = [lp(ref.rgb, f.rgb) for f in frames]
    log("  CLIP-IQA")
    iqa = ClipIqa()
    quality = []
    for i, f in enumerate(frames, start=1):
        quality.append(iqa(f.rgb))
        log(f"    R{i:02d} {quality[-1]:.3f}")
    fits = [harmony(f.rgb) for f in frames]
    rows = [
        ("colorfulness", "Hasler-Susstrunk M on sRGB 0..255 at 896 × 1200", 4, [colorfulness(f.rgb) for f in frames]),
        (
            "harmony",
            "1 - min F / (90° × ΣS) over Matsuda's templates i, V, L, I, T, Y, X (Cohen-Or et al. 2006), α in 1° steps, "
            "on a saturation-weighted 360-bin HSV hue histogram at 896 × 1200",
            4,
            [h for h, _ in fits],
        ),
        ("colorEntropy", "Shannon entropy in bits of the 8 × 8 × 8 sRGB histogram at 896 × 1200", 4, [color_entropy(f.rgb) for f in frames]),
        ("drift", "LPIPS v0.1 AlexNet against R01, frames scaled to -1..1 at 896 × 1200", 4, drift),
        (
            "similarity",
            "SSIM against R01 on rgb2gray luma at 896 × 1200, Gaussian σ 1.5, K1 0.01, K2 0.03, data range 1",
            4,
            [ssim(ref.gray, f.gray) for f in frames],
        ),
        ("quality", "CLIP-IQA, piq 0.8.0 RN50 with the prompts Good photo. and Bad photo., whole frame at 896 × 1200", 4, quality),
        ("chroma", "mean CIELAB C*ab, D65, rgb2lab at 896 × 1200", 3, [chroma(f.lab) for f in frames]),
        ("redCast", "mean CIELAB a*, D65, rgb2lab at 896 × 1200", 3, [red_cast(f.lab) for f in frames]),
        ("nearBlack", "share of pixels with rgb2gray luma under 0.08 at 896 × 1200", 4, [near_black(f.gray) for f in frames]),
        ("rmsContrast", "standard deviation of rgb2gray luma on 0..1 at 896 × 1200", 4, [rms_contrast(f.gray) for f in frames]),
        ("noise", "wavelet noise sigma of 8-bit luma at 896 × 1200 (estimate_sigma)", 4, [noise(f.luma8) for f in frames]),
        (
            "stepSsim",
            "SSIM to the round before, settings as Similarity, 1 at R01",
            4,
            [1.0] + [ssim(a.gray, b.gray) for a, b in zip(frames, frames[1:])],
        ),
    ]
    out = []
    for g_id, method, digits, values in rows:
        row = {"G_Id": g_id, "G_Src": "script", "G_Method": method, "G_Values": [round(v, digits) for v in values]}
        if g_id == "harmony":
            row["G_Fit"] = [fit for _, fit in fits]
        out.append(row)
    return out


def write(out_path: Path, measures: list[dict]) -> None:
    hand = [m for m in json.loads(out_path.read_text())["measures"] if m["G_Src"] == "hand"] if out_path.exists() else []
    text = json.dumps({"measures": measures + hand}, ensure_ascii=False, indent=2)
    # One line per measure's values and fits.
    text = re.sub(r"\[\n\s+([-\d.,\s]+?)\n\s+\]", lambda m: "[" + re.sub(r",\s+", ", ", m.group(1)) + "]", text)
    text = re.sub(r'\[\n\s+((?:"[^"\n]*",?\s*)+?)\n\s+\]', lambda m: "[" + re.sub(r",\s+", ", ", m.group(1)) + "]", text)
    out_path.write_text(text + "\n")


# ---------- the narrative's table ----------

# docs/artistic-narrative.md, "What the 50 stills actually do". Shares in percent, as the narrative writes them.
NARRATIVE = {
    "nearBlack": {1: 17.5, 13: 2.2, 30: 3.1, 50: 3.5},
    "chroma": {1: 13.5, 13: 20.4, 30: 21.9, 50: 21.6},
    "redCast": {1: 3.2, 13: 11.0, 30: 10.7, 50: 9.7},
    "rmsContrast": {1: 0.224, 13: 0.177, 30: 0.153, 50: 0.160},
    "similarity": {1: 1.00, 13: 0.36, 30: 0.09, 50: 0.06},
    "noise": {1: 3.1, 13: 3.8, 30: 4.9, 50: 5.5},
    "stepSsim": {13: 0.89, 32: 0.65, 40: 0.16, 45: 0.44},
}
NARRATIVE_RED_PEAK = 11.7
PERCENT = {"nearBlack"}


def within(found: float, want: float) -> bool:
    """Within 5% or 0.01, whichever is larger, after rounding to the narrative's own decimals."""
    return abs(found - want) <= max(0.05 * abs(want), 0.01) + 0.05 * 10 ** -decimals(want)


def decimals(x: float) -> int:
    text = f"{x}"
    return len(text.split(".")[1]) if "." in text else 0


def narrative_reading(paths: list[Path]) -> dict[str, list[float]]:
    """The narrative's own pass, which differs from the stored measures in four ways.

    Pillow's default bicubic resize to 448 x 600; Pillow's "L" luma (Rec. 601) instead of rgb2gray; scikit-image's
    default SSIM (7 x 7 uniform window, sample covariance) instead of Gaussian windows; and noise, which the narrative
    calls the "repo measure", taken from main's reading at 896 x 1200.
    """
    rgbs, lumas = [], []
    for p in paths:
        image = Image.open(p).convert("RGB").resize(NARRATIVE_SIZE, Image.Resampling.BICUBIC)
        rgbs.append(np.asarray(image))
        lumas.append(np.asarray(image.convert("L")) / 255)
    labs = [lab(x) for x in rgbs]
    return {
        "nearBlack": [near_black(y) * 100 for y in lumas],
        "chroma": [chroma(x) for x in labs],
        "redCast": [red_cast(x) for x in labs],
        "rmsContrast": [rms_contrast(y) for y in lumas],
        "similarity": [default_ssim(lumas[0], y) for y in lumas],
        "noise": [noise(luma8(p, SIZE)) for p in paths],
        "stepSsim": [1.0] + [default_ssim(a, b) for a, b in zip(lumas, lumas[1:])],
    }


def default_ssim(a: np.ndarray, b: np.ndarray) -> float:
    return float(structural_similarity(a, b, data_range=1.0))


def check_narrative(paths: list[Path], stored: dict[str, list[float]], log: Callable[[str], None] = print) -> list[str]:
    """Recomputes the narrative's table its own way and returns every figure that pass fails to reproduce.

    Beside each figure it logs the stored measure at that round, for copy that cites measures.json.
    """
    found = narrative_reading(paths)
    failures = []
    for key, table in NARRATIVE.items():
        scale = 100 if key in PERCENT else 1
        for r, want in table.items():
            got = found[key][r - 1]
            ok = within(got, want)
            log(
                f"  {key:12} R{r:02d} narrative {want:<6} reproduced {got:8.4f} {'ok  ' if ok else 'FAIL'}"
                f"  measures.json {stored[key][r - 1] * scale:8.4f}"
            )
            if not ok:
                failures.append(f"{key} at R{r:02d}: narrative {want}, reproduced {got:.4f}")
    peak = max(found["redCast"])
    log(f"  redCast peak narrative {NARRATIVE_RED_PEAK} reproduced {peak:.4f}  measures.json {max(stored['redCast']):.4f}")
    if not within(peak, NARRATIVE_RED_PEAK):
        failures.append(f"redCast peak: narrative {NARRATIVE_RED_PEAK}, reproduced {peak:.4f}")
    step = found["stepSsim"]
    lowest = sorted(range(2, len(step) + 1), key=lambda r: step[r - 1])[:5]
    log("  stepSsim lowest rounds: " + ", ".join(f"R{r:02d} {step[r - 1]:.3f}" for r in lowest))
    return failures


def stored_values(path: Path) -> dict[str, list[float]]:
    return {m["G_Id"]: m["G_Values"] for m in json.loads(path.read_text())["measures"]}


def stills_of(view: str) -> list[Path]:
    view_dir = ROOT / "content" / view
    rounds = json.loads((view_dir / "view.json").read_text())["V_Rounds"]
    masters = MASTERS.get(view)
    if masters is None:
        raise SystemExit(f"no masters are known for {view}; add its folder to MASTERS in analysis/measure.py")
    paths = [masters / f"{r:02d}.jpeg" for r in range(1, rounds + 1)]
    missing = [str(p.relative_to(ROOT)) for p in paths if not p.exists()]
    if missing:
        raise SystemExit(f"missing stills: {', '.join(missing)}")
    return paths


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--view", default="hk.nano-banana-pro")
    parser.add_argument("--check-narrative", action="store_true", help="recompute the narrative's table and stop")
    args = parser.parse_args()
    paths = stills_of(args.view)
    out = ROOT / "content" / args.view / "measures.json"

    if args.check_narrative:
        failures = check_narrative(paths, stored_values(out))
        if failures:
            print("narrative check failed:\n  " + "\n  ".join(failures))
            sys.exit(1)
        print("narrative check passed")
        return

    measures = measure(paths)
    write(out, measures)
    print(f"{out.relative_to(ROOT)}: {', '.join(m['G_Id'] for m in measures)} over {len(paths)} frames")


if __name__ == "__main__":
    main()
