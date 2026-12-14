# pr-06 transport: live and perf evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0. These are Playwright's Linux builds of Chromium, WebKit (with GStreamer) and Firefox, not Leo's devices; `/probe/` collects the device numbers, and now runs `transport-image` and `transport-video` with the rest.

## pnpm check

`xvfb-run -a pnpm check` at `d5726a1`, with pr-05 merged to `504b19f`:

| Step | Result |
| --- | --- |
| `tsc -b` | clean |
| Vitest | 304 tests in 35 files pass |
| `pnpm size` | 67.7 KB initial JS (limit 120 KB), 34.6 KB editor CSS (limit 60 KB) |
| Playwright, all 10 projects, 2 workers | 374 passed, 136 skipped, none failed, in 26.2 min |

## Test first

`16cdf22` holds the failing unit specs and `586bc4e` the code that passes them:

- `reducers.test.ts`: `STEP` cuts from the middle of 04→05 to frame 05 forward and frame 04 back, holds at both ends, keeps playing from the frame it cuts to, and steps on from a settling tap's target. `SHUTTLE` ramps 2× to 8× over 1500 ms in both directions, clamps at 0 and at the end, and lands on the next frame in the direction of travel or the nearest, per `shuttle.release`.
- `engine.test.ts`: a step reports one `seek`; a shuttle reports `scrub-start` at its signed rate, a `rate` event per whole multiple, and `scrub-end` where it lands.
- `shuttle.test.ts`: the hold driver on fake timers. A press one ms short of `hold.ms` steps and one ms past it shuttles; `hold.ms` is read per press; a second press during a hold is ignored; cancel and dispose land the shuttle. The page wheel's hold pages once at `hold.ms`, then every `pagewheel.repeatMs`.
- `step.test.tsx` and `pagewheel.test.tsx`: the keymap and the keys in the rendered editor, including a focused Slider or text field keeping its arrows, a window blur landing a shuttle, pointer cancel, a keyboard click, and the context menu.

## Live

| Spec | What it does | Projects |
| --- | --- | --- |
| `@step` | 20 steps forward and 20 back from frame 01, with the arrows on desktops and taps on the keys on touch. After each: the playhead paused on the frame, the LCD's digits, and the Slider's value text. | every profile, image mode |
| `@shuttle` | A 2 s hold each way from frame 20: the arrows held on desktops, a long press on each key on touch. The first `scrub-start` runs at `shuttle.minRate` in the hold's direction; the release lands on a frame past the start in that direction, and the canvas matches that frame's stage-tier still within dHash 4. On touch, the keys compute `-webkit-touch-callout: none` where the engine has it, cancel `contextmenu`, and leave no selection. | every profile, both modes |
| `@pagewheel` | `?timeline=pagewheel` alone changes nothing; with `?devmode=true` the wheel replaces the filmstrip. Its keys are at least `look.minTarget` across, the timeline region shrinks, and the deck gains exactly what it freed. Where height bounds the Display it grows; where width does, as on the iPad in portrait, it keeps its size. Then a click or tap on the drum, ArrowRight, End and Home on the focused drum, a tap on Next page, and a long press on Next page for `hold.ms` plus ten repeats. | every profile, image mode |

- Playwright has no long press, so `e2e/probes/press.ts` holds the mouse on desktops and dispatches `pointerdown`, then `pointerup` and `click`, on touch. A tap through `locator.tap()` stays a tap.
- Software WebKit gets 30 s settles and up to 600 s per test. The page wheel's held key must page at least 8 times in 1.3 s, or 4 on WebKit, whose timers run late here.
- `@step` and `@pagewheel` run in image mode only: a cut and the wheel send the same player events in both modes, and `@shuttle` covers video mode's landing.
- The ARIA snapshot in `@layout` no longer marks previous and next disabled.
- `@pagewheel`'s first test waits for every frame's thumb and still before its second load. WebKit fails the thumbs still decoding as a page leaves, and the media store logs `did not decode` at once; pr-05's `a36d9c1` delays only the report of a failed fetch.

## Perf

```sh
PW_TAGS=@perf pnpm exec playwright test e2e/shuttle.spec.ts -g @perf \
  --project "desktop-chromium:*" --project "desktop-webkit:*" --project "touch-throttled:*" --workers=1
```

- `step`: 25 steps forward from frame 13 and 25 back, each timed from the `STEP` to the first frame presented at its target, thumb or still. The next step waits for the still. The bar is p95 at most 50 ms on desktop and 80 ms on touch.
- `shuttle`: a 2 s hold each way from frame 25. With the default ramp the rate passes 4× at 500 ms and ends near 7.5×, so the window covers the plan's 4× and everything faster. fps counts distinct frames presented; age is how long ago, in wall time, the playhead was where the oldest presented frame shows. The bar is at least 24 fps and no frame older than 100 ms.
- The JSON from each run is in [`pr-06-perf.json`](pr-06-perf.json).

| Project | Mode | Step p95 / max | Steps on a thumb | Steps with nothing loaded | Shuttle fps, forward / back | Oldest frame | Landing after release |
| --- | --- | --- | --- | --- | --- | --- | --- |
Measured at `00bef9d`, with pr-05 merged to `2a18be6`; the later merge of `504b19f` changes only how failed fetches are reported.

| Project | Mode | Step p95 / max | Steps on a thumb | Steps with nothing loaded | Shuttle fps, forward / back | Oldest frame | Landing after release |
| --- | --- | --- | --- | --- | --- | --- | --- |
| desktop-chromium | image | 14.4 / 18.9 ms | 1 | 0 | 59.0 / 59.0 | 0 ms | 218 / 214 ms |
| desktop-chromium | video | 27.9 / 32.6 ms | 2 | 0 | 52.8 / 48.0 | 0 ms | 213 / 215 ms |
| desktop-webkit | image | 152 / 155 ms | 0 | 0 | 5.0 / 5.0 | 0 ms | 285 / 253 ms |
| desktop-webkit | video | 219 / 224 ms | 0 | 0 | 3.3 / 3.0 | 0 ms | 214 / 502 ms |
| touch-throttled | image | 12.2 / 12.3 ms | 35 | 0 | 51.1 / 54.5 | 0 ms | 212 / 218 ms |
| touch-throttled | video | 10.9 / 11.9 ms | 37 | 0 | 50.3 / 48.4 | 0 ms | 301 / 214 ms |

- **desktop-chromium and touch-throttled** clear every bar in both modes. A shuttle draws blends of the stills, or thumbs above `scrub.thumbAboveFps`, both exact at the playhead, so no frame is ever older than the one asked for. On the throttled phone a sixth of the forward shuttle's frames are thumbs.
- **desktop-webkit** misses both bars here because Playwright's Linux WebKit presents about 5 frames a second through WebGL, as in pr-04's baseline. Safari's numbers come from `/probe/` on Leo's devices.
- **touch-throttled, video, before the merge: steps waited up to 9 s** in 10 of 19 runs. The stage had neither the frame's still nor its thumb, because each jumped clip went ahead of the thumbs still waiting and 4 MB clips at 10 Mbps held all four slots. pr-05's `bf68887` puts jumped clips behind waiting thumbs. After the merge, 10 of 10 repeats ran clean, with a worst step of 14 ms and no step waiting on media.

## Seams

- New files: `src/app/keys/step.ts`, `src/app/timeline/PageWheel.tsx` and `pagewheel.css`, `src/app/transport/step.css`, `src/engine/shuttle.ts`, `src/settings/url.ts`, `src/settings/wired/transport.ts`.
- Shared files touched: `src/app/Editor.tsx` (one CSS variable for the phone grid), `src/app/timeline/Timeline.tsx` (the page wheel's slot), `src/app/useLayoutClass.ts`, `src/settings/store.ts` (URL overrides), `src/styles/layout.css` (one selector), `public/probe/probe.js` (a scenario appended), `e2e/probes/perf.ts` (a result type), `e2e/layout.spec.ts` (two ARIA lines), and `e2e/play.spec.ts`, whose tooltip check now reads the open tooltip by role, since the step keys add two hidden ones.
