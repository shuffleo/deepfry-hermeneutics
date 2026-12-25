# December local experiments

These are archived pilots, not worker entry points. They cover CPU/CUDA diagnosis, prompt trials, sample inspection, OWLv2, LM Studio crop classification and the hybrid pilot. Run from the repository root. Several assume the original pilot state in `~/deepfry-tags` or another pilot's generated output; they aren't a supported replay of the current production taxonomy. Use [the current workflow](../../QUALITY.md) for new runs. The archive excludes cached inference, image panels, model outputs other than the tile holdout evidence, and local logs.

For new work, use `quality.py frames` for source panels, `review.py sheets` for blind crop packs, and `quality.py score` for scoring staged proposals. The hard-coded quick-look renderers, three-frame pack builder, and candidate smoke launcher were retired; the frozen references, verdicts, tile results and benchmark drivers remain here. See the [run comparison and handover](../../RETROSPECTIVE-2026-12-25.md) before choosing a pipeline.

## Nine-frame tile holdout

`overnight_holdout.py sources` renders the source-only panels; `overnight_holdout.py compare` uses the locked CUDA worker, verifies the source hashes again and scores full-frame versus full-frame-plus-four-tiles at IoU ≥ 0.5. Run both with the locked CUDA Python. The frozen `overnight-holdout/references.json` records Nano Banana R005/022/061, GPT Image R011/027/091 and Krea R009/046/170. An unmatched detection on a *partial* reference is unresolved, not a confirmed false positive.

- Tram held at 4/5 matches; confirmed false positives 0 → 2; unresolved 10 → 31.
- Red-sailed junk improved from 3/4 to 4/4 (GPT Image R091); confirmed false positives 5 → 17; unresolved 5 → 25.
- TV screen held at 1/1; confirmed false positives 2 → 24; unresolved 4 → 29.

This small holdout supports leaving tiles off globally: one additional match came with 36 confirmed false positives and 66 unresolved boxes. Keep targeted crop recovery available for specific misses during review.

## Muse: full-taxonomy contact sheets

`muse_sheet_pilot.py --references <reviewed-cases.json> --out <pilot-directory>` compares 2×2 and 3×3 on the same 18 fixed crops. The references file has a `cases` map with an `image` path, normalized corner coordinates in `box`, and a canonical `gold` tag per case. Start a local Muse instance with the matching `--model` identifier. The script saves sheets, raw replies, parse coverage, and timings. It passes all 131 bilingual labels, hides detector labels/scores and gold, and records geometry judgments without scoring them.

On Muse Glimmer 1.5 Q4_K at 40% GPU offload with DINO concurrently active, four-up returned 17/18 valid verdicts and 12/18 exact labels in 303.78 seconds. Nine-up returned 18/18 valid verdicts and 11/18 exact labels in 213.80 seconds. Full sheets cost 15.19 and 11.88 seconds per crop respectively; the four-up total includes one two-crop sheet. The earlier bilingual shortlist pilot scored 16/18 on the same reference IDs, but used a different prompt and sheet setup. This small, reused challenge set supports measuring higher offload sequentially and using full-taxonomy sheets as an advisory fallback rather than replacing shortlists wholesale.

With `--shortlist`, nine-up used the same two image grids and pre-existing per-crop candidate lists. It returned 18/18 valid verdicts and 13/18 exact labels in 201.89 seconds (11.22 seconds per crop). Both ambiguous references still got concrete labels. `outside-shortlist` fired once, on a negative reference; it did not catch the other mistakes. The frozen lists contained all 14 concrete reference labels. Among the eight concrete references with a DINO seed, the seed alone covered three, and `quality.py`'s existing related-label rules covered five before adding any same-frame proposals. That is a seed-only check, not a measurement of the full production shortlist. Measure candidate coverage on fresh reviewed crops separately from Muse classification accuracy, and audit confident answers as well as model abstentions.
