# pr-04 playback: live and perf evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0. These are Playwright's Linux builds of Chromium, WebKit (with GStreamer) and Firefox, not Leo's devices; `/probe/` collects the device numbers.

## iPad viewport

Leo has not run the Safari viewport probe yet, so `ipad-pro-11` uses the plan's fallback: 834 × 1194 portrait and 1194 × 834 landscape, as `IPAD_VIEWPORT` in `e2e/devices.ts`, which `e2e/layout.spec.ts` also reads. `/probe/` prints `innerWidth` and `innerHeight` per orientation under `viewport.portrait` and `viewport.landscape`. Once Leo sends them, they replace the fallback.

## pnpm check

| Step | Result |
| --- | --- |
| `tsc -b` | clean |
| Vitest | 224 tests in 31 files pass |
| `pnpm size` | 67.7 KB initial JS (limit 120 KB), 34.4 KB editor CSS (limit 60 KB) |
| Playwright, all 10 projects, 2 workers | 261 passed, 69 skipped, 0 failed in 8.4 min |

The skips are tests that do not apply to a project. This PR's are:

- the screencast outside Chromium;
- frame codes in image mode;
- the probe page in video mode, since it runs both modes itself;
- the Play tooltip on touch.

The rest are earlier PRs' skips: clipboard, phone drawer, landscape and fixed-size layouts, the smoke checks that run once, and LK10.

## @play and @engine

- `@play` presses Space on desktops and taps Play on touch profiles. It plays for 6 s, on `page.clock` in image mode and in real time in video mode. The playhead must be within one video frame of the elapsed time, past frame 03, with the LCD on the round under it. A second press must stop within one frame, and the clock must stay stopped for 1 s. In video mode the 6 s count to a tick of the engine's clock: on a loaded machine its last tick trailed the wall clock by 94 ms or more, which left the iPad 52 ms short of frame 03.
- `@engine` checks:
  - Ten seeded random rounds per mode settle on their still within dHash 4 on every profile.
  - The frame codes at R2 frame 17, R10 frame 30 and R30 frame 101 read exactly on Chromium and at most 3 frames late on Firefox (see below). WebKit skips them.
  - A lost WebGL context draws R07 again once it is restored.
  - The stage tier follows device pixels, with the backing store capped at the source width.
  - The probe page runs every scenario.

## First paint on reload

The pr-16 worker saw the stage go blank, then black for about 250 ms, then show frame 01. The black was this PR's:

- The display screen's own background is `#000`.
- The engine's opaque WebGL canvas reads black until its first draw, and that draw waits on WebGL start-up plus a fetched and decoded still.

The new `@engine` test records every frame Chromium's compositor paints during a reload, over DevTools' screencast. Each frame's stage area is classified as the empty page (uniform and light), frame 01 (dHash at most 4 from the settled still) or black.

| | Frames of one reload |
| --- | --- |
| Before, 4 of 4 runs | `page×2 black×2 frame 01×8`: black for 84 to 130 ms here |
| A poster image alone | black for one frame (up to 150 ms) in 6 of 16 reloads: the poster had not loaded by the editor's first paint |
| After | `page×2 frame 01×N`, with no black frame in 16 frame dumps and about 190 test runs |

The fix:

- The editor waits up to 1 s (`POSTER_WAIT_MS`) for frame 01's thumb, a 15 KB WebP, to decode (`src/engine/poster.ts`).
- The thumb sits under the canvas as a decorative `<img>`.
- The engine keeps the canvas hidden until its first draw.

One run in about 190 read `page frame 01 page frame 01`, and 110 reloads with frame dumps never repeated it. Its failure message now lists each frame's mean luminance, which tells the editor's panel (about 239) from a blank browser surface (255).

The empty page before the editor paints, about 300 ms on a reload here, is the editor chunk and the manifest loading, not the stage. pr-12-intro replaces that entry with the intro, and pr-18-polish measures time to ready.

## Perf baseline

How the baseline was taken:

```sh
PW_TAGS=@perf pnpm exec playwright test e2e/play.spec.ts -g @perf \
  --project "desktop-chromium:*" --project "desktop-webkit:*" --project "touch-throttled:*" --workers=1
```

- Each project runs `/probe/?only=play-<mode>`: one full play after a 2 s look at frame 01, 147 s in image mode and 148 s in video mode.
- touch-throttled is Chromium at the iPhone 16 viewport with a 4× CPU throttle and a 10 Mbps, 100 ms network.
- The JSON from each run is in [`pr-04-perf.json`](pr-04-perf.json).
- The plan's bars are soft checks: no `waiting`, `stalled` or underruns; no gap over 62.5 ms and no blank frame; decoded MB at most 300 on touch, and JS heap at most 400 MB on desktop.

| Project | Mode | Frames | Sources | Stall (waiting, stalled, underruns) | Gaps over 62.5 ms | p95 / max gap | Blank | Decoded MB | Heap MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop-chromium | image | 8592 | blend 8591 | 0, 0, 0 | 0 | 16.8 / 50.1 ms | 0 | 43.5 | 20 |
| desktop-chromium | video | 8319 | video 8318 | 3, 0, 0 | 998 | 66.7 / 150.1 ms | 0 | 48.0 | 21 |
| desktop-webkit | image | 750 | blend 749 | 0, 0, 0 | 749 | 240 / 290 ms | 0 | 43.5 | n/a |
| desktop-webkit | video | 410 | video 409 | 0, 0, 0 | 409 | 470 / 658 ms | 0 | 48.0 | n/a |
| touch-throttled | image | 8132 | blend 7917, thumb 214 | 0, 0, 214 | 3 | 33.3 / 83.3 ms | 0 | 22.8 | 20 |
| touch-throttled | video | 8241 | thumb 5969, blend 2272 | 0, 0, 14210 | 34 | 16.8 / 250 ms | 0 | 22.8 | 22 |

Every play reached its end with no blank frame and no context loss. Only desktop Chromium in image mode clears every bar; the rest is the baseline pr-05 onward improves on.

- **desktop-chromium, video.** The headless VM decodes the 1080 × 1446 H.264 High clips in software while SwiftShader draws the stage. 998 of about 3550 source frames (28%) are held over 1.5 frames, and the shown frame trails the playhead by up to 147 ms.
- **desktop-webkit.** Playwright's Linux WebKit presents about 5 frames a second through WebGL even for stills, so every gap is long. This says nothing about Safari, whose numbers come from `/probe/` on Leo's devices.
- **touch-throttled, image.** The device's full tier, 43.8 MB for the 50 stills, takes about 35 s at 10 Mbps. The first rounds played on thumbs: 214 frames, counted as underruns.
- **touch-throttled, video.** The synthetic clips total 241 MB over a 148 s play, about 13 Mbps, more than the 10 Mbps network. A 4 MB clip arrives in about the time its transition lasts, so none arrived before the playhead left it. The stage held the stills, mostly thumbs, for the whole play, which is the fallback working as designed. This bears on pr-07-video-strategy's choice for phones, and on the plan's `ready` bar, which wants clips for rounds 1 to 10 in memory before the outro ends on a phone.

## The Linux test browsers

- **Blob URLs in WebKit.** WebKit with GStreamer refuses some Blob URLs for video with `MEDIA_ERR_SRC_NOT_SUPPORTED`; the same clip over HTTP always loads.
  - Sometimes it stalls on one instead: `readyState` 0, still loading, a `stalled` event and no error. CI's first run hit this on two iPhone tests that waited 30 s for a clip, and it reproduced locally in 1 of 12 runs and 1 of 50. S1 now treats a stall before the first frame like a refusal. After that change, 50 of 50 runs passed, one of them through a stall.
  - After the first refusal, S1 loads every clip from its address and counts the refusal in `refusedBlobs`.
  - WebKit's console line for it, "Failed to load resource" at a `blob:` URL, is exempt from the console check on WebKit only.
  - The probe's decoders scenario records `blob` for each clip, which will show whether Leo's Safari does the same.
- **Cross-painting in WebKit.** WebKit paints one live `<video>`'s frame for another, so the frame-code test reads no pixels on WebKit. The probe's frames scenario reads the codes on Leo's Safari instead.
- **Where the videos live.** WebKit never loads a video under opacity 0, and Firefox settles a paused seek a few frames past its target under a clip-path host. The engine's videos therefore sit in a 2 px host behind the page.
- **Firefox lands late in the editor.** It shows R2's clip 3 frames past a paused seek, with `currentTime` on target. No smaller page reproduces this, so Firefox alone gets 3 frames of tolerance.
- **Paused seeks.** `requestVideoFrameCallback` does not fire for paused elements in Chromium or Firefox, so a paused seek waits on `seeked`.
- **First clip on the iPhone profile.** Under the full suite on 2 workers, the first clip took over 15 s to present: WebKit refused the Blob, then loaded the clip again over HTTP, behind the stills still being prefetched. The whole iPhone suite passed alone, 51 of 51. The waits for a clip's first frame are now 30 s, in the specs and in the probe's frames scenario.
- **Firefox without a display.** Headless Firefox on a runner with no X display blocks WebGL2 ("AllowWebgl2:false"), and forcing it on exhausts its GL drivers. CI runs `pnpm check` under `xvfb-run`, where it gets a context.
- **No WebGL at all.** Where the renderer can't get a context, as in Safari's Lockdown Mode, the engine logs a warning and the stage keeps its poster, frame 01's thumb. The rest of the editor runs: with `getContext` stubbed to return no WebGL in Chromium, the editor loaded and played to 0:02.5 over the poster, with no page error.

## The probe page

`/probe/` runs six scenarios and prints one JSON object. It is headed by these fields:

- `probe`, `ua` and `os`;
- `dpr` and `touchPoints`;
- `viewport`: the last `innerWidth`, `innerHeight` and visual viewport seen in each orientation;
- `reloadedDuringRun` and `hiddenDuringRun`.

| Scenario | What it records |
| --- | --- |
| `webgl` | WebGL2, the unmasked renderer and vendor, `MAX_TEXTURE_SIZE`, and whether `WEBGL_lose_context` exists |
| `decoders` | Per synthetic clip: time to the first frame, size, the frame shown after a paused seek (`frameAtSeeked`, then `shownFrame` 250 ms later), the clip read from its code, and whether a Blob URL loads |
| `range` | A `Range: bytes=0-1023` request for a clip, passing on a 206 with 1024 bytes |
| `frames` | The engine's own frame at R2 frame 17, R10 frame 30 and R30 frame 101, read from the stage by its frame code |
| `play-image`, `play-video` | One play in the editor: `stall`, `seam` and `memory` as in the perf baseline, plus `refusedBlobs` |
