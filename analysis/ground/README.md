# Tags and boxes: RAM++ and Grounding DINO

`run.py` tags every still of a view with RAM++ and boxes the tags and Leo's count labels with Grounding DINO. It writes
`content/<view>/tags.json` (RAM++ tags, their boxes and the run block) and the `gdino` events of
`content/<view>/stats.json` (boxes on Leo's labels). Both models run offline on the CPU; the committed output is what
the UI reads.

```sh
analysis/setup.sh                                                   # once: uv venvs for both scripts
analysis/ground/.venv/bin/python analysis/ground/run.py             # --view hk.nano-banana-pro --threads 4
analysis/ground/.venv/bin/python -m pytest analysis/tests           # the tagger, the grounder and the committed run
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

## Per still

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
   frame are dropped. `S_Conf` is the box score with 3 decimals. A rerun replaces only `gdino` events in `stats.json` and
   keeps its labels and any `hand` events.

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
| `boxThreshold` | 0.25 | Grounding DINO's box score floor, so the lowest score committed. Leo chose 0.25 for BBOX's `bbox.minConf` (pr-26) with every label shown, so the site draws every box kept here |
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
| Boxes on tags | 1033 at 0.25 or more, 356 at 0.35 or more; 942 of them on `person` |
| Boxes on Leo's labels | 1281 at 0.25 or more, 458 at 0.35 or more, on every frame; each label below |
| Output | `tags.json` 19.6 KB gzip (budget 200 KB), `stats.json` 17.2 KB gzip, measured as `pnpm size` measures |

The first run (03:12 HKT) had the first four labels. Leo then renamed the stills for rounds 24 to 50 to their true
order, and the output moved with them by each still's sha256 (`E_Hash`); a full rerun on the renamed stills (12:10
HKT) reproduced both files byte for byte apart from `D_At`. This run added Leo's 22 other labels and the delivery
rider's new phrase. The RAM++ tags, every tag box and the boxes on neon sign, chinese characters and lion dance came
out byte for byte as in the 03:12 run: each pass depends only on its own prompt and the still.

### What the boxes are

Every box is the detector's proposal, unreviewed. To see what they are, up to 8 boxes per label were drawn at random
from each score band, 0.25 to 0.30, 0.30 to 0.35 and 0.35 or more, and judged by eye. "About right" scales each
band's share to the band's size; a box that could not be judged, such as a person seen from behind for "older
person", counts as not right. These are one reviewer's judgments on samples, not ground truth, and the floors are
suggestions: the site shows every label from 0.25, as Leo chose.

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
dance 29. `/dev/analysis/` lists each box with its score.

Levers for Leo: the phrase in `L_Prompt`, a distractor in `config.json`, and `bbox.minConf` on the site.
