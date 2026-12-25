# Accuracy-first tag workflow

The pipeline is Grounding DINO proposals → local Muse classification and box judgments → two independent blind reviews → adjudication. Muse's findings are advisory, kept separately from proposals and revealed to the adjudicator only after both passes. It neither writes boxes nor supplies either blind pass. Qwen can help triage but is not a gate. RAM++ supplies optional frame-level tags and never decides what DINO searches for.

On the 26-crop relabeling pilot, Muse matched 23 reference labels and bilingual Qwen 17. Muse fixed all nine selected wrong detector tags that had a clear alternative; both models still made errors on ambiguous crops. On the fresh eight-frame localization pilot, DINO matched 10/13 reference boxes and neither OWLv2's junk proposals nor Qwen's direct boxes recovered an additional reference. These are small, intentionally difficult samples, not production accuracy figures.

## 1. Stage localization pilots

Draw reference boxes before opening model outputs. Sample clean, intermediate, and dense frames from each source, including Nano Banana R01–50 and later rounds. Include hard negatives and frames that may produce zero proposals. Use native masters, not display derivatives.

Run from the repo root in the verified Python detector environment. These commands are separate runs and never write production content:

```sh
BASE=/path/to/new/baseline-view
TILE=/path/to/new/tiled-view
VIEW=hk.nano-banana-pro
python analysis/ground/run.py --device cuda --view "$VIEW" --round 3 --round 143 --out "$BASE/proposals"
python analysis/ground/run.py --device cuda --view "$VIEW" --round 3 --round 143 \
  --tile-tag red-sailed-junk --tile-tag tram --out "$TILE/proposals"
```

The full-frame pass always runs all taxonomy targets. The tile pass uses four overlapping native-image crops for an explicit subset, then maps boxes into full-frame coordinates. Matching tile boxes do not replace the full-frame box. A tile may cut an object at the edge, so inspect fragments and duplicates in review. `config.json` starts with no production tile tags; put only candidates with demonstrated gains on fresh references in `tileTags`. Changing this list changes the worker provenance and requires new benchmarks and a new manifest.

To re-ground a specific loose or cut-off box, run a separate one-round pilot:

```sh
python analysis/ground/run.py --device cuda --view "$VIEW" --round 3 \
  --region tram .28 .40 .65 .75 --out /path/to/new/region-view/proposals
```

The region bounds are labeled `left top right bottom` in frame fractions. This comparison gives region geometry priority for overlapping boxes. Keep the original stage and compare; never patch the original proposal in place.

To carry an explicitly selected pilot result into a complete staged view, run `quality.py revise`:

```sh
python analysis/ground/quality.py revise --view "$VIEW" --stage /path/to/complete-view \
  --pilot /path/to/new/region-view --replace R03 tram --out /path/to/revised-view
```

Only the selected frame/tag pairs change. The new stage records both input digests and the region, and contains
no inherited verdicts. If a re-ground returns no replacement, keep the original proposals for reviewers to
reject rather than silently deleting them.

## 2. Compare with held-out references

Save `reference.json` keyed by frame anchor, then tag ID, for example:

```json
{
  "R03": {
    "tram": {"status": "complete", "boxes": [{"x": 0.34, "y": 0.49, "w": 0.14, "h": 0.2}]},
    "red-sailed-junk": {"status": "complete", "boxes": []},
    "tv-screen": {"status": "uncertain", "boxes": []}
  }
}
```

`complete` means all instances are marked, including confirmed negatives; `partial` means only clear instances are marked and unmatched proposals stay unresolved; omit unreviewed labels or mark them `uncertain`. Run the same command against both stages:

```sh
python analysis/ground/quality.py score --view "$VIEW" --stage "$BASE" \
  --reference /path/to/reference.json --out /path/to/dino-scores.json
```

The report uses one-to-one matching (default IoU ≥ 0.5). Compare misses, false positives and unresolved proposals by tag. Check overlaps at a stricter threshold when box fit matters; check classification separately on identical boxes with reviewed labels. Do not select tags or thresholds on the final validation sample. Do not infer recall for `square` from negatives.

## 3. Generate local suggestions and blind review material

After assembling a staged view with [the worker handoff](HANDOFF.md), generate review material from its view folder (the folder containing `proposals/`):

```sh
python analysis/ground/quality.py frames --view "$VIEW" --stage "$BASE" --out /path/to/new/frame-pack
python analysis/ground/review.py sheets --view "$VIEW" --stage "$BASE" --out /path/to/new/box-pack
```

Give each reviewer the crop pack (without detector scores) and source-only frame JPEGs, including those with no boxes. Do not give reviewers `controller-index.json`, Muse outputs, each other's work, or an overlaid master. Have each record crop verdicts using `review.py`'s existing pass format and separately note missing objects or weak geometry, identified by frame anchor and tag. An omitted or unreviewed object is not a confirmed zero. Full crop packs can be large; time a representative view before scheduling both blind passes.

### Build a bounded Muse queue and check candidate coverage

```sh
python analysis/ground/quality.py queue --view "$VIEW" --stage "$BASE" --budget 500 --out "$WORK/queue.json"
python analysis/ground/quality.py queue-pack --view "$VIEW" --stage "$BASE" --queue "$WORK/queue.json" \
  --out "$WORK/calibration"
```

The queue prioritizes boxes with competing labels and reserves a deterministic audit sample. It does not remove other proposals from the blind passes. Candidate lists combine the seed, distinct labels on overlapping boxes, related classes and cross-category lookalikes. Optionally add up to three independent suggestions per crop via `--hints`, a JSON map of stable box IDs to canonical tag ID lists. Do not use reviewed answers as hints when measuring coverage.

For the human-figure pass, add `--human-figures` to `queue` and choose a separate bounded output. DINO's generic `person` boxes are candidates even when no specific role was detected. Muse can distinguish an in-scene person with or without a visually supported role from a group, movie poster, screen, or material-neutral `statue`. An apparent customer or vendor is not necessarily `eating-at-a-stall`; look for visible consumption and stall context. If a box needs more context, inspect the source frame before accepting the role. Named identities and ancestry tags stay outside the automatic relabeling queue. RAM++ supplies frame-level cues only, not person boxes.

In the nine-frame human-target smoke test, the three new DINO prompts produced 240 person, 60 eating-at-a-stall, and 19 movie-poster candidates. Muse classified a bounded 27-crop sample. On the previously reviewed GPT Image R89 crop, it described a person at a mahjong table and used `person`; all three sampled eating-at-a-stall proposals were relabeled. This is a pipeline smoke test, not a precision estimate. In particular, check real positive examples of eating at a stall and movie posters before relying on counts.

Share only `calibration/reviewer-sheets/`. Use `controller-index.json` privately to map reviewed tile IDs to stable IDs. Freeze an independent reference JSON object mapping stable box IDs to canonical tags, `none`, or `uncertain`. On sampled crops from each source, measure whether the reference was even offered:

```sh
python analysis/ground/quality.py shortlist-score --view "$VIEW" --stage "$BASE" --queue "$WORK/queue.json" \
  --reference "$WORK/labels.json" --out "$WORK/shortlist-score.json"
```

Pass neither answers nor candidate lists to blind reviewers. Candidate recall and classification accuracy are distinct. The small nine-up pilot used pre-existing lists covering every concrete reference; it does not establish that automatically generated lists recover all correct labels.

### Run Muse after the detector exits on a shared GPU

The client needs Python 3.12 and Pillow. Use the actual Windows path to the staged view for Windows LM Studio (`uv run --no-project --python 3.12 --with pillow python ...` is sufficient). Start the loopback server if it isn't already running and choose GPU offload after checking available memory:

```sh
lms server start --port 1234
lms load meta/muse-glimmer-1.5 --identifier deepfry-muse --context-length 8192 --parallel 1 -y
python analysis/ground/quality.py classify --view "$VIEW" --stage "$BASE" \
  --queue "$WORK/queue.json" --layout 9 --model deepfry-muse --limit 100 --out "$WORK/muse"
```

Time and inspect the first 100 verdicts across your selected views before scaling; `--limit` is per invocation. Resume with the same queue, layout, model and output path; remove the limit to finish that bounded queue. Omitting `--layout 9` uses the existing individual-crop mode. Nine-up uses per-tile bilingual choices and routes especially small boxes individually. Identity-sensitive proposals skip automated relabeling. Suggestions are saved atomically per ID; malformed replies are `unparsed`, not rejections. Already saved replies aren't overwritten. `outside-shortlist` means “try more labels,” not `none`. Neither response is an automatic review decision.

For fallback, build a second bounded queue from `outside-shortlist`, `uncertain` and `unparsed` verdicts. The full-list retry is individual to recover detail; keep both evidence directories for adjudication. Also manually spot-check some confident suggestions: a model need not abstain when it's wrong.

```sh
python analysis/ground/quality.py queue --view "$VIEW" --stage "$BASE" --evidence "$WORK/muse" \
  --budget 60 --out "$WORK/fallback.json"
python analysis/ground/quality.py classify --view "$VIEW" --stage "$BASE" --queue "$WORK/fallback.json" \
  --full-taxonomy --model deepfry-muse --out "$WORK/muse-fallback"
python analysis/ground/quality.py label-score --view "$VIEW" --stage "$BASE" --reference "$WORK/labels.json" \
  --evidence "$WORK/muse" --out "$WORK/label-score.json"
```

For the 20-hour machine-work target, budget **1,500–2,000 total** Muse crops across all three views including fallbacks and adjust after the smoke benchmark. That target is for proposals and advisory evidence, not completion of blind reviews or publication.

## 4. Adjudicate and publish only a complete review

Compare both blind passes and their full-frame findings, then use Muse's suggestions for a second look. Join its `C_Id` to the values in `box-pack/index.json` (the numeric tile IDs are the keys). For a real missed object or bad geometry, append or replace a proposal only in a new staged revision, then regenerate the packs and review the new candidates. For relabels, resolve same-object pairs visually; do not merge neighboring objects by overlap alone. Record geometry findings and full-frame observations with the review artifacts. Keep original stages, verdicts and references.

Record in staging first using `review.py record --view "$VIEW" --stage "$BASE" --sheets … --passes … --adjudication … --reviewer … --at …`. This cannot modify `content/`. In a dedicated review worktree, promote the complete staged `proposals/` and matching `review.json` for each view, then run `review.py apply` and `review.py check`. Rebuild manifests with `pnpm media:stills`. Do not promote pilot subsets. The first 50 Nano Banana frames stay published under the prior reviewed data until the complete replacement passes review.

## Taxonomy decisions before the next run

- Preserve existing IDs. The human-figure expansion adds `person`, `movie-poster`, and `eating-at-a-stall`; `statue` already covers any material. No uncle or auntie labels. Validate label rules before merging. `signage` versus `street-sign`, `neon-light` versus `signage`, `tram` versus `double-decker-bus` and `peak-tram`, and `red-sailed-junk` versus lookalikes have explicit review cues.
- Treat overlapping Hong Kong motifs at the appropriate scale: market vs. single stall, façade vs. single window, logo vs. carrier sign. Use `building` for generic high-rises and `dense-residential-facade` for the repetitive residential motif, not both for the same building. Projecting neon signage, red-white-blue nylon bags and vintage plastic toys remain under their existing IDs. Roast or cured hanging meats stay with `siu-mei` or `chinese-cured-meats`; `hanging-raw-meat` covers the raw display only. Separate red molded lampshades from lanterns, and album packaging from display posters. These are review distinctions, not evidence that the new detectors are accurate.
- `bridge`/`pedestrian-footbridge`, `building`/its subtypes, and `food`/specific dishes are parent–child cases. Use the most specific supported label for one object. Reconsider broad parents only if the held-out evidence shows they mostly duplicate specific tags.
- Scene labels such as `square`, `airport`, and `victoria-harbour-waterfront` need their own reference examples and visible boundaries; don't judge them by vehicle-style tight-box examples. For ancestry and identity, require explicit corroborating context, not appearance.
