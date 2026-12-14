# pr-08 panel: live, perf and interruption evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0, on Playwright's Linux builds of Chromium, WebKit and Firefox with software rendering. These are not Leo's devices; `/probe/` collects the device numbers.

## pnpm check

| Step | Result |
| --- | --- |
| `tsc -b` | clean |
| Vitest | 287 tests in 37 files pass after merging pr-05 at `504b19f` (283 before the merges) |
| `pnpm size` | 67.7 KB initial JS (limit 120 KB), 35.8 KB editor CSS (limit 60 KB). Vaul and Radix Dialog load in their own `VaulSheet` chunk, 21.7 KB gzip, only on phones with `delight.vaul` on |
| Playwright, all 10 projects, 2 workers, at `f70c736` | 406 passed, 203 skipped, 1 failed in 26.6 min. The failure was pr-05's flaky fast scrub, below |
| `@scrub`, `@notes`, `@stats`, `@overlay`, `@delight` and `@interrupt` on all 10 projects after merging pr-05 at `2a18be6` (`7c6f7fa`) | 110 passed, 100 skipped, none failed in 11.2 min |
| After merging pr-05 at `504b19f` (`6a9386e`), which defers fetch-failure reports: `@devmode` on all 10 projects, `@engine` and `@notes` on Firefox | 30 passed; 11 passed, 5 skipped |
| After merging `main` with pr-12 and pr-13's intro (`02b52ca`): `tsc -b`, Vitest, `pnpm size`, and the panel, intro, outro, flash and layout specs on all 10 projects | clean; 360 tests in 48 files; 95.2 KB initial JS; 227 passed, 253 skipped, none failed in 12.1 min |

### CI time

CI's 3 shards each get 30 minutes, and each WebKit test there costs about half a minute. pr-05's own runs already reach the limit: at `2a18be6` its shards took 21.2, 29.6 and 19.7 min, and at `504b19f` 30.3 (timed out installing browsers), 29.3 and 28.7 min. At `c4b1c2a` this branch added 60 runs, 33 of them on WebKit, and shard 2 timed out with its tests still running after 27.7 min; shards 1 and 3 took 22.4 and 26.5 min.

So each panel check now runs once per WebKit layout. Desktop WebKit skips the checks that read the same at every desktop size, since the iPhone and the iPad run WebKit too. A note tap in video mode skips WebKit, since `@scrub` taps in video mode there. ST9's empty-frame check joins ST7's test, the off half of DL5 joins the blur test, and the blur-off list runs on desktop Chromium only. That leaves 38 runs, 16 of them on WebKit. Locally on all 10 projects: 38 passed, 92 skipped in 1.5 min on 2 workers.

### pr-05's fast scrub on Firefox was flaky under load

`@scrub › a fast scrub races through the transitions between and lands on the tapped frame` wants the race to show at least 3 frames between. At pr-05's `19f9ce2` the race took 560 ms, so the count hung on the frame rate. Repeated 20 times on desktop-firefox:video with 2 workers:

| Build | Mean frames between | Runs under 3 |
| --- | --- | --- |
| pr-05 at `19f9ce2` | 3.7 | 5 of 20 |
| This branch before the merge | 3.4 | 5 of 20 |
| The same, `delight.blur` off | 3.8 | 3 of 20 |
| The same, `panel.follow` off | 3.15 | 5 of 20 |
| This branch after the merge, with pr-05's 2 s race (`1f50ed3`) | | 0 of 20 |

Firefox plays at the same rate with the blur on or off: 19 fps idle and 12 to 14 fps with three cores busy.

## Perf

`@perf` is opt-in (`PW_TAGS=@perf`). Each check runs on the perf projects. The frame-counting ones skip software WebKit, which draws about one frame a second here. List scrolling runs in image mode only, since the list scrolls the same over either medium. Note taps and `seam` are after the merge (`7c6f7fa`); list scrolling is from `f70c736`, which the merge doesn't touch.

| Check | Project | Result |
| --- | --- | --- |
| A note tap meets `tap-scrub` (17 taps through the rows, forward then back) | desktop-chromium:image | at the bar: 2 of 4 runs pass (at least 31.8 distinct fps, longest hold 67 ms, none late). The misses: the first tap's first frame at 51.2 ms against 50, and one tap at 29.8 fps against 30 |
| | desktop-chromium:video | fail: first frame p95 66 ms, 8 to 31 fps, longest hold 167 ms |
| | touch-throttled:image | fail on the forward taps only: 4.3 to 13.3 fps and 0.55 to 3 s late; the same taps back run at 42 to 54 fps, none late |
| | touch-throttled:video | fail the same way: forward taps up to 8.2 s late; back at 39 to 53 fps |
| `seam` while the counts tween during 9.5 s of play | desktop-chromium:image | pass: 564 frames, longest gap 33 ms, none blank |
| | desktop-chromium:video | pass: 516 frames, longest gap 50 ms, none blank |
| | touch-throttled:image | fail: longest gap 66.7 ms, none blank |
| | touch-throttled:video | fail: longest gap 66.7 ms, none blank |
| List scroll under the blur (4 CDP touch flings) | desktop-chromium:image, 1024 × 540 | pass: 1 of 205 frames dropped (0.5%) |
| | touch-throttled:image, sheet at full | pass: 2 of 202 frames dropped (1.0%) |

### The failures are this VM's, not the panel's

pr-05's own evidence at `2a18be6` (`pr-05-scrub.md`) records the same misses for its strip taps on this VM class. Desktop Chromium video misses `tap-scrub` with a first-frame p95 of 63.5 ms. touch-throttled lands 9 of 20 taps late in image mode and 15 of 20 in video, over its 10 Mbps, 100 ms link. Its throttled video play has 35 gaps over 62.5 ms, the longest 317 ms. Throttled image play sits at the bar: no gap over 62.5 ms in pr-05's run, 3 in pr-04's, and here none before the merge (longest 50 ms) and one of 66.7 ms after it. The note taps that fail here are the first visits to frames 06 to 46, whose stills are still on their way; the same taps back over stills that have arrived pass.

Before the merge, pr-05's `tap-scrub` probe ran on pr-05's `19f9ce2` and on this branch, same VM: desktop-chromium:video failed on both (first frame p95 103.9 ms on pr-05, 76.4 ms here; 9.2 and 9 fps at worst), and touch-throttled timed out waiting for a settle on both.

## Interruptions

After `interrupt-ui`. The `@interrupt` tests run on desktop Chromium at the phone's 393 × 852.

| Where | Interrupted by | What happened | Fix |
| --- | --- | --- | --- |
| Vaul sheet | Opening it | Focus stayed on the card's button, which Radix hides from assistive tech while the sheet is open | Vaul's `autoFocus`, so focus moves to the sheet's Close |
| Vaul sheet | Esc right after "All notes" | Closed, and focus fell to the page: Radix hands it back to its own Trigger, and the card opens the sheet without one | The sheet remembers what had focus as it opened and hands it back (`VaulSheet.tsx`) |
| Vaul sheet | Open, Esc, open again in quick succession | Opens at the half point | Snap point resets to half on every open (`VaulSheet.tsx`) |
| Vaul sheet | A tap on the grab handle after a drag | Vaul cycled to the next snap point, or closed at the last | `Drawer.Handle preventCycle` |
| Vaul sheet | A partial drag, then a note tap before it rests | The tap scrubs to the note and the sheet rests on a snap point | none needed |
| Sheet backdrop | Dragging from full back to half mid-fade | Dimming popped off, from `@keyframes` and an unmount | Stays mounted and transitions opacity and visibility, with `pointer-events: none` once it starts hiding (`vaul-sheet.css`) |
| Page behind the sheet | A tap on the stage at the half point | Lost: Radix Dialog's modal lock set `pointer-events: none` on the body | The sheet lifts the lock a frame after opening, as Vaul does when it opens itself (`VaulSheet.tsx`) |
| Tab highlight | Five tab presses 200 ms apart | Ends on the last tab, sliding from where it was | GSAP `overwrite: "auto"` from the current clip |
| Count bars | Steps faster than `stats.tweenMs` | Each tween starts from the bar's current share | GSAP `overwrite: "auto"` |
| Count row | Five presses in a row | Ends pressed, with its boxes drawn | none needed |
