# Analysis

Two offline scripts write the analyzer's data, and the site reads only what is committed. The boxes reach it only
after a review.

| Script | Writes | Environment |
|---|---|---|
| `measure.py` | `content/<view>/measures.json`: twelve per-frame metrics | `analysis/.venv` |
| `ground/run.py` | `content/<view>/proposals/tags.json` and `proposals/stats.json`: RAM++ tags and Grounding DINO's proposed boxes ([ground/README.md](ground/README.md)) | `analysis/ground/.venv` |
| `ground/review.py` | `content/<view>/review.json` from two review passes, then the site's `tags.json` and `stats.json`: the tags and the boxes the review kept ("Reviewing the boxes" in [ground/README.md](ground/README.md)) | `analysis/ground/.venv` |

`content/metrics.json`, written by hand, gives every metric its readout label, tab, order, unit, decimals, chart color
and hover-card text from Leo's Figma annotations, plus the narrative's name in `G_Alias`.

```sh
pnpm analysis:setup                                        # needs uv; builds both git-ignored venvs on Python 3.12
pnpm analysis:measure                                      # measure.py on hk.nano-banana-pro
pnpm analysis:ground                                       # ground/run.py on hk.nano-banana-pro: proposals only
pnpm analysis                                              # both, then pnpm media:stills and pnpm media:verify
analysis/ground/.venv/bin/python analysis/ground/review.py check   # the site's boxes are what review.json says
analysis/.venv/bin/python analysis/measure.py --check-narrative
analysis/.venv/bin/python -m pytest analysis/tests         # the metrics; the ground tests skip here
analysis/ground/.venv/bin/python -m pytest analysis/tests  # the models; the metric tests skip here
```

The manifest build checks what is committed: every `E_Hash` in `tags.json` must be the sha256 of the master the build
reads, so a still that changes after the analysis ran fails the build until `pnpm analysis` reruns and its proposals
are reviewed, and the run block's model pins must equal `ground/models.lock.json`. A rerun's proposals void the
committed review, so Vitest fails until the review is done again. `/dev/analysis/` shows one frame at a time with its
boxes, every metric's raw value and curve, its tags and the run.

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
strays outside X's two opposite sectors: 0.989 at R01, falling to 0.940 at R50 as the palette spreads.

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

`planning/artistic-narrative.md` quotes the stored measures, rounded. `--check-narrative` fails unless every figure it
quotes is the value in `measures.json` rounded to the figure's own decimals: the 29 figures of its table, the red-cast
peak of 11.7, the simulacrum of 0.92 at R50, the step-SSIM means of about 0.95 over rounds 6 to 12 and 0.66 over
rounds 13 to 21, and the rises in mean chroma and noise from R01 to R50 in whole percent. Its deepest step and the
cluster after it must be the five lowest step-SSIM rounds, deepest first. The check also recomputes the seven cited
measures from the stills, and fails if `measures.json` no longer holds them.

| Figure | Narrative | `measures.json` |
|---|---|---|
| near-black R01 → R50 | 17.7% → 4.8% | 17.68% → 4.84% |
| SSIM to R01 at R13, R50 | 0.28, 0.08 | 0.2818, 0.0820 |
| chroma, noise R01 → R50 | +64%, +63% | +64.0%, +63.2% |
| deepest step, SSIM to the round before at R37 | 0.46 | 0.4606 |
| the cluster after it, R22, R49, R24, R36 | 0.56, 0.57, 0.59, 0.59 | 0.5594, 0.5703, 0.5859, 0.5874 |

The next lowest round is R31 at 0.6000. Round 13, where Nano Banana starts returning 1792 × 2400 frames, is a plateau break
rather than a dip: its 0.677 sits level with rounds 14 to 21.

## The committed run

`measure.py` on the worker VM, 15 Dec 2026: 4 vCPUs (Intel Xeon), 16 GB, Linux 6.12 x86-64, Python 3.12.3, torch
2.5.1+cpu, lpips 0.1.4, piq 0.8.0, scikit-image 0.26.0, numpy 2.5.5, with the weights already cached.

It reran after Leo renamed the stills for rounds 24 to 50 to their true order. Every measure but `stepSsim` kept its
value for each still, now at the still's new round; `stepSsim` changed only at the 10 rounds whose round before is now a
different still: 24, 27, 34, 36, 41, 43, 46, 47, 49 and 50.

| | |
|---|---|
| Wall time | 1 min 27 s for the 50 stills (2 min 34 s user CPU); `--check-narrative` 20 s |
| Peak memory | 3342 MB resident |
| Output | `measures.json` 2.6 KB gzip (budget 20 KB) |

Sample values, R01 → R13 → R32 → R50:

| Metric | R01 | R13 | R32 | R50 |
|---|---|---|---|---|
| Colorfulness | 52.47 | 61.81 | 61.34 | 64.08 |
| Color Harmony | 0.989 | 0.961 | 0.943 | 0.940 |
| COLOR Entropy (bits) | 5.344 | 6.251 | 6.285 | 6.504 |
| Drift (LPIPS) | 0 | 0.523 | 0.671 | 0.684 |
| Similarity (SSIM) | 1 | 0.282 | 0.104 | 0.082 |
| Visual Quality (CLIP-IQA) | 0.879 | 0.881 | 0.872 | 0.757 |

## 2026-12-23 three-model import

The image register now covers 907 original masters: Nano Banana R01–R365 (R01–50 preserved byte-for-byte;
the supplied second folder is R51–365), GPT Image R01–R177 (source A-000–A-176), and Krea R01–R365.
Each view's `import.json` records the given Drive folder, original filename, round, SHA-256, dimensions and
local master path. The supplied archives did not record the per-image prompt; new prompt fields say so.
To restore masters from bulk Drive folder ZIPs, run from this repository:

```sh
python analysis/import_drive_archives.py --nano path/to/nano.zip --gpt path/to/gpt.zip --krea path/to/krea-part1.zip path/to/krea-part2.zip path/to/krea-part3.zip
```

If all Nano Banana masters are already present, omit `--nano`; any omitted previously imported sequence is hash-verified.
Drive can split large folders into ZIPs. Pass all parts and keep the source numbering unchanged. The importer
checks every image's dimensions, CRC and SHA-256 and refuses conflicting duplicates or gaps. Re-importing
the same bytes restores missing masters without modifying analysis or notes.

**Coverage:** `measure_pixels.py` computed nine weight-free metrics using Pillow, NumPy and SciPy for
all 907 frames, at the original common analysis resolution (896 × 1200). This was cross-checked against
the original 50 measurements; eight metrics matched exactly at stored precision and harmony differed
by at most 0.0001. At the time of import, LPIPS drift, CLIP-IQA visual quality and wavelet noise were pending for the new dataset:
the pinned Python dependencies and model weights could not be installed in the available environment.
See the continuation section below for wavelet noise subsequently computed across all frames. The original 50-frame full metrics are retained in `analysis/baselines/nano-banana-50/`.
New box detection and semantic tags have **not** been run or reviewed. The exact legacy reviewed R01–50
boxes remain available; unreviewed rounds display a pending state, not zero detections. Aggregates require
a complete reviewed current-taxonomy run for each included view. The historical narrative is about the
50-frame baseline only; `--check-narrative` uses its frozen measurements and first 50 masters.

When the pinned environment is available, run `pnpm analysis:setup`, `pnpm analysis` for all three source
views, and follow the two-pass review in `ground/README.md` using `content/keyword-taxonomy.json`. Do not
relax confidence rules or convert raw proposals to public boxes. After review and full metrics, regenerate
media via `HKM_PRODUCTION=1 pnpm media:stills` then `pnpm build:production`.

## 2026-12-23 analysis continuation (free GPU)

All 12 metrics now cover the original 907 masters: 365 Nano Banana, 177 GPT Image and 365 Krea.
`measure_noise.py` reproduces `estimate_sigma`'s db2 diagonal coefficients and matches all 50
frozen pilot noise values to four decimal places. The checkpointed `measure_neural.py` run used the
pinned LPIPS and CLIP-IQA weights on the originals, not on the resized web tiers. Over the Nano
Banana pilot, LPIPS matched the previous values and CLIP-IQA differed by at most 0.0001.

`analysis/MAXX365_Colab_Analysis.ipynb` prepares a free T4 runtime using the unchanged weight locks,
the same PyTorch and torchvision releases with CUDA wheels, verifies original source SHA-256s,
and runs `measure_neural.py` followed by `ground/run.py --device cuda --checkpoint-dir ...`.
The checkpoint namespaces bind original hashes, taxonomy, inference configuration, code and software
versions; interruptions can resume. Free compute availability is not guaranteed. This GPU route
is prepared but has not yet executed in this workspace; do not interpret the presence of the notebook as completed analysis.

No new box proposals or low-confidence audit have been produced. The two independent visual review
passes and adjudication described in `ground/README.md` are mandatory. The notebook stops after
generating proposal files and blinded crop sheets. Uncertain, rejected and duplicate detections
must not enter the site. The legacy 50-frame run remains explicitly marked partial.

## Runpod handoff

On the connected CUDA pod, keep the checkout under the persistent `/workspace` mount.
Copy the original `stills/` tree there, or restore from the original ZIPs using
`analysis/import_drive_archives.py --help`. For already-expanded archives, use
`python3 analysis/colab_restore.py --root "$PWD" --nano NANO_DIR --gpt GPT_DIR --krea KREA_DIR`
from the checkout. The WebP media tiers are not detector inputs.

```sh
bash analysis/runpod.sh verify
bash analysis/runpod.sh setup
bash analysis/runpod.sh run
```

Run inside a persistent terminal session such as `tmux` so an SSH disconnect does not
kill the process. After a pod interruption, re-run the same command with the same
checkout and persistent state. Optionally add one view key after `run` to process only
that model. If Colab checkpoints are available, copy their per-view directories into
`/workspace/deepfry-analysis/checkpoints/`; the detector only reuses matching signatures.

Retrieve `results/<view>/proposals/` and `results/<view>/sheets/`, including each
`index.json`, from `/workspace/deepfry-analysis`. Logs and checkpoint state stay on
the volume. The runner does not remeasure the 12 completed metrics or publish boxes.
Continue with the two blind reviews and adjudication in [the review workflow](ground/README.md#reviewing-the-boxes).

## Two Macs and an RTX 5080

Use the [worker handoff](ground/HANDOFF.md) for a ground-only run on macOS and Windows/Ubuntu WSL2. It covers the
isolated Blackwell CUDA setup, real-frame benchmarks, batch assignment, progress, checkpoint backup and
controller-side assembly. The run produces review proposals only: the existing Nano Banana R01–50 legacy review
stays in place until the complete current-taxonomy replacement is reviewed and applied.
