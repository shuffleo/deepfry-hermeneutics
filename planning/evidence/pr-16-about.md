# pr-16 About: motion, interruption and perf evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0, at the defaults: `about.openMs` 360, `about.closeMs` 240, `delight.morphOvershoot` 1.1, `delight.morphFadeMs` 120, `delight.scrambleMs` 900, `delight.scrambleLetters` 4, `delight.scrambleOffsetMs` 80, `a11y.reducedFadeMs` 150.

## Choreography

### Timeline: open, with DL7 and DL8 on

| Element | Role | Starts | Duration | Motion | Relationship |
| --- | --- | --- | --- | --- | --- |
| Surface (`AboutMorph.tsx:30`) | Lead | 0 ms | 360 ms | grows from the About key's box to its own, `back.out(1.1)` | — |
| Surface opacity (`AboutMorph.tsx:36`) | Support | 0 ms | 120 ms | fade, settle ease | Together with the grow, so the key's box is never an empty frame |
| Backdrop (`About.tsx:58`) | Support | 0 ms | 360 ms | fade, settle ease; the blur holds at 4 px | Together with the surface |
| Content: title, copy, close key (`AboutMorph.tsx:37`) | Support | 240 ms | 120 ms | fade | Sequence: lands with the surface, which carries it |
| Title scramble (`About.tsx:68`) | Decoration | 240 ms | 900 ms | letters settle left to right behind a run of 4 scrambled ones | Starts with the content fade, title first (DL8) |
| Lead and paragraphs | Decoration | 320, 400, 480, 560, 640 ms | 900 ms each | the same | Each 80 ms behind the block before |

The close plays the same timeline backwards at 360 / 240 = 1.5× speed: the content fades out in 80 ms, the surface shrinks into the key over 240 ms and fades over its last 80 ms, and the backdrop fades over the whole 240 ms. A scramble still running freezes where it is. With DL7 off the surface fades and scales from 1.03 to 1 in place over 360 ms with the content inside it, and the scramble starts at 0 ms. Under reduced motion the surface and the backdrop fade for 150 ms, nothing scales, and the text shows whole (AX1).

### What doesn't move, and why

- The content has no entrance of its own beyond one fade: the surface carries it, so the paragraphs never rise or stagger in.
- The close key never scrambles: it is a control and has to read at once.
- The backdrop's blur holds at 4 px while its tint fades; animating a blur redraws it every frame, as the kit's touch CSS already decided.
- The page behind stays still and inert; only the backdrop dims it.
- The About key itself: the surface leaves from its box, and the key stays put under it.

Two choreograph rules yield to Leo's spec here. DL8 asks for a uniform 80 ms between blocks, where choreograph prefers offsets that vary; the blocks' lengths differ, so they finish at different times anyway. DL7 and DL8 both run on the same container, where choreograph allows one entrance per container; the scramble starts only when the morph has landed, so the two never compete.

### Feel check

- Scrub the recording at 240 ms, where the content starts to fade: the morph should read as the key opening into the dialog, not as a panel flying in from the corner.
- At 520 px wide on the Mac the 1.1 overshoot moves further than on the phone; judge whether it reads as a settle or a bounce.
- Watch the last 80 ms of the close: the surface should read as going back into the key.
- Whether six scrambles 80 ms apart read as one wave down the copy or as six separate effects.

## Interruption

Two rows failed in the tests and one in the recording, and all three were fixed. The rest held because the design planned for them, after reading how ui-sdk's Dialog treats focus, Esc and the page while it is not modal.

| Where | Interrupted by | What happened | Fix |
| --- | --- | --- | --- |
| About, any motion | The first frame after a press | Failed: GSAP counted the time React and layout took, so the first frame drawn was already well into the motion | A change of direction holds the frame and starts on GSAP's next tick (`About.tsx:88`, `About.tsx:98`) |
| About, reduced motion | Opening | Failed: the surface drew at `scale(1.03)`, because the minifier folds the kit's `transform: none; scale: 1.03` into one `transform` | Inline `transform: none` on the surface (`About.tsx:171`) |
| About, closing | The About key | Held: it reopens from where it is | The close is the open reversed (`About.tsx:99`), and the dialog stops being modal as the close starts, so the page and the key are live (`About.tsx:167`) |
| About, closing | A press on Mute through the overlay | Held: the press lands on Mute, which keeps focus | `pointer-events: none` on the closing dialog and backdrop (`about.css:21`, `about.css:31`) |
| About, reopened mid-close | Esc | Held: it closes again | A dialog that is not modal takes Esc only with focus inside, and focus went back to the key as the close began, so a reopen moves focus back in (`About.tsx:143`) |
| About, reopened mid-close | Focus coming back in | Failed in the recording: focus went to the dialog's container, whose ring stood at the dialog's resting box while the surface was still small and moving | Focus returns to the element that had it, inside the surface, so its ring moves with the morph (`About.tsx:154`, `About.tsx:143`) |
| Scramble | Esc mid-scramble | Held: the copy holds still as it closes, and the next open scrambles from the start | The scramble pauses as the close starts (`About.tsx:96`), and each open builds a new one |
| Scramble | A reopen mid-close | Held: it picks up where it stopped | `enter()` resumes it (`About.tsx:90`) |

`e2e/interrupt-about.spec.ts` covers each row with the morph on and off, plus five inputs in a second (key, Esc, key, Esc, key), which end open with one dialog and one backdrop. The opening and closing tests record every frame and fail on any jump larger than the steepest motion could make since the frame before.

Needs a real finger on a real phone: the tap through the closing backdrop in iOS Safari, and how the morph feels at 120 Hz on ProMotion. Every motion check here ran in browsers drawn in software, and the interruption tests run in Chromium and Firefox only (see Frame rates below).

## Perf

`PW_TAGS=@perf pnpm exec playwright test e2e/about.spec.ts -g @perf --project "desktop-chromium:*" --project "touch-throttled:*" --repeat-each 3`:

| Project | Open-to-settled, 3 runs | Budget |
| --- | --- | --- |
| desktop-chromium:image | 408, 417, 402 ms | 450 ms |
| desktop-chromium:video | 433, 393, 395 ms | 450 ms |
| touch-throttled:image | 505, 509, 493 ms | 600 ms |
| touch-throttled:video | 503, 491, 534 ms | 600 ms |

The time runs from the press to the frame where GSAP draws the settled dialog, content fade included. In one desktop run, the click handler ran 6 ms after the press. React and ui-sdk then took 18 ms to mount the dialog, and the session took 11 ms to build and start. The 360 ms motion followed, plus a wait of up to one frame, which is 50 ms at this VM's 20 fps. The page's first gesture makes the kit's AudioContext, about 25 ms here, whatever is pressed. So a Shift before the press takes that cost, and the press times About alone.

The scramble dropped 0 frames of 76 to 78 on touch-throttled in all six runs, against 2% allowed. The count runs from the content fade's start to the last block's end.

### Frame rates on this VM

Chromium draws the desktop open dialog at 20 fps and touch-throttled at 60 fps. WebKit draws it at 2 to 4 fps (250 to 650 ms a frame) and Firefox at 8 to 10. GSAP counts a frame over 500 ms as 33 ms, so in WebKit a 360 ms open takes 1.2 s of wall time. So the open-to-settled test runs on Chromium only; the plan also names desktop-webkit as a perf project, but its 1.4 s here measures the VM's software renderer, not Safari.

On the iPhone profile WebKit draws each frame of the open and the close, the backdrop's blur under a fading surface at 3× density, in 0.45 to 1.6 s, and the dialog at rest or the page without it in 16 ms. Here a 240 ms close took 2.9 to 3.5 s. CI's runners, one worker on a small machine, draw About about once a second: on the first CI run a 240 ms close took over 5 s and the 900 ms scramble 24 s, nearly every About test failed in WebKit, and two of the three shards ran into the job's 30-minute limit, against 5 minutes on #7.

So the About specs now:

- run on the image projects only, as About does not depend on the media tier;
- run `@about` and the scramble's size and screen-reader test in WebKit too, with 30 s for a close to end and triple the test timeout, and time the reduced-motion fade on GSAP's clock, which counts a frame over 500 ms as 33 ms;
- skip WebKit for `@interrupt` and the frame-by-frame `@delight` checks, which need frames often enough to read a motion by, and whose 1 s motions would each take 30 frames there. They run in Chromium and Firefox.

Their WebKit share takes 3.2 minutes on one worker held to two cores, and all About specs 2.5 minutes here on four. GSAP's lag smoothing stays as it is: it is global, other PRs' motion shares it, and no real device draws a frame of About over 500 ms. The continuity check scales with the gap between frames, and presses that must land mid-motion skip Playwright's two-frame stability wait.

## Web Interface Guidelines review

Read-only review of the PR diff against the pinned guidelines in `web-design-guidelines/references/command.md`.

- `src/app/About.tsx:14`: the brand in the title and copy lacks `translate="no"`. Kept: the copy is a placeholder until leo-about-copy, and marking the brand inside a scrambled block needs `ScrambleText` to take markup, which can come with Leo's text.
- `src/app/About.tsx:175`: the copy's scroll region is focusable with no role or name. Kept: it takes focus so a keyboard can scroll it, and axe passes; a screen reader reads its text.
- `src/styles/about.css:39`: `text-wrap: pretty` on the copy, none on the title. Kept: the title is one short line on every profile.
- Everything else passes: the About key has `aria-label` and `aria-haspopup="dialog"`, the dialog is named by its title and described by its lead paragraph, the scroll region contains overscroll and shows a `:focus-visible` ring, safe-area insets bound the dialog, curly quotes throughout, motion uses only transform and opacity with reduced motion honoured, every motion is interruptible, and there is no `transition: all`.
