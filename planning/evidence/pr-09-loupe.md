# pr-09 loupe: live, perf and review evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview`, under `xvfb-run -a` as CI runs it, with Playwright 1.66.0. These are Playwright's Linux builds, not Leo's Mac. WebKit and headless Chromium draw WebGL in software here.

## pnpm check

On top of pr-04's e7ea4f2:

| Step | Result |
| --- | --- |
| `tsc -b` | clean |
| Vitest | 262 tests in 35 files pass |
| `pnpm size` | 67.7 KB initial JS (limit 120 KB), 34.7 KB editor CSS (limit 60 KB) |
| Playwright, all 12 projects | 324 passed, 246 skipped, none failed or flaky, in 11.2 min |

On the previous base (fed9380), one full run failed pr-04's own "picks the stage tier" spec on `desktop-webkit:video` under load. It passed 3 of 3 alone, and this run passed it.

The skips this PR adds are:

- every loupe, hover and "+" label spec on touch profiles, since the loupe is for fine pointers (LP1), except the one that finds no loupe key there;
- the same specs on the `:video` projects, since the loupe draws whatever tier the stage holds;
- the frame-by-frame `@interrupt` specs on WebKit, which draws the stage at about a frame a second here, as pr-16 found on CI;
- the loupe's `@perf` spec outside `desktop-chromium` and `desktop-webkit`.

## Notes borrowing the loupe (PN4)

pr-08 brings the notes, so no note can be tapped in a browser on this base. The borrow and hand-back run in jsdom instead: `src/model/reducers.test.ts` covers a note borrowing the loupe, Esc handing back what the user had, a second note taking over, and the key hiding a borrowed loupe. `src/app/stage/Loupe.test.tsx` drives the controller. pr-08 calls `loupeOf(player, manifest).note(id, area)` on a tap and `clearNote()` when the note closes, and can watch the hand-back with `subscribe`.

## @interrupt

| Case | Before | After |
| --- | --- | --- |
| Key pressed again on the frame the scale-out ends | The key read pressed and the loupe was shown, at scale 0, so nothing was visible | The scale-out's tween is killed at once, not at the next tick, so the scale-in always wins (`src/app/loupe.ts:93,102`). A jsdom test fails without it |
| Key reversed during the scale-in | held | |
| Key reversed during the scale-out | held | The spec now seeds the longest scale-out (600 ms) and presses a quarter of the way in: at the default 160 ms, a loaded Firefox sometimes clicked after it ended |
| Five presses in a second | held | |
| Esc halfway through the scale-in | held, and focus returns to the key | |
| A click on the image during the scale-out | held, and it comes back at the click | |
| Play during the scale-in | held, and it finishes scaling in while playback starts | |
| Reduced motion, a press halfway through the fade | held, and it fades out from where it was without scaling | |
| The pointer in and out while the "+" label eases | held | |

## Perf

`PW_TAGS=@perf`, one worker. Drag: 2 s of pointer moves in a circle with the loupe grabbed. Zoom: from the settled frame to the first draw with the `zoom` tier in the lens, at 20 Mbps over CDP in Chromium. WebKit has no throttle, so its zoom time is the VM's loopback.

| Project | Dropped frames, drag (bar 2%) | Settled to zoom tier (bar 300 ms) |
| --- | --- | --- |
| `desktop-chromium:image` | 0% in 2 runs with tracing off; 5 to 8% in 3 runs with tracing on | 850 to 883 ms in 5 runs |
| `desktop-chromium:video` | 0% in 2 runs with tracing off; 8 to 17% in 3 runs with tracing on | 3,500 to 3,567 ms in 5 runs |
| `desktop-webkit:image` | 86% | passes |
| `desktop-webkit:video` | 89% | passes |

- The dropped frames in Chromium are Playwright's trace recording (`trace: "retain-on-failure"` in the config), not the loupe. A standalone script shows the same: 0% while dragging the loupe, and 0% for pointer moves over the inspector. WebKit's numbers are its software stage, about a frame a second.
- The hover cue is the one cost that shows here: 5 to 40% dropped while sweeping the pointer over the image, depending on the viewport. Each move redraws the full-resolution base pass plus the cue pass in software GL. The plan sets no bar for it, and a GPU should not notice it.
- The 300 ms zoom bar cannot be met on demand. R20's zoom WebP is 1,705,626 bytes, which takes 682 ms to arrive at 20 Mbps before it is decoded. In video mode, the zoom fetch also shares the pipe with the clip prefetch, which brings it to about 3.5 s. Meeting the bar needs one of: a smaller zoom encode (pr-02), loading the zoom tier ahead of the loupe (beyond MD8), or a relaxed bar. This PR keeps MD8's on-demand loading and leaves the choice to Leo.

## Skills review

Findings against this PR's diff, with what changed:

- `interrupt-ui`: the race in the table above.
- `gestures`: a drag rendered React on every move. The magnifier and the key now select only what they draw (`useLoupeState`, `src/app/stage/Loupe.tsx:98-99`, `src/app/transport/LoupeKey.tsx:12`), and the lens and DOM follow the pointer outside React. Already held: pointer capture with the grab offset kept (`Loupe.tsx:173-174`), a second pointer ignored, `touch-action: none` on the magnifier (`src/styles/loupe.css:34`). There is no momentum on release, since a drop places the loupe where it is let go.
- `web-design-guidelines`: the zoom readout used `toFixed`; it now uses `Intl.NumberFormat` (`src/app/loupe.ts:185`). The focus ring drew as a rounded square, because the hardware skin squircles every corner; the loupe opts back into round corners, with a light band in the offset so the ring reads over dark pictures (`loupe.css:27,46`). Already held: selection off and the rest of the app `inert` during a drag (`Loupe.tsx:30-47`), tabular numbers in the readout (`loupe.css:69`), the readout and the "+" label `aria-hidden` (`src/app/stage/LoupeReadout.tsx:28`, `src/app/stage/PlusLabel.tsx:61`), reduced motion honoured (`PlusLabel.tsx:74`, `src/app/loupe.ts:75`), and a keyboard path for everything the pointer does.
- `apple-design`: a click commits on pointer-up within a slop (`Loupe.tsx:70`), so a press that turns into a drag does not show the loupe.

Where a skill and the plan disagree:

- The loupe stops hard at the image edge (LP7, `src/model/loupe.ts:52,109`). `apple-design` would rubber-band it. The plan wins.
- The scale-in overshoots from 0 on a button press (LP2). `apple-design` keeps press feedback subtle. The override list allows it.
- The loupe key is 40 px, not 44, per the override list.
- The single-key shortcut L (LP9) has no modifier, which `web-design-guidelines` flags. The plan asks for it, and it is off while focus is in a text field.

## Demo

`loupe-key-click-drag-keys.webm`, attached to the PR: R20 in Chromium at 1280 × 800, with a dot following the mouse. It shows the hover cue, the key, a click to move the loupe, a drag, wheel zoom and Shift+wheel resize, then the keyboard alone: L, Shift+arrows, arrows, +, ] and Esc. The script checks that the lens drew the `zoom` tier, the magnifier's label before Esc, and that Esc hid it and gave focus back to the key.

The hover cue hardly shows against R20's glitch art. `loupe-hover-cue-r01-off.png` and `loupe-hover-cue-r01-on.png` are the same 220 px crop of R01 with the pointer away and just after a short sweep: the blocks shift and the colours split around the pointer.
