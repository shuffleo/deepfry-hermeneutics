"""Weight-free equivalent of skimage estimate_sigma's db2 diagonal detail.

Validated against the frozen 50-frame pilot before writing any output.
Uses PyWavelets' symmetric extension, convolution phase and accumulation order.
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from PIL import Image
from measure_pixels import BASELINE, ROOT, paths_for

HIGH = [-.48296291314453416, .8365163037378079, -.2241438680420134, -.12940952255126037]

def sigma(path: Path) -> float:
    with Image.open(path) as image:
        image = image.convert("L")
        if image.size != (896, 1200):
            image = image.resize((896, 1200), Image.Resampling.BOX)
        a = np.asarray(image, dtype=np.float64)
    for axis in (0, 1):
        a = np.pad(a, [(2, 2) if j == axis else (0, 0) for j in (0, 1)], mode="symmetric")
        w = sliding_window_view(a, 4, axis=axis)
        w = w[::2, :, :] if axis == 0 else w[:, ::2, :]
        a = sum(w[..., 3-j] * HIGH[j] for j in range(4))
    nz = np.abs(a[a != 0])
    return round(float(np.median(nz) / .6744897501960817), 4) if nz.size else 0.0

def main():
    baseline = next(g for g in json.loads(BASELINE.read_text())["measures"] if g["G_Id"] == "noise")
    with ProcessPoolExecutor(max_workers=4) as pool:
        got = list(pool.map(sigma, paths_for("hk.nano-banana-pro")[:50]))
        delta = max(abs(x-y) for x,y in zip(got,baseline["G_Values"]))
        print(f"Baseline max absolute delta: {delta:.7f}", flush=True)
        if delta > .0001:
            raise RuntimeError("Wavelet reference mismatch; refusing to write values")
        for view in ("hk.nano-banana-pro", "hk.gpt-image", "hk.krea"):
            data = ROOT / "content" / view / "measures.json"
            values = list(pool.map(sigma, paths_for(view)))
            rows = [g for g in json.loads(data.read_text())["measures"] if g["G_Id"] != "noise"]
            rows.append({**baseline, "G_Method": baseline["G_Method"]+" (validated NumPy db2 equivalent)", "G_Values":values})
            tmp = data.with_suffix(".tmp")
            tmp.write_text(json.dumps({"measures":rows},ensure_ascii=False,indent=2)+"\n")
            tmp.replace(data)
            print(f"{view}: {len(values)} wavelet measurements saved",flush=True)

if __name__ == "__main__": main()
