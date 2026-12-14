# pr-08 panel: live, perf and interruption evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0, on Playwright's Linux builds of Chromium, WebKit and Firefox with software rendering. These are not Leo's devices; `/probe/` collects the device numbers.

## pnpm check

| Step | Result |
| --- | --- |
| `tsc -b` | clean |
| Vitest | 283 tests in 37 files pass |
| `pnpm size` | 67.7 KB initial JS (limit 120 KB), 35.8 KB editor CSS (limit 60 KB). Vaul and Radix Dialog load in their own `VaulSheet` chunk, 21.7 KB gzip, only on phones with `delight.vaul` on |
| Playwright, all 10 projects, 2 workers | 406 passed, 203 skipped, 1 failed in 26.6 min. The failure is pr-05's `@scrub` fast scrub on desktop-firefox:video, below |

### pr-05's fast scrub on Firefox is flaky under load

`@scrub › a fast scrub races through the transitions between and lands on the tapped frame` wants the race to show at least 3 frames between, which depends on the frame rate. Repeated 20 times on desktop-firefox:video with 2 workers:

| Build | Mean frames between | Runs under 3 |
| --- | --- | --- |
| pr-05's head (`19f9ce2`) | 3.7 | 5 of 20 |
| This branch | 3.4 | 5 of 20 |
| This branch, `delight.blur` off | 3.8 | 3 of 20 |
| This branch, `panel.follow` off | 3.15 | 5 of 20 |

Alone on one worker it passes 6 of 6 on this branch. Firefox plays at the same rate with the blur on or off, 19 fps idle and 12 to 14 fps with three cores busy. CI retries a failure once.

## Perf

`@perf` is opt-in (`PW_TAGS=@perf`). Each check runs on the perf projects; the frame-counting ones skip software WebKit, which draws about one frame a second here, and list scrolling runs in image mode only, since the list scrolls the same over either medium.

| Check | Project | Result |
| --- | --- | --- |
| A note tap meets `tap-scrub` (17 taps through the rows, forward then back) | desktop-chromium:image | pass: first frame p95 21 ms, at least 33.7 distinct fps, longest hold 50 ms, none late |
| | desktop-chromium:video | fail: p95 70 ms, 7.2 fps at worst |
| | touch-throttled:image | fail on the forward taps only: 3.9 to 13.4 fps and 0.6 to 3.3 s late; the same taps back run at 30 to 35 fps, none late |
| | touch-throttled:video | fail the same way, worse |
| `seam` while the counts tween during 9.5 s of play | desktop-chromium:image | pass: 565 frames, longest gap 33 ms, no gap over 62.5 ms, none blank |
| | touch-throttled:image | pass: 502 frames, longest gap 50 ms, none blank |
| | desktop-chromium:video | fail: 2 gaps over 62.5 ms, longest 200 ms |
| | touch-throttled:video | fail: longest gap 150 ms |
| List scroll under the blur (4 CDP touch flings) | desktop-chromium:image, 1024 × 540 | pass: 1 of 205 frames dropped (0.5%) |
| | touch-throttled:image, sheet at full | pass: 2 of 202 frames dropped (1.0%) |

### The failures are this VM's, not the panel's

pr-05's own `tap-scrub` probe drives the same editor in a frame. Run on pr-05's head (`19f9ce2`) and on this branch, same VM, same build of the media:

| Project | pr-05's head | This branch |
| --- | --- | --- |
| desktop-chromium:video | fail: first frame p95 103.9 ms, 9.2 fps at worst, longest hold 233 ms | fail: p95 76.4 ms, 9 fps, longest hold 183 ms |
| touch-throttled:image | fail: the probe times out waiting for a settle | the same |
| touch-throttled:video | fail: the probe times out waiting for a settle | the same |

pr-04's evidence (`pr-04-perf.json`) records the same projects failing `seam` for a whole play here: 998 gaps over 62 ms on desktop-chromium:video and 34 on touch-throttled:video. The note taps that fail are the first visits to frames 06 to 46, whose stills are fetched and decoded on the way; the same taps back over warm stills pass.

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
