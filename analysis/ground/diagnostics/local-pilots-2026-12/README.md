# December local experiments

These are archived pilots, not worker entry points. They cover CPU/CUDA diagnosis, prompt trials, sample inspection, OWLv2, LM Studio crop classification and the hybrid pilot. Run from the repository root. Several assume the original pilot state in `~/deepfry-tags` or another pilot's generated output; they aren't a supported replay of the current production taxonomy. Use [the current workflow](../../QUALITY.md) for new runs. The archive excludes cached inference, image panels, model outputs other than the tile holdout evidence, and local logs.

## Nine-frame tile holdout

`overnight_holdout.py sources` renders the source-only panels; `overnight_holdout.py compare` uses the locked CUDA worker, verifies the source hashes again and scores full-frame versus full-frame-plus-four-tiles at IoU ≥ 0.5. Run both with the locked CUDA Python. The frozen `overnight-holdout/references.json` records Nano Banana R005/022/061, GPT Image R011/027/091 and Krea R009/046/170. An unmatched detection on a *partial* reference is unresolved, not a confirmed false positive.

- Tram held at 4/5 matches; confirmed false positives 0 → 2; unresolved 10 → 31.
- Red-sailed junk improved from 3/4 to 4/4 (GPT Image R091); confirmed false positives 5 → 17; unresolved 5 → 25.
- TV screen held at 1/1; confirmed false positives 2 → 24; unresolved 4 → 29.

This small holdout supports leaving tiles off globally: one additional match came with 36 confirmed false positives and 66 unresolved boxes. Keep targeted crop recovery available for specific misses during review.
