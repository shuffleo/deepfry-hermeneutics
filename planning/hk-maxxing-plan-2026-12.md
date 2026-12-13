# HK-Maxxing / *Damnatio memoriae* — plan

Moved here 10 December 2026 from the wrap-up plan on
[shuffleo/reel-yau-ma-tei PR #6](https://github.com/shuffleo/reel-yau-ma-tei/pull/6)
(`planning/wrap-up-plan-2026-12.md` on branch `cursor/wrap-up-plan-2026-12-a5b7`).
Leo asked that this slice live in `shuffleo/hk-maxxing`. The copy in the réel
repo is **not** deleted here; Leo decides when that original can go.

This file is the HK-Maxxing sections of that wrap-up: original **§2**, the
HK-Maxxing rows of **§3** (sequencing vs the LocalHost deadline), and the
HK-Maxxing questions from **§4**. Réel wrap-up tasks and the walking-agent
POC stay in the réel repo. They are not restated here.

Planning only. Do not implement from this file until Leo picks a slice.
Do not deploy, publish, submit, or delete anything. Do not copy Drive
originals into git until Leo says so.

**LocalHost open call:** [localhost-hk.xyz](https://localhost-hk.xyz/) —
*WHOSE DATA? WHOSE HONG KONG?* Applications close **27 December 2026, 23:59 HKT**.
English only. Email `admin@localhost-hk.xyz`, subject `LocalHost Open Call Submission`.

**Effort key (not calendar time).** S = small focused change. M = one bounded
feature or a pass of polish. L = a new interaction or a new site scaffold.

---

## 2. HK-Maxxing / *Damnatio memoriae* — plan

### 2.1 What we found (10 Dec 2026; repo/Drive notes updated same day)

**Repo exists.** Leo created private [`shuffleo/hk-maxxing`](https://github.com/shuffleo/hk-maxxing)
on 10 Dec 2026 (default branch `main`). This file lives there. Do not
scaffold `site/`, commit originals, or deploy from this planning pass.

Notion page, status *In progress*, group *Mean HK Identity*, edited 9 Dec 2026:

- https://app.notion.com/p/4289786d637a80d898ebdad2ec0c2add
- Prompt: “A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing.”
- Then: “50x Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong”
- Then: “50x Try harder. Add more China-ness to the mix. Make the image super China”
- Link: [Gemini – Neon HK-Maxxing](https://share.gemini.google/KnQ0mHD2sS8O) (fetch from this environment returned 500; almost certainly login-walled)

Context brief (Leo, 10 Dec): 50 Nano Banana Pro images from Gemini; AI-glitchy /
model-collapse-ish; “50” answers 五十年不變; inspired by Réel. Desired site:
morphing glitchy video with pause frames, forensic lens, data viz, annotation;
maybe a 50-round blur/unblur telephone game.

**Drive folder (found 10 Dec 2026; the réel wrap-up pass had none):**

- Name: `hk-maxxing damnatio_memori`
- URL: https://drive.google.com/drive/folders/128ugdyc1mN_qjnxY5-If2oVVxB7m_oaR
- Owner: Leo Lau
- Contents listed this pass: **50** JPEG files, all
  `Gemini_Generated_Image_*.jpeg`, modified **8 Dec 2026**. No subfolders in
  the listing. Filenames are Gemini hashes, not round IDs (`i0001` …).
- That count does **not** close 50 vs 100. Notion still has two “50x” blocks
  (Hong Kong-ness, then China-ness). The folder currently holds 50 stills.
  Whether a second series exists elsewhere is unknown. Images are **not**
  in this git repo.

Adjacent Notion projects (*Average HK Visuals*, *剎那*) are sibling ideas in
*Mean HK Identity* / *Mirrors / Screen Loops* — do not merge them unless Leo
says so.

Workflowy JS list was **not** found in Notion. Brief names: Codrops depth
gallery, infinite canvas, GSAP, Three.js, Theatre.js.

### 2.2 Concept (for the site, not the LocalHost proposal)

*Damnatio memoriae*: erasure of a public image. HK-Maxxing runs the opposite
and the same move at once — pile on 港風 until the model collapses, then pile
on 中風 until Hong Kong is overwritten. Fifty steps as 五十年. The site is a
forensic player of that overwrite, not another latent-space explorer.

Keep it a **different URL and repo** from Réel. Steal patterns (static JSON,
R2, short IDs, Plot for charts), not the 216 KB `main.js` explorer.

### 2.3 Proposed repo structure (repo exists; do not scaffold yet)

Name is `shuffleo/hk-maxxing` (private, like Réel). Alternative
`damnatio-memoriae` was considered in the wrap-up; Leo already picked this
name. Do not rename unless Leo asks.

```text
hk-maxxing/
  README.md
  planning/
    hk-maxxing-plan-2026-12.md   # this file (moved from réel PR #6)
    prompting-log.md             # Gemini share, round notes, 港風 vs 中風
  docs/
    data-schema.md
    deployment-runbook.md
  site/                       # Cloudflare Pages output
    index.html
    assets/
      css/styles.css
      js/                     # vanilla modules; no explorer monolith
      data/
        iterations.v1.json    # 50 (or 100) image records
        annotations.v1.json   # Leo-authored first
        index-manifest.json
      images/
        iterations/I0001.jpg …  # derived stills, not raw Gemini dumps
        placeholders/           # tiny blur-ups
      vendor/                 # pinned GSAP / Three only if not CDN
  data/                       # private originals, EXIF, prompt dumps
    originals/                # gitignored or Git LFS
    manifests/conversion.json
  scripts/                    # resize, hash, validate, optional R2 upload
  tests/
  wrangler.toml               # pages_build_output_dir = "./site"
  package.json                # test + validate; not a bundler unless Vite is chosen
```

Ignore `media/` / `data/originals/` like Réel. Do not commit raw 4K Gemini
dumps if a 1600px JPEG sidecar is enough for the player.

### 2.4 Tech stack (considering Leo’s named libraries)

Goal: one small site a reviewer can scrub. Prefer **one** motion engine.

| Layer | Recommendation | Why |
|---|---|---|
| Host | Cloudflare Pages + optional R2, same as Réel | Leo already has the account; static fits 50 images. |
| Page | Vanilla HTML/JS modules **or** Vite + vanilla. No React unless Leo insists. | Réel already forbids React in the explorer. Don’t start a second framework war. |
| Playback / morph | **GSAP timeline** (pause, seek, reverse, labels at each of 50 frames) + CSS/WebGL crossfade | Named by Leo. Pause-frames are a timeline problem. `gsap.timeline({ paused: true })` + a scrubber. |
| 3D / depth | **Three.js** only if the depth-gallery path is chosen as the hero | Codrops atmospheric depth gallery (planes on Z, scroll = camera Z) maps cleanly to 50 iterations. |
| Spatial alt | Codrops **Infinite Canvas** as a Lab view, not the home view | Already vendored in Réel UI Kit; steal the *chunk idea*, not the iframe. |
| Sequencer / forensic | **Theatre.js** as optional studio for Leo, not for visitors | Good for timing the glitch and pause holds. Ships extra UI. Phase 2, not Phase 1. |
| Charts | Observable Plot 0.6.x, same pin as Réel | One charting decision across both works. |
| Annotation | Committed JSON + overlay. No visitor writes in Phase 1. | Deadline. Visitor auth is a product. |
| Images | Pages for ≤50 compressed JPEGs; R2 if originals stay large | 50 files do not need a bucket on day one. |

**Phase 1 hero (default if Leo does not pick):** a full-viewport **GSAP
scrubber**: image N crossfades to N+1, tick marks for each round, spacebar
pause, click a tick to inspect. Depth gallery is Phase 2 if the scrubber
feels too flat. Infinite canvas is Lab. Theatre.js is Leo’s editing desk.

**Do not** copy Réel’s four-space explorer. Do not add Rapier, Next islands,
or VFX-JS unless a single glitch pass needs it.

### 2.5 Data model

Runtime JSON camelCase (match Réel public artifacts). Analysis tables use
short feature names (`I_Id`, `A_Id`, …).

**`iterations.v1.json`** — one row per still. Identity is immutable.

| Field | Analysis name | Notes |
|---|---|---|
| `id` | `I_Id` | `i0001` … `i0050` (or `i0100` if both 港 and 中 series exist). Never recycle. |
| `round` | `I_Round` | 1–50 (or 1–50 per series). |
| `series` | `I_Series` | `hk` or `cn` or `hk-then-cn`. **Unknown until Leo confirms** whether Notion’s two “50x” blocks are one sequence or two. |
| `parentId` | `I_ParentId` | Previous still; `null` on round 1. Encodes the telephone chain. |
| `prompt` | `I_Prompt` | Exact Gemini instruction for that round. |
| `seedPrompt` | `I_Seed` | The maximalist kitsch opener. |
| `model` | `I_Model` | e.g. `nano-banana-pro` / Gemini image id Leo actually used. |
| `thumb` | `I_Thumb` | Pages path. |
| `full` | `I_Full` | Pages or R2 key. |
| `sha256` | `I_Hash` | Source file. |
| `width` / `height` | `I_W` / `I_H` | Pixel size of the committed still. |
| `note` | `I_Note` | Optional Leo caption for the pause-frame. |

**`annotations.v1.json`** — Leo-authored in Phase 1. Visitors only if Leo
explicitly wants that (Q9).

| Field | Analysis name | Notes |
|---|---|---|
| `id` | `A_Id` | `a0001` … immutable. |
| `iterationId` | `A_IId` | Join to `I_Id`. |
| `kind` | `A_Kind` | `whole` \| `region` \| `compare`. |
| `body` | `A_Body` | Markdown-ish plain text. EN for LocalHost; 繁中 optional. |
| `author` | `A_Author` | `leo` in Phase 1. |
| `box` | `A_Box` | `{ x, y, w, h }` in 0–1 of the still, for `region`. |
| `compareId` | `A_Cmp` | Other `I_Id` when `kind=compare` (e.g. round 1 vs 50). |
| `createdAt` | `A_Ts` | ISO-8601. |

Forensic overlay reads `A_Box` and draws one rectangle. Compare annotations
drive a split view, not a new coordinate space.

Optional later sidecar `I_SatMed` / `I_PctVer` if Leo wants ImagePlot on these
50. Do **not** join them to Réel CLIP space.

### 2.6 Phased build (only after Leo confirms intake)

Images are in Drive, not in git. Phase 1 still waits on series confirmation
and a go-ahead to derive stills. Do not start the player in this pass.

#### Phase 0 — Intake (partially unblocked)

- Confirm image count and series (50 vs 50+50). Drive currently lists 50
  JPEGs; that does not answer Notion’s two “50x” prompts.
- Source is the Drive folder named above. Gemini share remains login-walled.
  Filenames are not round-ordered; mapping to `I_Round` / `I_ParentId` needs
  Leo (or EXIF / Gemini history).
- Record prompts per round in `planning/prompting-log.md`.
- Confirm annotation author (Leo only vs visitors).
- Confirm stack: GSAP scrubber vs depth gallery as hero.
- Repo exists (`shuffleo/hk-maxxing`, private). Agent does not copy Drive
  originals into git, scaffold `site/`, or deploy until Leo asks.

#### Phase 1 — Forensic player (portfolio minimum)

- Scaffold `site/` static player: 50 stills, timeline, pause, next/prev,
  keyboard.
- `iterations.v1.json` + hashed thumbs.
- About/colophon: title, Nano Banana Pro, 五十年不變, link to Réel as the
  earlier method.
- Deploy to Pages when Leo says publish (not before).
- Effort: **M–L** once files exist.

#### Phase 2 — Annotation + forensic lens

- Overlay for `region` boxes; side panel for `whole` notes.
- Compare view for round 1 vs 50 (and HK vs CN if two series).
- Optional Theatre.js studio for Leo’s timing, compiled out of the public
  bundle.
- Effort: **M**.

#### Phase 3 — Data viz

- One Plot page: round vs a visual statistic, or a simple “collapse”
  reading if ImagePlot is run on the 50.
- Do not clone Réel Analysis (12 cards). One or two charts.
- Effort: **S–M**.

#### Phase 4 — Telephone / blur-unblur (optional)

- 50-round blur/unblur as a *second* mode, not the home view.
- Needs a generation API or precomputed intermediates. If intermediates
  don’t exist, **park**. Do not call Gemini from the public site.
- Effort: **L** and likely past 27 Dec.

#### Phase 5 — Depth gallery / Infinite (Lab)

- Codrops depth gallery as an alternate layout of the same JSON.
- Infinite canvas only if Leo wants “lose the 50” as a feeling.
- Effort: **M** each, after Phase 1.

**Track-record bar for LocalHost:** Phase 1 live + 5–10 of Leo’s annotations
(Phase 2 lite). Depth gallery and telephone game are gravy.

### 2.7 What not to do

- Do not scaffold the site or commit Drive originals from this planning PR.
- Do not publish images without Leo’s confirmation (Gemini share may be
  private; watermarks / SynthID may matter).
- Do not fold this into `reel-yau-ma-tei`.
- Do not merge *剎那* or *Average HK Visuals* into this site unless Leo
  asks.
- Do not build visitor accounts, comments, or uploads for 27 Dec.
- Do not add the walking-agent / LocalHost proposal POC here. That belongs
  to the réel project.

---

## 3. Sequencing against 27 Dec (HK-Maxxing rows)

From the wrap-up plan. Réel P0 is named only as the competing slice, not as
work for this repo.

The wrap-up’s 10 Dec stance: P0 Réel is the only slice that is fully
unblocked (images, R2, Pages, consent all exist). **Update:** HK-Maxxing is
no longer blocked on a missing repo. A Drive folder of 50 JPEGs exists.
Phase 1 is still blocked on confirming 50 vs 100, round order, hero
interaction, and a publish go-ahead. Images are not in git.

Suggested order of **agent work** after Leo replies to the open questions
(HK-Maxxing items in bold; Réel items left in place so the sequence is
intact):

1. Réel P0 (copy, colophon, hide Lab, EN welcome, Chrome checklist).
2. **HK-Maxxing Phase 0 intake** once Leo confirms series and allows
   derived stills (repo already exists; Drive folder already named).
3. **HK-Maxxing Phase 1 player.**
4. Réel P1 if P0 is merged.
5. **HK-Maxxing Phase 2 annotations** if Leo has written any.
6. Everything else waits until after the PDF is in good shape.

If only one site can be “done,” finish **Réel P0**. It is already live and
is the dataset-exploration site named in the LocalHost proposal sketch.

---

## 4. Open questions for Leo (HK-Maxxing)

Numbering matches the wrap-up plan (Q7–Q15) so answers can be copied either
way. Defaults in italics are what this plan will follow if a later agent
has to start without a reply.

7. **Where are the 50 images?** **Partially answered 10 Dec 2026.** Drive
   folder `hk-maxxing damnatio_memori`
   (https://drive.google.com/drive/folders/128ugdyc1mN_qjnxY5-If2oVVxB7m_oaR)
   holds 50 `Gemini_Generated_Image_*.jpeg` files dated 8 Dec 2026. This
   environment still cannot open
   `https://share.gemini.google/KnQ0mHD2sS8O`. Remaining: is this the
   complete set, or is there another folder / Gemini thread for the
   China-ness round?
8. **50 or 100?** Notion has two “50x” blocks (Hong Kong-ness, then
   China-ness). Is that one chain of 50, two chains of 50, or 50 HK followed
   by 50 CN? Drive currently lists 50 stills; that does not settle it.
   *Default: one chain of 50 until shown otherwise.*
9. **Annotation by whom?** Leo-only committed JSON, or visitors writing in
   public? *Default: Leo-only for track-record. Visitors after 27 Dec.*
10. **Hero interaction.** GSAP scrubber, Codrops depth gallery, infinite
    canvas, or Theatre.js studio? *Default: GSAP scrubber; depth gallery as
    Phase 5.*
11. **Repo name and visibility.** **Answered 10 Dec 2026:** private
    `shuffleo/hk-maxxing`, created by Leo. No further question unless Leo
    wants it public or renamed.
12. **Publish.** May a Pages URL go public before 27 Dec, or is local/demo
    enough for the portfolio PDF? *Default: do not publish until Leo says so.*
13. **JS libraries — confirm the Workflowy list.** Please paste or screenshot
    the list if it is longer than Codrops depth gallery, infinite canvas,
    GSAP, Three.js, Theatre.js. *Default: that set only.*
14. **Telephone game.** Are blur/unblur intermediates already generated, or
    is that a wish? *Default: park Phase 4 unless files exist.*
15. **Relation to Réel.** Should HK-Maxxing link to
    https://reel-yau-ma-tei.pages.dev/ as “method from the Yau Ma Tei walk”?
    *Default: yes, one sentence in the colophon.*

---

## Pointers

- This repo: https://github.com/shuffleo/hk-maxxing (private)
- Source wrap-up: https://github.com/shuffleo/reel-yau-ma-tei/pull/6
- HK-Maxxing Notion: https://app.notion.com/p/4289786d637a80d898ebdad2ec0c2add
- Drive stills: https://drive.google.com/drive/folders/128ugdyc1mN_qjnxY5-If2oVVxB7m_oaR
- Gemini share (login-walled): https://share.gemini.google/KnQ0mHD2sS8O
- Réel live site (sibling work, not this repo): https://reel-yau-ma-tei.pages.dev/
- LocalHost call: https://localhost-hk.xyz/
