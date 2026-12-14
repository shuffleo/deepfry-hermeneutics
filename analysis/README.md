# Analysis

Two offline scripts write the analyzer's data, and the site reads only what they commit.

| Script | Writes | Environment |
|---|---|---|
| `measure.py` | `content/<view>/measures.json`: twelve per-frame metrics | `analysis/.venv` |
| `ground/run.py` | `content/<view>/tags.json` and the `gdino` events of `stats.json`: RAM++ tags and Grounding DINO boxes ([ground/README.md](ground/README.md)) | `analysis/ground/.venv` |

`content/metrics.json`, written by hand, gives every metric its readout label, tab, order, unit, decimals, chart color
and hover-card text from Leo's Figma annotations, plus the narrative's name in `G_Alias`.

```sh
analysis/setup.sh                                          # needs uv; builds both git-ignored venvs on Python 3.12
analysis/.venv/bin/python analysis/measure.py              # --view hk.nano-banana-pro
analysis/.venv/bin/python analysis/measure.py --check-narrative
analysis/.venv/bin/python -m pytest analysis/tests         # the metrics; the ground tests skip here
analysis/ground/.venv/bin/python -m pytest analysis/tests  # the models; the metric tests skip here
```

RAM++ pins transformers 4.55.4 and numpy 1, and the metrics use numpy 2, so the two scripts run in separate
environments. Every package in both `requirements.txt` files is pinned; PyTorch comes from its CPU wheel index.

## The metrics

Every still is read as sRGB at 896 × 1200, the native size of frames 01 to 12. Frames 13 to 50 are 1792 × 2400 and are
box-averaged down by exactly 2, so all fifty are measured at one scale.

| `G_Id` | Tab | Figma label | Formula |
|---|---|---|---|
| `colorfulness` | color | Colorfulness | Hasler and Süsstrunk's M: σ and μ of rg = R − G and yb = (R + G)/2 − B, M = √(σrg² + σyb²) + 0.3 √(μrg² + μyb²), on 0..255 |
| `harmony` | color | Color Harmony | Cohen-Or et al.'s harmonic distance over Matsuda's templates i, V, L, I, T, Y and X, rotated in 1° steps, on a saturation-weighted 360-bin hue histogram: 1 − min F / (90° × ΣS), with the winning template in `G_Fit` |
| `colorEntropy` | color | COLOR Entropy | Shannon entropy in bits of the 8 × 8 × 8 RGB histogram, 0 to 9 |
| `drift` | decay | Drift | LPIPS v0.1, AlexNet, against frame 01 |
| `similarity` | decay | Similarity | SSIM against frame 01 on luma, Gaussian window σ 1.5, K1 0.01, K2 0.03 (1 = identical, decision 4) |
| `quality` | decay | Visual Quality | CLIP-IQA: softmax of the frame's CLIP RN50 similarity to "Good photo." and "Bad photo." |
| `chroma` | hidden | | mean CIELAB C\*ab, D65 |
| `redCast` | hidden | | mean CIELAB a\* (the narrative's "cast") |
| `nearBlack` | hidden | | share of pixels with luma under 0.08 ("void") |
| `rmsContrast` | hidden | | standard deviation of luma on 0..1 ("mean") |
| `noise` | hidden | | wavelet noise σ of 8-bit luma, `skimage.restoration.estimate_sigma` ("poor") |
| `stepSsim` | hidden | | SSIM to the round before, settings as Similarity ("whisper"); its dips are the ruptures |

On these stills, template X, the widest at 187.2°, wins harmony on all 50 frames. So Color Harmony reads how much hue
strays outside X's two opposite sectors: 0.989 at R01, falling to 0.942 at R50 as the palette spreads.

Luma is `skimage.color.rgb2gray`, except for `noise`, which reads Pillow's 8-bit "L" as main's noise measure did.
Shares are stored on 0..1; a `G_Unit` of `%` scales them on screen. `G_Method` in `measures.json` names each method
and its size. The three hidden contrast measures are what decision 1's CONTRAST tab would show; with the default
(LOGS) they stay hidden.

**CLIP-IQA** runs through `piq.CLIPIQA` rather than torchmetrics' `CLIPImageQualityAssessment`. Both default to the
same model, OpenAI's RN50, with the same two prompts, but the torchmetrics wrapper needs transformers and downloads
`openai/clip-vit-base-patch16` at no fixed revision. As the Figma card says, a no-reference score can rate a decayed
frame higher: the late collage frames score 0.73 to 0.95, around frame 01's 0.88.

**Weights.** `weights.lock.json` pins the CLIP RN50 weights and prompt tokens from piq's v0.7.1 release (byte for byte
OpenAI's RN50), torchvision's AlexNet, and the LPIPS v0.1 layers inside the lpips wheel, by size and sha256. piq
checks nothing it downloads, so `measure.py` fetches and checks every file before LPIPS and CLIP-IQA load, and stops
on a mismatch.

## The narrative cross-check

`docs/artistic-narrative.md` measured the stills in a one-off pass at 448 × 600. `--check-narrative` repeats that pass
and fails on any figure off by more than 5% or 0.01, whichever is larger. The narrative's pass differs from the stored
measures in four ways, found by reproducing its figures:

- Pillow's default bicubic resize to 448 × 600, where the stored measures box-average to 896 × 1200;
- Pillow's "L" luma (Rec. 601), where the stored measures use `rgb2gray` (Rec. 709) as the plan specifies;
- scikit-image's default SSIM (7 × 7 uniform window), where Similarity uses the plan's Gaussian windows, σ 1.5;
- noise, which the narrative calls the "repo measure", is main's stored value at 896 × 1200 (3.1354, 3.7992, 4.896 and
  5.4569), and the stored `noise` repeats it exactly.

That way, all 28 figures in its table reproduce, as does the red-cast peak of 11.7, at round 17. The check prints each figure's
stored value beside it, because copy that cites `measures.json` should quote those:

| Figure | Narrative, 448 × 600 | `measures.json`, 896 × 1200 |
|---|---|---|
| near-black R01 → R50 | 17.5% → 3.5% | 17.7% → 5.6% |
| chroma R01 → R50 | 13.5 → 21.6 | 13.6 → 21.7 |
| red cast R01 → R50, peak | 3.2 → 9.7, 11.7 | 3.2 → 9.7, 11.7 |
| RMS contrast R01 → R50 | 0.224 → 0.160 | 0.229 → 0.173 |
| SSIM to R01 at R13, R50 | 0.36, 0.06 | 0.28, 0.08 |
| noise R01 → R50 | 3.1 → 5.5 | 3.1 → 5.5 |
| SSIM to the round before at R13, R32, R40, R45 | 0.89, 0.65, 0.16, 0.44 | 0.68, 0.46, 0.16, 0.32 |

Near-black and the SSIM figures depend on scale: the bicubic downsample blends the late frames' dark speckles into
their neighbours. The narrative's ruptures are not its four lowest rounds. In its own pass, R43 (0.58) falls further
than R13 (0.89), which the narrative calls a rupture because the 0.97 plateau of rounds 6 to 12 breaks there. At
896 × 1200, R13 (0.68) sits level with rounds 14 to 21, and the four lowest rounds are R40, R45, R43 and R32. So the
check asserts the narrative's four stated values, not a set of lowest rounds, and prints the five lowest.

## The committed run

`measure.py` on the worker VM, 15 Dec 2026: 4 vCPUs (Intel Xeon), 16 GB, Linux 6.12 x86-64, Python 3.12.3, torch
2.5.1+cpu, lpips 0.1.4, piq 0.8.0, scikit-image 0.26.0, numpy 2.5.5, with the weights already cached.

| | |
|---|---|
| Wall time | 1 min 21 s for the 50 stills (2 min 44 s user CPU); `--check-narrative` 11 s |
| Peak memory | 3342 MB resident |
| Output | `measures.json` 2.6 KB gzip (budget 20 KB) |

Sample values, R01 → R13 → R32 → R50:

| Metric | R01 | R13 | R32 | R50 |
|---|---|---|---|---|
| Colorfulness | 52.47 | 61.81 | 63.06 | 63.36 |
| Color Harmony | 0.989 | 0.961 | 0.955 | 0.942 |
| COLOR Entropy (bits) | 5.344 | 6.251 | 6.234 | 6.480 |
| Drift (LPIPS) | 0 | 0.523 | 0.664 | 0.682 |
| Similarity (SSIM) | 1 | 0.282 | 0.089 | 0.079 |
| Visual Quality (CLIP-IQA) | 0.879 | 0.881 | 0.935 | 0.894 |
