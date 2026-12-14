# pr-13 intro auto rounds and stack-grid outro: evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0, on Playwright's Linux browsers rather than Leo's devices.

`xvfb-run -a pnpm check` passes on top of pr-12's 3c3a016, which brings in pr-04's e7ea4f2:

| Step | Result |
| --- | --- |
| typecheck | Passes |
| unit | 288 tests in 39 files pass |
| build and size | Pass. Figures under Loading |
| e2e | 404 pass and 216 skip by design, none flaky, in 19.7 minutes |

## What plays

Rounds 1 and 2 are pr-12's, sent by hand. From round 3 each round sends on its own once its prompt is in, and develops once its send has landed and its mid has decoded. Round 3 also waits for Theatre's core if it has not loaded.

| Rounds | Send to send (`intervalMs`) | Develop (`revealMs`) | Prompt and send |
| --- | --- | --- | --- |
| 3 to 6 | 900 to 500 ms, linear | 1000 to 700 ms | Typed at IN7's double speed; the send rises as in rounds 1 and 2 |
| 7 to 40 | 471 to 200 ms, eased onto IN12's 200 ms floor by round 39 | 527 to 300 ms by round 12 | Whole; the send is a cut and the thread steps like a reel, each reply in the last one's place |
| 41 to 47 | A stutter: 200, 250, 200, 300, 210, 360, 230 ms | 300 ms | Whole |
| 48 to 50 | 300, 700, 1200 ms | 500, 900, 1400 ms | Whole |

- **Theatre.** Both columns are keyframes on `Intro/ramp` in `src/motion/theatre-state.json`, one sequence unit per round. `staticRamp` reads the same values without the core, and its unit tests match the core at quarter rounds. The intervals from round 3 to 50 sum to 16.1 s, and `@intro` finds the run within 10% of that plus the typing.
- **Counter.** A split-flap pair, NN / 50, flips each digit in 160 ms (`Intro/ramp.flipMs`). It is `aria-hidden`.
- **Send.** In the typed rounds Send presses itself, scaling from 0.86 to 1 over 140 ms (`pressMs`).
- **Live region.** After the two manual sends it speaks twice: "Rounds 3 to 50 now send on their own." and "Round 50. The editor is ready."
- **Reduced motion.** Every auto round is whole, 400 ms apart, and the thread jumps once a send.

## The outro

`stack-grid`, the only variant built here; the other six cross-fade to the editor until pr-14.

1. The chat's chrome fades while the 51 planes (frame 01 twice, for the stage and its tile) leave their places in the thread and stack, 700 ms.
2. They spread into an 8-column grid, 900 ms, frame 01 first and the rest on a 600 ms `power2.out` spread outward from it (OT7).
3. They gather into a cluster, 700 ms, which breathes on Send's 2400 ms and offers "Open the editor", focused, over itself (OT5).
4. The tap deals each plane onto its tile and frame 01 onto the stage, 1100 ms. In the frame the last plane lands, the editor's stage and tiles show and the canvas is disposed (OT2).

- **Layer.** One WebGL canvas inside the intro, on the three.js the editor already loads. Each plane is a `ShaderMaterial` with a cover crop, a rounded-corner mask and blur as a mip bias. Bitmaps decode from round 48, 384 px wide except frames 01 and 50 at full size, and textures upload six a frame before the gather. After the handover the renderer reports 0 geometries and 0 textures.
- **Landing.** At 1440 × 900 the landed stage plane differs from frame 01 by 0.030 in mean luma, against 0.044 for the editor's own stage after the handover; the tiles differ by 0.043 to 0.084, against 0.050 to 0.094. Neighbouring frames differ by 0.012 to 0.054 at those sizes, so `@outro`'s pixel check (0.15) catches an empty, squeezed or wrong picture but not a neighbour; `variants.test.ts` checks which frame each plane carries.
- **Resizes.** The layer follows the intro's size and keeps its layout centred, and the deal reads its targets at the tap. Before that fix, a dev pane opening a moment after the start drew every plane squeezed (0.191 on the stage).
- **Page wheel.** Every plane lands stacked behind frame 01 on the stage (OT3).

## Flash (IN11)

`PW_TAGS=@flash pnpm exec playwright test e2e/flash.spec.ts --project desktop-chromium:image`, 30 captures a second of the page's clock from the first paint through the handover. Reports land in `test-results/flash/`, and CI's `flash` job keeps them for 14 days.

| Viewport | Motion | Captures | Worst second | Where |
| --- | --- | --- | --- | --- |
| 1440 × 900 | Full | 1229 | 3 flashes in each of 3 runs | Round 2's send, at 8.1 s |
| 1440 × 900 | Reduced | 624 | 0 | n/a |
| iPhone 16 | Full | 1232 | 2 | Round 2's send |
| iPhone 16 | Reduced | 626 | 0 | n/a |

- **Red flashes.** None anywhere.
- **The worst second.** pr-12's rise, which lifts the thread a whole turn in 420 ms on `power3.out`, puts 6 transitions into its first four captures. A seventh still counts as 3 flashes, and an eighth would make 4. The lever is Theatre's `Intro/turn` (`sendEase`, `sendMs`).
- **The auto rounds and the outro.** Fields whose worst second came after round 3 peaked at 2 or 3, around round 3's typed send at 12 s. Fields whose worst second fell in the outro peaked at 2.
- **Why rounds 7 on cut.** Consecutive sharp images differ by at most 6% of a field each way, so a one-turn cut with the images in place stays far under the limit at IN12's 200 ms. An animated rise makes about 6 transitions, as round 2's does, so two rises in a second would make 6 flashes.

## Perf

`PW_TAGS=@perf pnpm exec playwright test e2e/intro-auto.spec.ts -g "drops at most" --project "desktop-chromium:*" --project "touch-throttled:*" --workers=1`. Dropped frames come from `rAF` gaps between round 7's send and round 47's:

| Project | Mode | Dropped | Editor ready after the landing |
| --- | --- | --- | --- |
| desktop-chromium | image | 0 of 645 | Yes |
| desktop-chromium | video | 0 of 646 | Yes |
| touch-throttled | image | 2 of 717 (0.3%) | Yes |
| touch-throttled | video | 4 of 850 (0.5%) | Yes |

- **The covered editor.** Before it was memoized, each intro step re-rendered the editor under the intro, a 25 ms task on the throttled CPU, several times a round: 1.1 to 1.7% dropped.
- **Two at once.** With two workers the two touch-throttled tests share four cores, and the video one still dropped 4.7% after the fix, hence `--workers=1`, as for pr-04's baseline.

## Loading

- **First chunk.** 95.2 KB gzip, up from pr-12's 90.1 KB, against 120 KB: the counter, the cadence, the static Theatre evaluator and the outro's shell. `pnpm size` still fails if GSAP reaches it.
- **Outro.** The layer (1.9 KB gzip) and the variants (1.5 KB) load at round 3 with three.js (125.7 KB), which the editor loads under the intro anyway.
- **Editor.** It mounts under the intro, `inert` and at opacity 0, when the auto rounds start, so its stage and tiles are laid out before the deal.
- **Thumbs.** The editor's prefetch then fetches every thumb with `fetch()`, after which Chromium no longer finds the intro's decoded thumbs by address, and a new `<img>` for one loads a frame late. In a real-time recording, rounds 7 to 9 (the first in place, on cut) each showed an empty grey reply for one frame. Each reply now shows the element that decoded its thumb. `@intro auto` checks that every reply's thumb has loaded as the reply enters the page; it failed for rounds 3 to 9 before the fix. Three real-time runs, checked every frame, found no empty reply after it.

## WebKit and Firefox

- **Frame by frame.** The `@outro` captures every 16 ms run in Chromium and Firefox; WebKit skips them, as for pr-12's motion specs.
- **Landing.** "@outro landing" runs on every `:image` project, WebKit, the iPhone 16 and the iPad Pro included: it waits for the tap, the canvas's removal and frame 01, then checks the tiles in order.
- **Flash.** Chromium only: it draws every captured frame on CI's runner.
