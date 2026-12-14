# pr-12 intro: choreography and evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0, on Playwright's Linux browsers rather than Leo's devices.

`xvfb-run -a pnpm check` passes on top of pr-04's fed9380:

| Step | Result |
| --- | --- |
| typecheck | Passes |
| unit | 248 tests in 35 files pass |
| build and size | Pass. Figures under Loading |
| e2e | 352 pass and 128 skip by design, in 9.6 minutes. None failed or were flaky |

One earlier full run timed out once in the iPhone 16 `:image` probe, waiting 30 s for round 2's frame 17 in the probe's iframe. It passed three times out of three on its own and in this run, so it looks sensitive to load. CI will show whether it recurs.

## What plays

| Step | What moves | Timing |
| --- | --- | --- |
| typing | The prompt types into prompt-kit's composer, keystroke by keystroke, under a line caret | IN2: 28 cps, jitter 0.35, 180 ms after punctuation, seed 7 (`typingSchedule`). IN3: line caret |
| ready | The caret blinks. Send turns active and breathes, with DL2's gradient behind it under a static 8 px blur | IN3 blink 530 ms. IN4: 2400 ms a breath, opacity up to 0.8, scale 1.05 |
| sending | The prompt moves from the composer into its bubble, the thread rises, and the reply's place fades in | Theatre `Intro/turn`: 420 ms, `power3.out` |
| developing | The thumb holds the reply's place under a 6 px blur; a band with a soft lower edge, 18% of the image's height, uncovers the mid tier top to bottom | IN5: 1400 ms; Theatre `revealEase` `power1.inOut` and `bandShare` 0.18. It starts once the mid has decoded |
| round 3 on | The composer waits empty; pr-13 types or skips those rounds | n/a |

- **Skip intro or Esc.** Either one leaves any step. The editor mounts under the intro, and once it shows its stage (or its error), the intro fades out over AX1's 150 ms and unmounts.
- **Reduced motion.** The prompt shows whole, the bubble and thread jump, and the mid fades in over 150 ms.
- **DL1 off.** The prompt also shows whole.

A turn taller than the thread keeps its prompt at the top, and the rest of its reply runs past the composer's edge. Otherwise the thread holds to its bottom. The reply is 400 px wide and 536 px tall, measured in Chromium:

- At 1440 × 900 the turn fits, with 54 px to spare.
- At 1280 × 800 the reply runs 46 px past the composer.
- At the iPhone 16's landscape viewport, 734 × 343, the thread is 145 px tall, so only the prompt and the top of the develop show.

## Loading

- **First chunk.** It grows from 67.7 KB to 90.1 KB gzip, against a 120 KB limit:
  - React is 66.1 KB of it.
  - The settings store and registry are 6.9 KB. They come in because the intro reads live values the pane can tune.
  - The manifest schema and valibot are 5.0 KB. They were their own chunk; the view's fetch now starts with the first render, for the intro and the editor alike.
  - The intro's own code is about 5.6 KB.
- **GSAP and SplitText.** These are a 30.5 KB gzip chunk, imported at the first render beside the manifest. `pnpm size` now fails if GSAP reaches the first chunk.
- **Theatre.** `@theatre/core`, 33.5 KB gzip, loads after the first paint along with the editor's chunk. Until it arrives, the turn reads its values from `src/motion/theatre-state.json`. The two-sends spec holds back the Theatre chunk through both sends.
- **CSS.** The intro's CSS is 4.3 KB gzip, against a 15 KB limit. The editor's is 36.3 KB, against 60 KB.
- **The blank page on reload.** pr-04 found about 300 ms of blank page on reload; the intro now paints in its place. `?intro=skip` loads the editor's chunk and the manifest in parallel rather than one after the other.

## Perf

First character after first paint, over five reloads with the cache disabled:

| Profile | Network and CPU | First character after first paint | Budget |
| --- | --- | --- | --- |
| desktop-chromium | 20 Mbps, 40 ms | 133 to 141 ms | 1500 ms |
| touch-throttled | 10 Mbps, 100 ms, 4× CPU | 289 to 303 ms | 2500 ms |

On desktop Chromium, `@perf` found no long task over 50 ms during a develop, over three runs.

## WebKit on the CI runner

pr-16 found that the CI runner's WebKit draws blurred surfaces at about one frame a second, so the intro's specs are planned around it:

- Specs that don't depend on media run on the `:image` projects only.
- Specs that read motion frame by frame skip WebKit, with the reason given.
- Specs that wait on a develop or the crossfade get `ENDS` (30 s) and `test.slow` on WebKit.
- Typing, sends and skips run on Playwright's paused clock, stepped 16 ms a frame, so GSAP sees whole frames however slowly WebKit draws.

## Accessibility

- **The prompt.** Its accessible copy is a read-only `textarea` named "Prompt", outside the tab order; the typed copy is `aria-hidden`. A `div` with role `textbox` exposes no value in Playwright's accessibility tree, and screen readers differ on it, so the native field is the safer choice.
- **Announcements.** Each send says "Prompt N sent. Image NN is developing." in a polite live region.
- **Skip intro.** It is first in the tab order, 40 px tall, and bottom right in both orientations, at least 4.5:1 in both schemes.

## Replay intro

"Replay intro" is a button in the pane's Intro folder, added through the new `src/dev/actions/*.ts` seam. The replayed intro plays over the editor and leaves the open pane its side of the page, so the Intro rows can be tuned while it plays.
