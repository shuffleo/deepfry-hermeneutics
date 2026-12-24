# Tag analysis and box review

Start with the [accuracy-first workflow](QUALITY.md) for all new runs: full-taxonomy DINO localization, validated
native-image tile recovery, advisory Muse classification, and two independent blind reviews. Use the
[distributed handoff](HANDOFF.md) for the full three-view detector run.

## Current keyword taxonomy

Every new analysis uses the bilingual tags and categories in `content/keyword-taxonomy.json`. The taxonomy comes from Leo’s edited worksheet with subsequent reviewed edits. Each still is evaluated against every target, with optional comparison terms that do not count as a hit. RAM++ can supply frame tags only when their English name matches a target in the taxonomy. Review crop sheets use the rubric generated alongside each run. The run records the taxonomy’s digest, and the web build verifies it before accepting the reviewed results.

The detector prompt can differ from the display label. RAM++ matches normalized English labels, so tuning a Grounding DINO query does not change the RAM++ vocabulary. In the 2026-12-24 held-out pilot (12 stills across all three views), the tuned tram prompt matched 6 of 15 reference boxes instead of 4, and the junk prompt matched 5 of 7 instead of 0, at IoU 0.5. Both still miss objects. The `public plaza` wording reduced false positives, but the pilot had no confirmed plaza; the `square` prompt is unchanged. Prompt or runner changes require fresh worker benchmarks and a new manifest; they do not replace the published review.

For new independent views, put the numbered JPEG masters in `stills/<view-key>/` and the view’s content in `content/<view-key>/`. The original Hong Kong source still uses `stills/01.jpeg` onward. Views that borrow stills reuse the source view’s analysis. Run `pnpm analysis` for all source views or `pnpm analysis --view <key>` for one. After recording both review passes and adjudication, apply the reviewed results with `review.py apply --view <key>` and rebuild the manifests with `pnpm media:stills`.

For a conservative exploratory GPU-free screening pass, `screen.py --out <directory>` batches the complete taxonomy into token-budget groups, uses the pinned Grounding DINO weights and records proposals per frame (default floor 0.35). This is not the isolated-prompt run, does not use RAM++, and never replaces the reviewed production manifests. Grouping can suppress true positives and high-confidence false positives still require visual review.

The model and original-run evidence below describe the historical Nano Banana review. Its published evidence stays pinned until a complete reviewed replacement is ready. The current detector can run on CPU or CUDA; use the commands in [QUALITY.md](QUALITY.md) to stage pilots and full-frame review.

`run.py` grounds every curated taxonomy target independently, with its configured comparison phrases. RAM++ supplies
optional frame tags; it does not select which labels get boxes. Proposal files are staged with `run.py --out` or
`batch.py assemble`. `review.py` applies reviewed results to the files the UI reads only after review.

```sh
analysis/setup.sh                                                   # once: uv venvs for both scripts
analysis/ground/.venv/bin/python analysis/ground/run.py             # proposals; --view hk.nano-banana-pro --threads 4
analysis/ground/.venv/bin/python analysis/ground/review.py sheets --out DIR   # numbered crops for the reviewers
analysis/ground/.venv/bin/python analysis/ground/review.py record ...         # review.json; see "Reviewing the boxes"
analysis/ground/.venv/bin/python analysis/ground/review.py apply              # the site's tags.json and stats.json
analysis/ground/.venv/bin/python -m pytest analysis/tests           # the tagger, the grounder, the review, the committed run
```

## Models

`models.lock.json` pins every file. `run.py` downloads each with `hf_hub_download(repo, name, revision=...)` and stops
when a file's size, or a weight file's sha256, differs from the lock.

| Part | Source | Revision | Weights |
|---|---|---|---|
| RAM++ (Swin-L, 14M images) | `xinyu1205/recognize-anything-plus-model` | `84d4aee3a0265c4e0df1f714f0572011d1bf2ec3` | `ram_plus_swin_large_14m.pth`, 3 010 210 801 bytes, sha256 `497c1788…0e87d` |
| RAM++ code | `github.com/xinyu1205/recognize-anything`, installed `--no-deps` | `7cb804a8609e9f4b1a50b7f31436d2df40bb9481` | |
| RAM++ tokenizer | `google-bert/bert-base-uncased` | `86b5e0934494bd15c9632b12f734a8a67f723594` | |
| Grounding DINO base | `IDEA-Research/grounding-dino-base` | `12bdfa3120f3e7ec7b434d90674b3396eccf88eb` | `model.safetensors`, 933 400 872 bytes, sha256 `5548f844…9ed21` |

All four are Apache-2.0. `requirements.txt` pins every package and explains the old ones: transformers 4.55.4
because RAM++'s BERT code imports helpers later releases removed, and timm 0.4.12, fairscale 0.4.4 and numpy 1 because
RAM++'s code was written against them. That is why this environment stands apart from `analysis/.venv`.

## Per still in the historical run

1. **Input.** `stills/NN.jpeg`, decoded to RGB; its sha256 is the frame's `E_Hash`.
2. **Tags.** `tagger.py` builds `ram_plus(image_size=384, vit="swin_l")` and loads the checkpoint's `model` entry with
   `torch.load(mmap=True, weights_only=True)`. The 3 GB checkpoint also holds the optimizer state; memory-mapping it
   keeps the peak under 3 GB, and `weights_only` refuses pickled code. Its 36 missing keys are the ones RAM++'s own
   loader leaves at their initial values (`reweight_scale` and the Swin buffers `relative_position_index` and
   `attn_mask`); any other missing or unexpected key stops the run. The forward pass repeats `generate_tag` up to the
   sigmoid, so each tag keeps its score, and keeps the tags above RAM++'s per-class thresholds. A test checks the kept
   set equals `generate_tag`'s on `stills/01.jpeg`.
3. **Boxes on tags.** The still's tags in one Grounding DINO prompt, `"building. city. neon light. ..."`, chunked under
   the text encoder's 256 tokens. `grounder.py` gives each box to the phrase whose token span holds its highest token
   score, so no box carries a partial or merged phrase, then runs class-wise NMS at IoU 0.5.
4. **Boxes on Leo's labels.** Each count label's `L_Prompt` in a prompt of its own, next to that label's distractors from
   `config.json`. A box the model gives to a distractor is dropped. A phrase that is both a tag and a count label is
   grounded only here.
5. **Store.** Boxes in frame units with 3 decimals, top-left origin, clipped to the frame. Boxes over `maxBoxArea` of the
   frame are dropped. `S_Conf` is the box score with 3 decimals and `S_Src` is `gdino`. The boxes go to `proposals/`
   with the site's labels; the site's own files are untouched, so a rerun's boxes show only after a review of them.

### Why each label gets its own pass

The plan put the tags and Leo's labels in one prompt. On these stills that prompt gave Leo's labels almost nothing:
with 6 to 29 tags beside them (`person`, `crowd`, `sign`, `neon light`), the tags took the boxes. Measured on frames
01, 13, 37, 41 and 48 with the first four labels, boxes at 0.35 or more:

| Prompt | neon sign | chinese characters | food delivery worker | lion dance |
|---|---|---|---|---|
| tags and labels together, frame 37 | 1 | 0 | 1 | 0 |
| each label alone, frame 37 | 7 | 1 | 9 | 1 |

Alone, a phrase finds more, including things that are not there. "chinese characters" alone returned one box over the
whole frame on frames 13, 37 and 41; `maxBoxArea` 0.5 drops it, and every box like it on tags such as `city` or
`collage`. Each label pass costs about 4 s a frame on the CPU.

## Reviewing the boxes

The steps below describe the verdict file format and historical review. For current runs, include the source-only
full-frame pass and keep local model suggestions separate until adjudication. On taxonomy-based runs, a confirmed
relabel can name another active curated count label. See [QUALITY.md](QUALITY.md) for staging and publication.

A detector's score says how sure the model is, not whether the box is right: the samples under "What the proposals
were" found whole labels wrong at every score. So a box reaches the site only when two review passes keep it, whatever
it scored, and only reviewed boxes are committed to the files the UI reads.

1. **Sheets.** `review.py sheets` draws every proposal, Leo's labels and tags alike, as a numbered crop: the box in
   yellow with context around it, 24 to a sheet, one label to a sheet, under that label's rule from `rubric.json`. A
   crop shows no score, no phrase and no other box. `index.json` maps each number to the proposal's id, such as
   `R01/neon-sign/1a2b3c4d`: its frame, its label and a digest of what the detector wrote.
2. **Two blind passes.** The sheets are split into six groups by label. Pass A gives each group to a fresh AI agent
   whose only context is the rubric and its sheets; pass B does the same with six other fresh agents. Neither pass sees
   the other's verdicts. Each crop gets one of `accept`, `reject`, `uncertain`, or `relabel:<id>` when the box is
   wrong for its label but its main content is clearly one of Leo's count labels, as surely as an accept would be. A
   relabel never names a tag, and a box wrong in any other way is a plain reject. Verdicts other than accept carry a
   short note.
3. **Adjudication.** Where the passes disagree, the adjudicator looks again on a larger crop and records a verdict and
   a reason. Where a rule left a gap and similar boxes came out differently, the adjudicator picks one reading and
   applies it to every such box, agreed ones included, each with its reason. The rulings are listed below.
4. **Pairs.** A relabelled box may sit on an object another box already covers, such as the rickshaw the minibus,
   tram and fish tank labels all boxed. For each relabel, `review.py` nominates the boxes on the same frame that were
   proposed for the target label or relabelled to it and overlap it by IoU 0.3 or more, or cover 70% of the smaller
   box (`NOMINATE_IOU`, `NOMINATE_IOS`). Overlap only nominates. The adjudicator looks at the relabel beside its
   nominees and records which one, if any, shows the same object. Relabels confirmed as one object form a group, which
   keeps its accepted box for the target label, or failing one its first relabel; the others become `merge` and add
   nothing. A relabel whose nominees are other objects stays a box of its own, and an unclear pair makes it uncertain.
   `record` refuses to run while a disagreement or a nominated pair has no recorded look, and a link between two
   relabels must be recorded on both.
5. **Audit.** A random sample of agreed verdicts is looked at again, for what both passes got wrong the same way.
6. **Record and apply.** `review.py record` writes `content/<view>/review.json`: who reviewed and when, the sha256 of
   the rubric and both proposal files, and for every proposal in order its two verdicts and notes, the final verdict
   (`accept`, `reject`, `uncertain`, `relabel` with `A_To`, or `merge` with `A_Pair`) and the adjudicator's reason.
   `review.py apply` writes the site's files from it. `review.py check`, pytest and Vitest fail when those files
   differ from what the review says, or when the rubric or the proposals changed after it.

What reaches the site:

- An accepted box, as the detector wrote it: `S_Src: "gdino"` with its `S_Conf`.
- A kept relabel, as `S_Src: "review"`. `S_Label` is the label the review gave it; `S_From` and `S_FromConf` are the
  label it was proposed for and the detector's score for that phrase. It has no `S_Conf`: the detector never scored
  the new label, so no score passes for confidence in it. BBOX shows review boxes while `bbox.minConf` is at or below
  the run's `D_BoxThr` (0.25), the only floor their proposal cleared, and hides them above it. `/dev/analysis/` marks
  each one as relabelled, with the label and score it came from.
- `hand` boxes, untouched.

Rejected, uncertain and merged boxes stay in `proposals/` and `review.json` only.

What the review does not do:

- The crop verdict file alone does not add missed objects or move edges. The current full-frame review reports
  omissions and geometry problems for a new staged proposal revision.
- It does not judge RAM++'s frame tags (`frameTags` in `tags.json`), only boxes.
- It drops every uncertain box, so labels whose cue is often hidden, such as older person, lose right boxes with the
  wrong ones.
- Its reviewers are AI agents reading pixels against a rubric. Their verdicts are a careful reading, not ground truth.

Rulings where the rubric left a gap, applied to every box they touch:

- A dense crowd is not `tag:person`, which is one person or a few; crowds are `tag:crowd`. Nor is a box over half a
  market street, stalls and all.
- The green double-decker on R18 to R22 is a tram: an upper-deck window row and one central headlight. A box showing
  only a vehicle's lettered lower front with twin headlights, as on R30 to R36, is uncertain: too cropped to tell a
  minibus from a van.
- A lettered board relabels to neon sign when it is plainly a shop or street signboard (招牌), otherwise to Chinese
  characters.
- The retro film poster on R37 to R48 is an old poster; the likeness is not sure enough for Bruce Lee. The yellow
  kung-fu prints lettered BRUCE LEE on R01 to R04 are Bruce Lee.
- The man seen from behind with a backpack on R27 to R36 grips a bamboo pole across his shoulders: a porter.
- The green-canopied cart seen from behind on R24 to R29 is the rickshaw of R03 to R12; nothing shows a motor.
- A person who fits two labels, such as an older woman with a shoulder pole, relabels to the one whose cue the box
  shows most surely.
- A rider seen from behind, boxed as older person, is uncertain, not relabelled: an unreadable age makes the label
  unreadable, not wrong, and a relabel needs a wrong label.

## Leo's labels

`stats.json` holds 26 count labels: the four from before, then Leo's 23 in his order, with his 外賣員 kept as
`delivery-worker`. Each label has three names:

- `L_Name`, short English for chips and rows;
- `L_NameHant`, Leo's Traditional Chinese exactly as he wrote it, only on his labels. Hello Kitty keeps its own name
  and has none. The parser refuses it on a RAM++ tag, whose Chinese is RAM++'s own Simplified `L_NameZh`. The older
  bilingual names "Neon 招牌" and "舞獅 Lion dance" stay as they were, in `L_Name`;
- `L_Prompt`, the phrase only the detector reads.

The run records the phrase it boxed for each label in `D_Prompts`, and the build refuses a count label that is missing
from it or whose `L_Prompt` has changed since. So a label with no boxes is known to have run and found nothing.

| Label | `L_NameHant` | `L_Name` | `L_Prompt` | Distractors |
|---|---|---|---|---|
| `neon-sign` | | Neon 招牌 | neon sign | |
| `chinese-chars` | | Chinese characters | chinese characters | |
| `delivery-worker` | 外賣員 | Delivery rider | delivery rider with delivery box | person |
| `lion-dance` | | 舞獅 Lion dance | lion dance | |
| `minibus` | 小巴 | Minibus | minibus | taxi |
| `taxi` | 的士 | Taxi | taxi | minibus |
| `tram` | 電車 | Tram | double-decker tram | minibus, bus |
| `hawker-stall` | 小販攤檔 | Stall | hawker stall | neon sign |
| `air-conditioner` | 冷氣機 | Air con | air conditioner | |
| `old-building` | 舊樓 | Old building | old tenement building | |
| `bruce-lee` | 李小龍 | Bruce Lee | bruce lee | neon sign, lion dance |
| `hello-kitty` | | Hello Kitty | hello kitty | |
| `laundry` | 晾衣服 | Laundry | clothes hanging to dry | |
| `qipao` | 旗袍 | Qipao | qipao dress | person, car |
| `plastic-toys` | 塑膠玩具 | Plastic toys | plastic toys | |
| `lantern` | 燈籠 | Lantern | lantern | |
| `joss-paper` | 冥紙 | Joss paper | joss paper | sign |
| `fish-tank` | 魚缸 | Fish tank | fish tank | car, bus |
| `porter` | 擔挑力夫 | Porter | porter carrying a shoulder pole | person |
| `rickshaw` | 人力車 | Rickshaw | rickshaw | motorcycle, minibus |
| `siu-mei` | 燒味 | Siu mei | roast meat | lion dance |
| `bamboo-scaffolding` | 竹棚 | Scaffolding | bamboo scaffolding | neon sign, clothes |
| `calendar` | 日曆 | Calendar | calendar | sign |
| `altar` | 祭壇 | Altar | altar | car, bus, lion dance |
| `vintage-poster` | 舊海報 | Old poster | vintage poster | neon sign |
| `older-person` | 老人家 | Older person | elderly person | young person |

No phrase is a RAM++ tag phrase, so the tag pass is unchanged by them (a test checks).

### How the phrases were chosen

Every candidate phrase ran on frames 01, 12, 22, 37 and 48, filtered as `run.py` filters, and every box was looked at.
A second round on frames 10, 34, 37 and 39 covered what those lack: riders, porters, fish tanks, laundry and
scaffolding. The rule: a distractor stays only where it removed a pattern of wrong boxes without losing a box the pilot
had shown to be right. A more concrete phrase stays only where it named the same thing.

- **Delivery rider.** "food delivery worker", the phrase the label had before, mostly boxed other pedestrians and men
  carrying shoulder poles. Eight phrasings ran on frames 01, 10, 22, 34, 37, 39 and 48, which hold riders and porters.
  The 76 distinct boxes they made were each judged once, blind to phrase and score: 13 riders with a delivery box or
  bag, 10 porters, 50 other people, 3 not people. At 0.25 or more:

  | Phrase, distractors | Riders of 13 | Porters | Other people | Not people | Riders' share |
  |---|---|---|---|---|---|
  | food delivery worker, person (before) | 8 | 10 | 46 | 1 | 8 of 65 |
  | food delivery rider, person | 4 | 6 | 14 | 0 | 4 of 24 |
  | food delivery rider | 6 | 8 | 26 | 1 | 6 of 41 |
  | delivery rider with insulated delivery bag, person | 5 | 4 | 6 | 0 | 5 of 15 |
  | delivery rider with delivery box, person | 8 | 1 | 3 | 1 | 8 of 13 |
  | the same three, plus porter carrying a shoulder pole | 0, 2 and 8 | 4, 4 and 1 | 8, 5 and 3 | 0 | |

  "delivery rider with delivery box" finds as many riders as before with a fifth of the boxes; it boxes 1 porter where
  the old phrase boxed 10. Its riders score 0.26 to 0.43, 2 of the 8 at 0.35 or more. It still misses most: about 6
  riders are visible on each of R37 and R39, and it finds 2 on each (the old phrase found 4 and 3 there, among 11 and
  10 wrong boxes), though it finds 2 on R48, where the old phrase found none.
- **Minibus, taxi.** "minibus" alone boxed R01's red taxi at 0.55, above R01's green minibus at 0.31; "bus" beside it
  raised the taxi to 0.64. With "taxi" beside it, the minibus leads at 0.46 and the taxi falls to 0.39. "taxi" with
  "minibus" beside it made one box on the pilot frames, R01's, at 0.57.
- **Tram.** "tram" with "minibus" beside it boxed R01's green minibus at 0.37, above R01's tram at 0.27; with "minibus"
  and "bus" it found nothing. "double-decker tram", which every Hong Kong tram is, with "minibus" and "bus" beside it
  raises R01's tram to 0.43 but still boxes green minibuses: 0.41 on R01, 0.55 on R10, 0.52 on R34, 0.38 on R37,
  0.47 on R39. No phrase or distractor kept the tram and lost the minibuses.
- **Lion heads** draw other phrases: "hanging roast duck" boxed them at 0.60 on R37 and 0.59 on R22, and "hello kitty"
  at 0.46 and 0.40, above R01's one Hello Kitty poster at 0.32. "lion dance" beside "hello kitty" lowers the lion heads
  only to 0.41 and 0.32 and loses the poster, so Hello Kitty has no distractor. For siu mei, "roast meat" (燒味 are
  roast meats, not only duck) with "lion dance" beside it made no box on the pilot frames.
- **Vehicles and people** draw objects the frames may lack. "fish tank" boxed R01's taxi at 0.39 and minibus fronts at
  0.26 to 0.41; car and bus distractors remove all but one, on R34 at 0.27. No phrase found the fish tanks on R39, and
  "aquarium" found nothing at all. "altar" boxed R01's taxi at 0.32 and a minibus; "rickshaw" boxed delivery riders'
  scooters at 0.27 to 0.32 and a minibus; "qipao dress" boxed pedestrians in T-shirts at 0.25 to 0.30, and
  "cheongsam" boxed vehicles. Each now has the distractors those boxes went to.
- **Porter.** Alone it made 24 boxes on the eight pilot frames, many on ordinary walkers. With "person" beside it, it
  made 11 and kept the porters on R10 (0.30), R34 (0.39, 0.33) and R48 (0.35).
- **Older person.** "elderly person" alone made 74 boxes on five pilot frames, 5 to 22 a frame, most on people of any
  age. With "young person" beside it, it made 20, a little under half on older people. "old person with gray hair"
  was more precise, about 5 of 7, but narrows the label to people whose hair shows, so it is not used.
- **Signs** draw other phrases. "bruce lee" boxed a neon sign on R01 at 0.31, and never R01's Bruce Lee posters, which
  "vintage poster" boxes. "wall calendar" boxed up to 4 things a frame at up to 0.36; "calendar" with "sign" beside it,
  one, on R01 at 0.25. "lantern" boxes real lanterns on R01, R37 and R39 at 0.32 to 0.46 and keeps no distractor:
  "neon sign" beside it cut R37's boxes from 11 to 5.
- **Kept from the first phrase:** "air conditioner" (on R01, six small wall units at 0.25 to 0.30; at that size some
  may be windows), "clothes hanging to dry", "plastic toys", "bamboo scaffolding" apart from its distractors and
  "vintage poster". "old tenement building" names what 舊樓 means in Hong Kong and boxed R22's block of flats at 0.47.

## config.json

| Key | Value | What it does |
|---|---|---|
| `tagSize` | 384 | RAM++'s input size, as trained |
| `boxThreshold` | 0.25 | Grounding DINO's box score floor, so the lowest score committed. Leo chose 0.25 for BBOX's `bbox.minConf` (pr-26) with every label shown, so the site draws every box the review keeps |
| `textThreshold` | 0.2 | the floor for a box's best phrase token |
| `nmsIou` | 0.5 | class-wise NMS overlap |
| `maxTextTokens` | 256 | the text encoder's limit, special tokens included |
| `maxBoxArea` | 0.5 | boxes over half the frame are dropped |
| `distractors` | 17 labels' lists, as in the table under "Leo's labels" | extra phrases in a count label's pass whose boxes are dropped |
| `hide` | `[]` | RAM++ tag ids Leo asks to drop, such as `"tag:collage"` |
| `palette` | 12 colors | RAM++ tag colors, picked by a hash of the tag id; Leo's labels keep his |

Leo's labels, phrases and colors live in `content/<view>/stats.json`. `L_Prompt` is required on each count label,
lowercase, without periods or extra spaces, because the run stops on a phrase it would have boxed as something else.

## The committed run

Finished 15 Dec 2026, 14:47 HKT, on the worker VM: 4 vCPUs (Intel Xeon), 16 GB, Linux 6.12 x86-64, Python 3.12.3,
torch 2.5.1+cpu, torchvision 0.20.1+cpu, transformers 4.55.4, timm 0.4.12, with the weights already in the Hugging
Face cache. Frame numbers are the true order.

| | |
|---|---|
| Wall time | 1 h 38 min 25 s, nearly all of it Grounding DINO's 27 passes a frame (one for the tags, one per label), about 4 s each |
| Peak memory | 2926 MB resident |
| RAM++ | 662 tags over the 50 frames from 46 distinct tags: 21 to 29 a frame through R12, 6 to 13 from R13, where `collage`, `art` and `image` appear |
| Boxes on tags | 1033 proposed at 0.25 or more, 356 at 0.35 or more, 942 of them on `person`; 868 kept by the review |
| Boxes on Leo's labels | 1281 proposed at 0.25 or more, 458 at 0.35 or more; 803 after the review, still on every frame; each label below |
| Output | the site's `tags.json` 17.6 KB gzip (budget 200 KB) and `stats.json` 11.7 KB gzip, measured as `pnpm size` measures; the proposals were 19.6 KB and 17.2 KB. Neither `proposals/` nor `review.json` (38.8 KB gzip) is shipped |

The first run (03:12 HKT) had the first four labels. Leo then renamed the stills for rounds 24 to 50 to their true
order, and the output moved with them by each still's sha256 (`E_Hash`); a full rerun on the renamed stills (12:10
HKT) reproduced both files byte for byte apart from `D_At`. This run added Leo's 22 other labels and the delivery
rider's new phrase. The RAM++ tags, every tag box and the boxes on neon sign, chinese characters and lion dance came
out byte for byte as in the 03:12 run: each pass depends only on its own prompt and the still.

### The review

Finished 15 Dec 2026, 16:25 HKT, as "Reviewing the boxes" describes, on 118 sheets of all 2314 proposals.

| | |
|---|---|
| Passes agreed | 2138 of 2314 (92%): 1145 of the 1281 boxes on Leo's labels, 993 of the 1033 tag boxes |
| Disagreements | 176, each settled by the adjudicator; the most were on person (40), air con (35), older person (22) and plastic toys (12) |
| Agreed verdicts overridden | 3: the crowd box on R05, and two rejects the audit found should have been relabels |
| Pairs looked at | 225 relabels had nominees; every one showed the same object as one of them, so 213 merged and 12 kept their group's place, having no accepted box for the target label |
| Audit | 60 agreed verdicts drawn at random (seed 20261215). All 60 judged the box rightly; 2 rejects, a porter on R35 and the rickshaw on R25, should have been relabels onto objects already kept, and were overridden with no change to the counts |
| Final verdicts | 1609 accept, 62 relabel, 213 merge, 168 reject, 262 uncertain |

| Label | Proposed | Passes agreed | Accepted | Rejected | Uncertain | Relabelled away | Relabels kept on it | On the site |
|---|---|---|---|---|---|---|---|---|
| Neon 招牌 | 245 | 240 | 230 | 9 | 1 | 5 | 13 | 243 |
| Chinese characters | 86 | 81 | 74 | 0 | 0 | 12 | 3 | 77 |
| Delivery rider | 79 | 74 | 52 | 20 | 1 | 6 | 2 | 54 |
| 舞獅 Lion dance | 41 | 38 | 19 | 0 | 8 | 14 | 1 | 20 |
| Minibus | 71 | 62 | 42 | 1 | 0 | 28 | 1 | 43 |
| Taxi | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 2 |
| Tram | 52 | 44 | 9 | 0 | 7 | 36 | 5 | 14 |
| Stall | 4 | 4 | 3 | 0 | 0 | 1 | 7 | 10 |
| Air con | 52 | 17 | 8 | 2 | 42 | 0 | 0 | 8 |
| Old building | 24 | 24 | 24 | 0 | 0 | 0 | 0 | 24 |
| Bruce Lee | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 8 |
| Hello Kitty | 63 | 52 | 7 | 2 | 5 | 49 | 0 | 7 |
| Laundry | 12 | 12 | 2 | 0 | 10 | 0 | 0 | 2 |
| Qipao | 4 | 4 | 1 | 1 | 0 | 2 | 0 | 1 |
| Plastic toys | 58 | 46 | 0 | 8 | 10 | 40 | 0 | 0 |
| Lantern | 139 | 137 | 129 | 4 | 6 | 0 | 0 | 129 |
| Joss paper | 10 | 10 | 0 | 0 | 0 | 10 | 0 | 0 |
| Fish tank | 10 | 8 | 0 | 6 | 0 | 4 | 0 | 0 |
| Porter | 62 | 55 | 39 | 9 | 12 | 2 | 0 | 39 |
| Rickshaw | 11 | 9 | 11 | 0 | 0 | 0 | 9 | 20 |
| Siu mei | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Scaffolding | 16 | 16 | 15 | 1 | 0 | 0 | 0 | 15 |
| Calendar | 5 | 4 | 0 | 1 | 0 | 4 | 0 | 0 |
| Altar | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| Old poster | 56 | 49 | 14 | 0 | 9 | 33 | 12 | 26 |
| Older person | 178 | 156 | 60 | 10 | 108 | 0 | 1 | 61 |

"Relabelled away" counts kept and merged relabels; "Relabels kept on it" counts relabels from other labels and from
tags that became this label's boxes. Of the tag boxes, 868 were accepted (788 on person), 93 rejected, 43 uncertain,
and 29 relabelled to Leo's labels (21 kept, 8 merged): pictures of people that are Bruce Lee prints or old posters,
and signs that are shop signboards. Labels that lost most of their boxes lost them to what the proposals' samples
already showed: lion heads, minibuses and trams boxed as Hello Kitty and plastic toys, signboards boxed as joss paper
and old posters. Air con and older person lost theirs mostly to uncertain: wall units too small to tell from window
boxes, and people whose age doesn't show.

### What the proposals were

Every proposal is the detector's box, before review. To see what they are, up to 8 boxes per label were drawn at random
from each score band, 0.25 to 0.30, 0.30 to 0.35 and 0.35 or more, and judged by eye. "About right" scales each
band's share to the band's size; a box that could not be judged, such as a person seen from behind for "older
person", counts as not right. These are one reviewer's judgments on samples, not ground truth. They are why the review
exists: no floor in the last column removes the wrong boxes of tram, Hello Kitty or delivery rider, so the review
judges every box instead, and the site shows every label from 0.25, as Leo chose.

| Label | Boxes | 0.35 or more | Frames | Right in the samples, by band | About right | The wrong boxes | A floor that would help |
|---|---|---|---|---|---|---|---|
| Neon 招牌 | 245 | 120 | 50 | 6/8, 6/8, 8/8 | 214 | minibus windows, a van front | 0.25 |
| Chinese characters | 86 | 19 | 49 | 8/8, 8/8, 8/8 | 86 | | 0.25 |
| Delivery rider | 79 | 27 | 49 | 6/8, 3/8, 2/8 | 37 | the rickshaw on R24 to R30 at 0.40 to 0.45, stall workers, van fronts | none: the wrong boxes score higher |
| 舞獅 Lion dance | 41 | 12 | 30 | 2/8, 5/5, 7/8 | 22 | minibuses, trams, the Hello Kitty poster, an orange inset | 0.30 |
| Minibus | 71 | 45 | 43 | 2/8, 4/8, 4/8 | 32 | R04 to R08's tram, the rickshaw, lion heads, the taxi | 0.30 |
| Taxi | 2 | 2 | 2 | 2/2 at 0.35 or more | 2 | | 0.25 |
| Tram | 52 | 37 | 43 | 2/7, 0/8, 1/8 | 7 | green minibuses, van fronts, the rickshaw | none |
| Stall | 4 | 0 | 3 | 2/3, 1/1 | 3 | a tram | 0.25 |
| Air con | 52 | 1 | 15 | 3/8, 2/8, 0/1 | 17 to 52 | none off target; most are wall units too small to tell from window boxes | 0.25 |
| Old building | 24 | 5 | 16 | 8/8, 5/5, 5/5 | 24 | | 0.25 |
| Bruce Lee | 0 | 0 | 0 | | | | |
| Hello Kitty | 63 | 19 | 38 | 3/8, 1/8, 0/8 | 11 | lion heads, minibuses, van fronts, trams | none: all 19 boxes at 0.35 or more are wrong |
| Laundry | 12 | 7 | 11 | 2/4, 0/1, 0/7, with 10 unclear | 2 to 12 | none off target; on R01 to R09 the clothes may be a stall's stock | 0.25 |
| Qipao | 4 | 1 | 3 | 0/3, 1/1 | 1 | an older woman, a porter | 0.35 keeps R02's red qipao |
| Plastic toys | 58 | 1 | 32 | 0/8, 0/8, 0/1 | 0 | lion heads, Deliveroo boxes, minibuses, van fronts | 0.39 hides them all |
| Lantern | 139 | 63 | 20 | 8/8, 8/8, 7/8 | 131 | an orange inset | 0.25 |
| Joss paper | 10 | 0 | 10 | 0/3, 0/7 | 0 | the 許留山 and 義順牛奶 neon signs | 0.34 hides them all |
| Fish tank | 10 | 1 | 10 | 0/7, 0/2, 0/1 | 0 | van fronts, minibuses, the rickshaw | 0.36 hides them all |
| Porter | 62 | 28 | 43 | 3/8, 6/8, 8/8 | 49 | the rickshaw, a stall worker, walkers | 0.30 |
| Rickshaw | 11 | 3 | 11 | 0/1, 6/7, 3/3 | 9 | 2 unclear, a cart with a lion's face | 0.25 |
| Siu mei | 0 | 0 | 0 | | | | |
| Scaffolding | 16 | 3 | 14 | 3/4, 8/8, 3/3 | 15 | R01's hanging clothes | 0.25 |
| Calendar | 5 | 0 | 5 | 0/5 | 0 | neon signs, a van front, a tram | 0.26 hides them all |
| Altar | 1 | 0 | 1 | 0/1 | 0 | a van front | 0.28 hides it |
| Old poster | 56 | 1 | 22 | 4/8, 0/8, 0/1, with 2 unclear | 18 | hand-painted shop signboards on R05 to R14; the Hello Kitty poster is unclear | none: the signboards score higher |
| Older person | 178 | 63 | 50 | 1/8, 1/8, 4/8, with 12 of 24 unclear | 46 to 135 | young people, delivery riders, people on motorbikes | 0.35 |

The neon sign, chinese characters and lion dance samples were drawn when those labels first ran; their boxes have not
changed since.

Wrong boxes the phrases could not remove, on all 50 frames:

- **Tram** boxes green minibuses: 47 of its 52 boxes sit on a minibus box (overlap of half or more), and the minibuses
  score up to 0.55, above the trams on R02, R08 and R09. No phrase or distractor tried kept the trams and lost them.
- **Hello Kitty** boxes lion heads, minibuses and van fronts at up to 0.50, all 19 of its boxes at 0.35 or more; the
  real poster on R01 to R04 scores 0.25 to 0.33. Distractors that remove the lion heads also remove the poster.
- **Delivery rider** boxes the rickshaw on R24 to R30 at 0.40 to 0.45, above most real riders (0.25 to 0.44); "rickshaw"
  beside it does not remove them.

For these three, no score floor separates right boxes from wrong. Plastic toys, joss paper, fish tank, calendar and
altar are wrong throughout but score below 0.39. Many boxes sit on one object under two labels: older person and
porter share 49 (the porters are mostly older), minibus and tram 47, Hello Kitty and minibus 37, Hello Kitty and lion
dance 29. The review keeps such an object under each label that is right for it, so an older porter counts under
both, and moves the rest to the right label, once, as "The review" counts. `/dev/analysis/` lists
each box the site shows, with its score or the label and score it was relabelled from.

Levers for Leo: the phrase in `L_Prompt`, a distractor in `config.json`, a rule in `rubric.json` (which voids the
review until it is done again), and `bbox.minConf` on the site.
