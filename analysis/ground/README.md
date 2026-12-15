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
01, 13, 37, 41 and 48, boxes at the BBOX default floor of 0.35:

| Prompt | neon sign | chinese characters | food delivery worker | lion dance |
|---|---|---|---|---|
| tags and labels together, frame 37 | 1 | 0 | 1 | 0 |
| each label alone, frame 37 | 7 | 1 | 9 | 1 |

Alone, a phrase finds more, including things that are not there: "food delivery worker" boxed ordinary pedestrians
(2 at 0.35 or more on frame 01, which has no riders). The `person` distractor absorbs them: frame 01 drops to 0, and
frame 37 keeps 6 of its riders. "chinese characters" alone returned one box over the whole frame on frames 13, 37 and
41; `maxBoxArea` 0.5 drops it, and every box like it on tags such as `city` or `collage`. Each label pass costs about
4 s a frame on the CPU.

## config.json

| Key | Value | What it does |
|---|---|---|
| `tagSize` | 384 | RAM++'s input size, as trained |
| `boxThreshold` | 0.25 | Grounding DINO's box score floor; BBOX filters higher with `bbox.minConf` (0.35) |
| `textThreshold` | 0.2 | the floor for a box's best phrase token |
| `nmsIou` | 0.5 | class-wise NMS overlap |
| `maxTextTokens` | 256 | the text encoder's limit, special tokens included |
| `maxBoxArea` | 0.5 | boxes over half the frame are dropped |
| `distractors` | `{"delivery-worker": ["person"]}` | extra phrases in a count label's pass whose boxes are dropped |
| `hide` | `[]` | RAM++ tag ids Leo asks to drop, such as `"tag:collage"` |
| `palette` | 12 colors | RAM++ tag colors, picked by a hash of the tag id; Leo's labels keep his |

Leo's labels, phrases and colors live in `content/<view>/stats.json` (`L_Prompt` is required on each count label).

## The committed run

Finished 15 Dec 2026, 03:12 HKT, on the worker VM: 4 vCPUs (Intel Xeon), 16 GB, Linux 6.12 x86-64, Python 3.12.3,
torch 2.5.1+cpu, torchvision 0.20.1+cpu, transformers 4.55.4, timm 0.4.12, with the weights already in the Hugging
Face cache.

Leo then renamed the stills for rounds 24 to 50 to their true order. The output moved with them by each still's sha256
(`E_Hash`), with `E_At` and `S_At` the only change, so `D_At` still dates this run. A full rerun on the renamed stills
(15 Dec 2026, 12:10 HKT) reproduced both files byte for byte apart from `D_At`. Frame numbers below are the true order.

| | |
|---|---|
| Wall time | 18 min 41 s, nearly all of it Grounding DINO's five passes a frame (one for the tags, one per label) |
| CPU time | 52 min user, 18 min system, 4 threads |
| Peak memory | 2925 MB resident |
| RAM++ | 662 tags over the 50 frames from 46 distinct tags: 21 to 29 a frame through R12, 6 to 13 from R13, where `collage`, `art` and `image` appear |
| Boxes on tags | 1033 at 0.25 or more, 356 at 0.35 or more; 942 of them on `person` |
| Boxes on Leo's labels | 820 at 0.25 or more; at BBOX's 0.35: neon sign 120, chinese characters 19, food delivery worker 100, lion dance 12, at least one on every frame, 14 on R37 |
| Output | `tags.json` 18.3 KB gzip (budget 200 KB), `stats.json` 9.3 KB gzip |

Leo's labels, checked by eye on frames 01, 07, 22, 24, 37 and 48 at 0.35: neon-sign boxes sit on the signs.
Delivery-worker boxes find R37's Foodpanda and Deliveroo riders, plus a few pedestrians that slip past the `person`
distractor. Lion-dance boxes at 0.60 and 0.59 on R22 and R24 are the lion heads; the ones at 0.37 and 0.36 on R35 and
R36 are an orange inset. "chinese characters" rarely boxes the characters themselves, because Grounding DINO reads the
signs as signs. Useful levers for Leo: the phrase in `L_Prompt`, a distractor in `config.json`, and `bbox.minConf` on
the site.
