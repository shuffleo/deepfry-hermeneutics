# pr-05 scrub: live and perf evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0, under `xvfb-run` as in CI. These are Playwright's Linux builds of Chromium, WebKit (with GStreamer) and Firefox, not Leo's devices; `/probe/` collects the device numbers.

## pnpm check

| Step | Result |
| --- | --- |
| `tsc -b` | clean |
| Vitest | 264 tests in 32 files pass |
| `pnpm size` | 67.7 KB initial JS (limit 120 KB), 34.5 KB editor CSS (limit 60 KB) |
| Playwright, all 10 projects, 2 workers, at 19f9ce2 | 349 passed, 121 skipped, 0 failed in 23.6 min |
| Playwright after the TL15 fix: `@engine`, `@play`, `@scrub`, `@skim`, `@reel` on desktop Chromium and WebKit | 68 passed, 20 skipped, 0 failed in 8.5 min |
| The same tags after the queue fix, on desktop Chromium and Firefox and iPhone 16 | 94 passed, 38 skipped, 0 failed in 9.4 min |

On CI at 19f9ce2 the three shards spent 19.4, 22.2 and 18.8 min in Playwright, and the slowest job took 24.8 of its 30 min. `@scrub`'s 50 taps per project are most of the added time, so a settle now polls every 50 ms instead of on `expect.poll`'s backoff, which added up to a second per tap. The same run had one flaky retry: software Firefox showed two frames between in the fast race where the spec wants three. The pr-08 worker saw it fail 5 of 20 times beside a second worker. The race to frame 37 took the default 560 ms, so how many frames it showed was down to the frame rate, which the `tap-scrub` perf predicate judges. The spec now stretches that race to 2 s (`scrub.tapPerFrameMs` 50, `scrub.tapMaxMs` 2000) and keeps the bar of three. Run 20 times per mode on two workers, Firefox showed 10 to 15 frames between in video mode and 15 to 22 in image mode, and all 40 runs passed. A later run retried `@skim`'s fade test on desktop Firefox: it read the page's clock and asked to pause it a second ahead, and the slow runner had passed that second before the pause arrived. The fake clock now starts at a fixed time and pauses ten minutes after it, beyond the test's timeout; 20 of 20 runs passed on Chromium and Firefox beside a second worker.

This PR's skips are tests that do not apply to a project:

- `@skim` on touch profiles, which have no hovering pointer;
- the strip drag and the wheel burst on touch profiles, and the reel's touch tests on desktops;
- the CDP flick everywhere but desktop Chromium, which runs it at the iPhone viewport;
- frame-by-frame checks in WebKit (see below).

## @scrub, @skim and @reel

- `@scrub`:
  - 50 seeded random taps per mode, each settled stage within dHash 4 of the target still. Desktops click the strip; touch profiles tap a tile the reel shows.
  - A tap on tile 37 (the farthest visible tile on touch) races forward through the frames between and lands on 37, with the reel's axis on it.
  - Page Up, Arrow Right, End, Page Down and Home on the Slider fast-scrub to frames 11, 12, 50, 40 and 1, read back from the value text.
  - A tap during playback keeps playing from the tapped frame.
  - The playhead follows playback: within 1 px along the strip, or the reel within 1 px of it under the fixed playhead.
  - A drag along the strip scrubs live, hides the skimmer and settles on the nearest frame at release.
- `@skim`, desktops only:
  - Hovering five points shows each on the stage, with the skimmer line under the pointer and the LCD in the skimmer color, while the Slider's value text and the playhead stay put.
  - Leaving returns the stage, the LCD and the line to the playhead, and the fade overlay detaches. On `page.clock`, the fade is part way through 60 ms into its 120 ms.
  - A click commits the skim position and settles on its nearest frame without the stage going back toward the old playhead.
  - Space while skimming plays from the skimmer.
- `@reel`:
  - WebKit touch profiles: page-dispatched touches plus the scroll the platform would write. A flick lands on a frame with the frame's tile under the playhead. A touch during playback holds the playhead, and playback resumes from the frame the reel was left on.
  - Desktop Chromium at the iPhone viewport: a real compositor flick from CDP touch events coasts past where the finger lifted and snaps to a frame.
  - Desktops: a wheel burst over the strip scrubs live and settles on frame 21, one frame per `scrub.wheelPxPerFrame`.

## The Linux test browsers

- **Software WebKit draws about one frame a second on CI** (pr-16's finding). Tests that count frames skip WebKit with that reason: the frames a fast scrub passes through, and the fade's midpoint. WebKit's waits on the stage are 30 s, and `@skim` and `@reel` mark WebKit slow. The settle is on the engine's clock with no lag smoothing, so a slow frame lands it late, never stretched.
- **CDP touch.** `Input.synthesizeScrollGesture` does not scroll in the headless shell, even on a bare scroller. `Input.dispatchTouchEvent` does, with the platform's fling. The fling's velocity comes from the events' timestamps, so the flick passes explicit ones; without them a busy page took the moves late and flung too little to coast (one failure in the first full run).
- **WebKit touches.** WebKit constructs neither `Touch` nor `TouchEvent`, so the WebKit touch profiles dispatch plain events of the touch types. The reel reads only `touches.length`.
- **Whole pixels.** WebKit and Firefox round mouse coordinates to whole pixels, so the specs aim at whole-pixel points and expect the frame axis under that point. WebKit also rounds `scrollLeft`.
- **Snapping at the touch.** Snapping switches on when a touch starts (the plan's rule), and WebKit then pulls the reel onto the nearest frame at once. A touch during playback therefore holds the nearest frame, not the exact moment.

## Bugs the runs found

**Thumbs did not stand in for image mode.** TL15 puts thumbs on the stage while the scrub crosses more than `scrub.thumbAboveFps` frames a second. Image mode drew whatever tier was decoded, so a fast tap uploaded full-size stills on the way. Software GL then stopped presenting for up to 183 ms, and the slowest of 20 taps showed 20 distinct frames a second. Every held frame lined up with a gap in the page's own `requestAnimationFrame`, with no long task on the main thread. Now thumbs stand in while the motion is fast. The decode window holds still meanwhile, and the stage draws once more when the scrub slows, so a drag that stops never rests on a thumb. A settled frame always draws sharp. On desktop Chromium, image mode's longest hold fell from 183 ms to 67 ms.

**A settle waited behind clips, and jumped clips starved the thumbs.** On touch-throttled video, the probe's wheel settle timed out: only a tap moved its frame's still to the front of the queue, so a still reached by a drag, wheel or reel waited behind clips. Now every settle that is not on its still jumps it, as a tap does. That showed the second fault: each jump also moved its clip ahead of the thumbs still waiting, so 17 of 50 thumbs had arrived by the first tap, and a fast scrub had nothing to stand in. The throttled fast drag drew 29 blank frames and the skim sweep 31, and one tap held a frame 3.95 s. Every scrub falls back on thumbs, and they are tiny, so a jumped clip now waits behind the thumbs still waiting. The target's thumb and still still go first. Blank frames fell to 0 and the longest tap hold to 0.37 s. This changes pr-04's jump order, and its test with it.

**The probe measured the wrong things in four places.** The sweeps timed the jump from the last tap to their start as fast motion, which put thumbs into 3 to 6% of a slow drag. They now rest on the start first, as a real drag starts under the pointer. In reel mode the wheel went to the hidden Slider, which still carries `data-part="strip"`, so it never moved; the probe now wheels the reel. The wheel started on frame 50, where every step clamps, so the still was already there; it now starts on frame 20. The tap result now lists each run, so a miss shows which tap held.

**A Firefox reload logged every running fetch as a failure.** CI at 2a18be6 retried `@devmode` on desktop Firefox in video mode, because the console showed "media: …/clips/49-50.mp4 did not load". That test reloads the page while desktop clips are still downloading. Firefox fails every running fetch right after `beforeunload`, before `pagehide`, and pr-04's build does the same. A `beforeunload` listener would keep the page out of Firefox's back-forward cache, so the store now reports a failed fetch a second later; a page that leaves takes the report with it. With clips held open across a reload, Firefox logs nothing now, and clips that fail on a page that stays are still reported in all three browsers.

**The reel drifted off the playhead in slow WebKit.** In software WebKit, frames arrived more than `scrub.idleMs` apart during a coast, so the idle timer fired mid-coast and the player took the reel back and settled. The rest of the coast then moved the reel while the playhead stayed where it settled. Now a scroll the player did not write takes the reel back for the user, and the settle runs again once the scroll idles. A resize that clamps the scroll puts the reel back on the playhead instead. On a phone the settle's write normally stops the momentum, so this guards a path rather than fixing one seen there.

## The settle bar

The `settle` bar runs from pointer up or the last wheel event to the still, and allows `scrub.idleMs` plus 100 / 150 ms: 220 ms on desktops and 270 ms on phones at the defaults. The probe reports `idleMs` beside both times; it reads the value saved in this origin, else the default.

- A drag release has no idle. It settles over `scrub.settleMs` (150 ms) and lands about 160 ms after pointer up, inside the bar.
- A wheel or trackpad moves the playhead by `scrub.wheelPxPerFrame`, so it usually stops between frames. The probe's notches are 37 px, as a trackpad's are. The playhead then waits out the 120 ms idle and settles over the same 150 ms: about 285 ms after the last wheel event, against 220. The reel took about as long past the idle, so its scroll also stopped near a frame rather than on it. A scroll that stops exactly on a frame lands as the idle fires.
- So at the plan's own TL6 defaults the wheel and the reel miss the bar, however it is read: the settle alone is 150 ms against 100 after the idle on desktops, and against 150 on phones before any frame is drawn. A `scrub.settleMs` of about 85 ms passes on desktops. This PR keeps Leo's defaults, and his tuning decides.

## Perf

How it was taken, at 4f68ce5:

```sh
PW_TAGS=@perf pnpm exec playwright test e2e/scrub.spec.ts e2e/play.spec.ts -g @perf \
  --project "desktop-chromium:*" --project "desktop-webkit:*" --project "touch-throttled:*" --workers=1 --reporter=json
```

- Each project runs `/probe/?only=scrub-<mode>`: 20 seeded taps; a slow drag over 8 frames at 4 frames a second; a fast drag over all 50 in a second; a skim over them in two seconds; a drag release; then 12 wheel notches from frame 20.
- The JSON from each run, with every tap's numbers, is in [`pr-05-perf.json`](pr-05-perf.json).
- The plan's bars, desktop / phone, are soft checks:
  - each tap's first frame toward the target within 50 / 80 ms at p95, at least 30 / 24 distinct frames a second, no frame held over 100 ms, and on its still by its duration plus 100 ms;
  - input to frame within 50 / 80 ms at p95 on every drag and skim, at least 30 / 24 frames a second and at most 10% thumbs on the slow drag, and no blank frame;
  - the settle as above.

| Project | Mode | Tap: first frame p95 | Tap: slowest fps | Tap: longest hold | Late taps | Input to frame p95: slow, fast, skim | Slow drag: fps, thumbs | Blank | Settle from input end: drag, wheel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop-chromium | image | 23.4 ms | 36 | 66.7 ms | 0 of 20 | 16, 16.4, 21.4 ms | 58.1, 0% | 0 | 162, 285 ms |
| desktop-chromium | video | 63.5 ms | 10.9 | 133.4 ms | 1 of 20 | 36, 20.4, 18.3 ms | 32.1, 0% | 0 | 156, 294 ms |
| desktop-webkit | image | 239 ms | 2.5 | 334 ms | 3 of 20 | none | 5, 0% | 0 | 242, 433 ms |
| desktop-webkit | video | 342 ms | 1.2 | 813 ms | 3 of 20 | none | 2.9, 0% | 0 | 178, 311 ms |
| touch-throttled | image | 164.5 ms | 5.5 | 383.3 ms | 9 of 20 | 31.8, 18.2, 14.3 ms | 48.3, 31% | 0 | 166, 332 ms |
| touch-throttled | video | 224.3 ms | 1.6 | 383.3 ms | 15 of 20 | 27.9, 20.5, 16.4 ms | 43.4, 90% | 0 | 159, 319 ms |

- **Desktop Chromium, image mode, passes `tap-scrub` and `drag-scrub`**, and the drag release settles inside the bar. Only the wheel's settle misses, by the defaults above.
- **Desktop Chromium, video mode, misses `tap-scrub`.** The first-frame p95 of 63.5 ms, the 10.9 fps tap, the 133 ms hold and the one late tap all fall in taps 3 to 7, while clips are still loading and S1 seeks one at a time. From tap 8 on, no frame is held longer than 84 ms, but four taps show 24 to 28 frames a second. Drags pass. This is input to pr-07: S5 joins the winning strategy only if it fails `tap-scrub` or `drag-scrub`.
- **Software WebKit cannot be judged here.** It draws 1 to 5 frames a second in scrubs, as it does in pr-04's plays, so every frame bar misses. "none" means more than 5% of inputs never got their frame within one video frame of the request. No frame was blank.
- **touch-throttled** is Chromium at the iPhone 16 viewport with a 4× CPU throttle and a 10 Mbps, 100 ms link.
  - No frame was blank, and drags and skims meet the 80 ms bar.
  - In image mode all 9 late taps come in the first 11: each race ends on time, then waits for its still to arrive over the link. From tap 12 on, every tap shows 30 frames a second or more and lands on time.
  - In video mode the clips share the link, so taps stay late, on and off, until tap 18.
  - The slow drag shows thumbs for 31% of its frames in image mode and 90% in video, where the stills and clips ahead have not arrived.

## Play against pr-04's baseline

The same run's plays, beside pr-04's recorded baseline:

| Project | Mode | Stall (waiting, stalled, underruns), pr-04 → pr-05 | Gaps over 62.5 ms | p95 / max gap | Dropped |
| --- | --- | --- | --- | --- | --- |
| desktop-chromium | image | 0, 0, 0 → 0, 0, 0 | 0 → 0 | 16.8 / 50.1 → 33.3 / 50.1 ms | 230 → 462 |
| desktop-chromium | video | 3, 0, 0 → 40, 0, 0 | 998 → 842 | 66.7 / 150.1 → 66.8 / 183.4 ms | 561 → 1725 |
| desktop-webkit | image | 0, 0, 0 → 0, 0, 0 | 749 → 686 | 240 / 290 → 245 / 327 ms | 118 → 7 |
| desktop-webkit | video | 0, 0, 0 → 0, 0, 0 | 409 → 380 | 470 / 658 → 493 / 590 ms | 204 → 59 |
| touch-throttled | image | 0, 0, 214 → 0, 0, 233 | 3 → 0 | 33.3 / 83.3 → 33.3 / 50.1 ms | 684 → 531 |
| touch-throttled | video | 0, 0, 14210 → 0, 0, 14289 | 34 → 35 | 16.8 / 250 → 33.3 / 316.6 ms | 639 → 815 |

Two plays read worse than the baseline: desktop Chromium's video showed 40 `waiting` events against 3 and three times the dropped frames, and touch-throttled video doubled its p95 gap. So both builds played each back to back on this VM, alternating, under `xvfb-run`. pr-04 at e7ea4f2 was built in a worktree and served on port 4174.

| Project | Run | Build | Frames | Waiting | Thumb frames | Gaps over 62.5 ms | p95 / max gap | Dropped |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop-chromium:video | 1 | pr-04 | 6944 | 44 | 0 | 912 | 83.2 / 199.9 ms | 1909 |
| desktop-chromium:video | 2 | pr-05 | 6297 | 74 | 0 | 909 | 83.3 / 183.3 ms | 2538 |
| desktop-chromium:video | 3 | pr-04 | 6205 | 96 | 0 | 1000 | 83.3 / 300.1 ms | 2630 |
| desktop-chromium:video | 4 | pr-05 | 6914 | 10 | 0 | 869 | 66.8 / 150 ms | 1948 |
| touch-throttled:video | 1 | pr-04 | 7860 | 0 | 5773 | 36 | 33.3 / 383.4 ms | 1019 |
| touch-throttled:video | 2 | pr-05 | 8063 | 0 | 6124 | 35 | 33.3 / 266.6 ms | 814 |
| touch-throttled:video | 3 | pr-04 | 8103 | 0 | 5904 | 33 | 33.3 / 283.2 ms | 777 |
| touch-throttled:video | 4 | pr-05 | 7999 | 0 | 6136 | 37 | 33.3 / 350 ms | 879 |

- The builds overlap from run to run on frames, waiting, gaps and dropped frames, and pr-04's own build now reads far from its recorded baseline. Those differences are this VM's software decode and load, not this PR.
- One difference held in both pairs: touch-throttled video showed thumbs in about 5% more of its frames, where the stills had not yet arrived over the link. This PR adds the reel's scroll write on every frame of playback, which takes main-thread time on the throttled CPU. That is the likeliest cause, but it was not measured apart.
- The other plays differ from the baseline by about as much as two runs of this build differ from each other: desktop Chromium's image play dropped 156 frames in an earlier run and 462 in this one. They show the same sources and no blank frame.
