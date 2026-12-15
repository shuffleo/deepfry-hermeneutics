---
name: HK-Maxxing site
overview: "Build the HK-Maxxing / Damnatio memoriae site on Cloudflare Pages for desktop, tablet and phone. A fake Gemini chat built from prompt-kit parts types out and replays 50 Nano Banana Pro rounds, then one of seven outro variants carries the images into an iMovie style editor. A subtle Skip intro button at the bottom right stops it at any point. The editor is dressed in the spec-01 hardware kit: the player in a display bezel, an LCD frame counter, previous, play and next keys, a mute key beside a bar graph of the ambient audio, a timeline you skim, click, drag or flick (or a page wheel in its place), and a Notes and Stats inspector whose stats draw coloured boxes on the player. Desktop gets a draggable loupe and a pixelated hover cue. Phones and tablets pinch and double tap to zoom the media only, and the UI cannot be zoomed. Delight effects after Vaul, Magic UI, Fancy Components and motion-primitives each sit behind a pane toggle, animated by GSAP with no Motion runtime. Image mode and video mode pass every test, so nothing waits on Kling. The URL flag ?devmode=true shows a developer mode button: Stats.js, a collapsible Tweakpane over one settings registry, and on desktop an editable analysis panel for frame.io style notes. React 19 + Vite + Tailwind v4 utilities, three.js stage, GSAP and Theatre.js, ui-sdk under spec-01, Material Symbols icons. Test first with Playwright from the first PR, including flash and interruption checks. PR workers use eight agent skills installed for every agent, and Leo's spec wins where they disagree. 22 PRs, each saying what Leo checks. The first 11 open as one stack that Leo reviews in one sitting."
todos:
  - id: pr-01-foundation
    content: "Replace planning/hk-maxxing-plan-2026-12.md with this plan. Scaffold Vite + React 19 + TS strict + Tailwind v4 utilities (no preflight), Vitest, Playwright 1.66.0 pinned (5 device projects, iPhone 16 and iPad Pro 11 from its profiles, x 2 media modes, plus a throttled touch perf project), CI. Data model and parsers, settings registry, the dev mode shell behind ?devmode=true (dev button, Stats.js, collapsible Tweakpane), one vendor script for spec-01 with the Material Symbols icon adapter and for the copied UI parts, self-hosted fonts, and an app shell that lazy-loads the editor. Test first. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-pages-connect
    content: "Leo connects the Cloudflare Pages project to the repo with the production branch set to production, so every pushed branch, main included, gets a preview URL. Setup only, no production deploy."
    status: pending
  - id: pr-02-media
    content: "Still tiers including the native-size zoom tier, contact sheet, synthetic clips, encode-clips, verify-media, measure-seams, manifests for hk.nano-banana-pro (image mode) and test.synthetic (video mode), /dev/ pages on previews. Model: claude-opus-5-5-high."
    status: pending
  - id: pr-03-layout
    content: "Phone, tablet, desktop and short layouts after iMovie, dressed in spec-01: the stage in a Display bezel, the LCD frame counter and timecode, the transport keys with mute, loupe and dev slots, kit Tabs for the inspector, strip and reel timelines. The transport, stage overlays and keys collect one file per part. Static, on a stub player. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-04-playback
    content: "Framework-free engine, three.js stage, image-mode morph, video-mode baseline (strategy S1), play and pause, transport events, device probe page. Both modes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-device-runs
    content: "Leo opens the probe page on his iPhone 16 (iOS 27.2.1) in Safari and in Chrome and on his iPad Pro 11-inch (2nd generation, latest iPadOS) in Safari, taps Run, and sends the JSON. At pr-04, pr-05, pr-07, pr-10, pr-18 and pr-19."
    status: pending
  - id: pr-05-scrub
    content: "Tap to fast-scrub, drag and wheel on the strip, hover skim, reel flick with snap and settle, keyboard paths. Both modes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-06-transport
    content: "Previous and next frame keys and arrow keys, a long hold to shuttle, release lands on a frame, and the page-wheel timeline variant on the kit's PageWheel. Both modes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-07-video-strategy
    content: "Video playback bakeoff on synthetic clips against the named predicates, on desktop browsers, the throttled touch project, Leo's iPhone 16 and his iPad Pro. Keep the winner, delete the rest, record results. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-08-panel
    content: "Inspector: Notes on placeholder notes (anchored, color-coded, tap to scrub, follows playback) and Stats with hand-counted labels, the per-frame noise measure as a line chart, and coloured boxes on the player when a stat is tapped. Offline measure script. Phone inline card plus a Vaul sheet or the ui-sdk drawer. Progressive blur on the lists and the optional sliding tab highlight, each behind a pane toggle. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: vision-draft
    content: "Draft alt text for the 50 stills now, and counts with boxes for every label in stats.json, rerun for each label Leo adds in dev mode. Leo corrects both. Model: gemini-4-neon-xhigh."
    status: pending
  - id: pr-09-loupe
    content: "Desktop loupe: toolbar key and click on the image, scale-in with a slight bounce, drag to relocate, magnify-3d style lens on the native-size tier, keyboard and wheel controls, settings in the pane. Plus the pixelated hover cue on the player and the optional + label beside the pointer. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-10-touch-zoom
    content: "Phones and tablets: pinch zoom and pan on the media only, capped, double tap to a fixed zoom and back to fit, no zoom controls. The UI cannot be zoomed, built with touch-action only, never the viewport meta tag, and proven on Leo's iPad Pro and iPhone 16 with the probe's zoom page. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-11-annotate
    content: "Dev mode analysis panel on desktop: frame.io style notes stamped at the playhead, optional loupe areas, and the editable Stats label list, saved to the repo under pnpm dev or exported from previews and landed with pnpm notes:import. Viewers who tap an area note see its loupe. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-12-intro
    content: "Fake Gemini UI from prompt-kit parts in Google Sans Flex: prompts type out with GSAP SplitText, Send breathes under a glow-effect layer, images 01 and 02 develop on two taps, and a subtle Skip intro button at the bottom right from first paint. Theatre.js project, its core loaded after first paint. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-13-intro-auto
    content: "Auto rounds 3 to 50 on the Theatre speed ramp with a 200 ms floor, each reveal gated on decode, then the three.js outro layer landing in the editor with the stack-grid variant. The flash check passes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-14-outro-variants
    content: "The other six outro variants behind outro.variant: magnify-trail, spiral, depth, contact-sheet, mahjong and crt-off. Leo picks one. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-15-audio
    content: "Ambient audio that follows the transport, a synthesized stand-in driven by the noise measure until Leo's files land, the mute key, the mini bar graph from an AnalyserNode, and kit UI sounds through the same mute. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-ambient-audio
    content: "When he makes the audio, Leo picks the AI tool and one loop length from 12 to 30 s, generates one ambient loop per image to the audio spec, and drops the files with audio.csv in the Drive folder. Gates only pr-20."
    status: pending
  - id: pr-16-about
    content: "About key and ui-sdk Dialog in the kit skin. It opens as a GSAP Flip morph from the key after motion-primitives morphing-dialog, and its text scrambles in after Fancy Components scramble-in, each behind a pane toggle. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-about-copy
    content: "Leo writes the About copy: intent and creators."
    status: pending
  - id: pr-17-tags
    content: "YOLO26 tag catalogue: offline detection on the 50 stills, per-class line charts in Stats, boxes on tap, and YOLOE-26 text-prompt drafts for Leo's hand labels. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-settings-export
    content: "From pr-03 on, Leo tunes values in dev mode and either saves them as defaults under pnpm dev or sends an exported settings file from a preview. Each lands as new defaults in the next PR."
    status: pending
  - id: pr-18-polish
    content: "Reduced motion, focus, contrast, VoiceOver walkthrough, the full web design and motion review, interruption pass, flash check, byte budget, time to ready, full suite in all 10 projects, Leo's latest settings and delight toggles as defaults. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-kling-all
    content: "Leo exports the 49 clips at 1080p to the export spec. Gates only pr-19. Model: Kling 4.0 image-to-video, first and last frame."
    status: pending
  - id: pr-19-kling
    content: "Encode the 49 Kling masters, verify, measure seams, tune seam handling, switch the HK view to video mode, rerun every predicate. Lands whenever the clips arrive. Model: claude-opus-5-5-high."
    status: pending
  - id: pr-20-audio-files
    content: "Encode Leo's 50 ambient loops, verify loop points and loudness, switch audio.source to files. Lands whenever the files arrive. Model: claude-opus-5-5-high."
    status: pending
  - id: leo-notes
    content: "From pr-11 on, Leo writes his forensic notes and note kinds in the dev mode analysis panel, under pnpm dev or on a preview."
    status: pending
  - id: pr-21-notes
    content: "Land Leo's notes in place of the placeholders and rerun the notes checks. Model: claude-opus-5-5-high."
    status: pending
  - id: pr-22-launch-prep
    content: "Before the public launch, compile dev mode out of the production build: no dev button, no ?devmode=true, no Stats.js, Tweakpane or analysis panel code. Previews and pnpm dev keep it. Model: claude-opus-5-5-high."
    status: pending
  - id: deploy
    content: "Production deploy to Cloudflare Pages after pr-22, only on Leo's explicit go."
    status: pending
  - id: leo-review-first-half
    content: "Leo reviews the first 11 PRs (pr-01 to pr-06, pr-08, pr-09, pr-12, pr-13, pr-16) in one sitting the next HKT morning and merges them bottom-up with merge commits, after turning on automatic head-branch deletion. Agents open PRs and never merge."
    status: pending
  - id: verify-each-pr
    content: "Rerun each PR's unit, live and perf boxes on its head before merge and record the numbers. Model: claude-opus-5-5-high."
    status: pending
---

# HK-Maxxing site plan

## Concept

*Damnatio memoriae* is the Roman erasure of a person from public memory. In HK-Maxxing the erasure works by excess.

Leo gave Gemini's Nano Banana Pro one prompt: "A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing." Then he sent "Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong" again and again. Fifty images came back. Each round piles on more Hong Kong until the image glitches and the city turns into a caricature of itself. Fifty answers 五十年不變, the promise that Hong Kong would stay unchanged for fifty years.

The site replays the fifty rounds as a fake Gemini chat. Then it opens them as a video editor, so a visitor can scrub the overwrite frame by frame, magnify any corner of it, watch the counts of neon signs, characters and lion dancers rise and fall, and read Leo's forensic notes on what each frame shows and what it has lost.

This build covers one series: Hong Kong on Nano Banana Pro.

## The experience this plan builds

1. **Intro.** The seed prompt types itself into the composer of a fake Gemini UI built from prompt-kit parts, one character at a time behind a caret. A small "Skip intro" button at the bottom right goes straight to the editor at any point. The Send button breathes under a soft glow. A tap sends it, and image 01 develops like a diffusion preview. The "Try harder" prompt types in and Send breathes again. A tap produces image 02. From round 3 the UI taps Send by itself, and rounds 3 to 50 run on an accelerating fast-forward. At round 50 the Gemini UI fades and one of seven outro variants carries the 50 images into the timeline and frame 01 onto the stage. Leo picks the variant.
2. **Editor.** Each device gets iMovie's arrangement for that device, built from the spec-01 hardware kit. The stage sits in the kit's display bezel. Under it, the transport row holds an LCD with the frame number ("05") and the timecode, a small bar graph that moves with the ambient audio, the previous, play and next keys, and a mute key. On a phone, a filmstrip of large frames flicks under a fixed playhead below the transport, and Notes and Stats sit at the bottom, where a sheet slides up with the full list. On a tablet, the stage and the inspector sit side by side over the same flick filmstrip. On a desktop, the arrangement matches the tablet, but the filmstrip fits the width: hover skims it, a click sets the playhead, and a drag scrubs. A tap on a frame fast-scrubs to it through the transitions in between. Previous and next step one frame, and a long hold on either shuttles. Space plays and pauses. A page wheel can take the filmstrip's place, and Leo picks one.
3. **Looking closer.** On a desktop, a loupe key beside the transport, or a click on the image, scales a magnifier in with a slight bounce. It drags anywhere on the image and keeps its place. Hovering the image breaks it into pixel blocks under the pointer as a cue that it responds, and an optional "+" label beside the pointer says a click magnifies. On phones and tablets, a pinch zooms and pans the media inside the stage, and a double tap zooms to a fixed level and back, as in Photos. The controls cannot be zoomed.
4. **Notes and Stats.** Notes follow playback and jump the playhead to their moment. A note can mark an area of its frame, and tapping it opens the loupe on that area at the size and zoom Leo recorded. Stats count Leo's labels per frame, starting from neon 招牌, Chinese characters, food delivery workers and 舞獅, a list he extends in developer mode, chart a noise measure that shows the image decaying and healing, and list YOLO26's tags with a line chart each. Tapping a stat draws its boxes on the player.
5. **Two media modes.** In image mode, each transition is a shader morph between two stills. In video mode, each transition is a Kling clip. The view's manifest sets the mode. The HK view runs in image mode until the Kling clips land. Video mode works from the first playback PR on a synthetic test view. The HK full play is 49 × 3 s = 147 s.
6. **Developer mode.** With `?devmode=true` in the URL, a developer mode key appears beside the transport. It shows Stats.js in a corner, a collapsible Tweakpane at the side, and on a desktop an editable analysis panel where Leo stamps notes at the playhead. The pane also turns each delight effect on or off. The key comes out of the production build before the public launch.
7. **Later.** After the first full play, six neon view buttons fade into the top bar to switch city and image model. This plan builds the data and the seams for them, not the feature.

## Decisions

- **Framework.** React 19 + Vite. ui-sdk's React package needs React 19, GSAP ships `useGSAP` for React cleanup, and Vite emits a static `dist/` that Pages serves with no server. Tailwind v4 utilities style the copied prompt-kit and delight parts ([Gemini UI: prompt-kit](#gemini-ui-prompt-kit)).
- **Player chrome.** ui-sdk parts dressed in the spec-01 hardware kit, not a player library. A timeline of 50 fixed frames is a slider with thumbnails, far less than an editor. The survey below backs this, and [UI kit: spec-01](#ui-kit-spec-01) says what the kit supplies and where it does not fit.
- **three.js** draws the stage canvas, used directly without React Three Fiber, so the frame loop never goes through React. The stage also draws the loupe lens, the pixelated hover cue and the touch zoom as passes and uniforms on the same canvas. The outro runs in its own short-lived three.js layer.
- **Motion engines.** Each animated element has one owner. Theatre.js owns authored sequences that Leo tunes by hand in its studio: the intro timing and the speed ramp. GSAP owns state-driven motion: the typed prompt, the breathing glow, the outro variants, the fast scrub's easing, the loupe's scale-in, the double-tap zoom, panel and tab transitions, the tab highlight, the "+" label, About's morph and scramble, and the stats bars. Vaul owns its own sheet on phones. Motion (`motion/react`) is not installed: the delight parts written for it are rewritten on GSAP ([Delight libraries](#delight-libraries)).
- **Theatre.js** is pinned at `@theatre/core@0.7.2`, the latest public release (May 2024). `@theatre/studio` is AGPL and loads only in dev behind `import.meta.env.DEV`. Exported keyframes live in `src/motion/theatre-state.json`.
- **ui-sdk** supplies the behavior under every kit part: `Slider` (the timeline's accessible control), `Toolbar`, `Toggle` and `Button` (transport, mute, loupe and dev mode), `Pagination` (the page wheel), `Tabs` and `Scroll Area` (inspector), `Drawer` (the pane on phones, and the full lists when `delight.vaul` is off), `Dialog` (About), `Tooltip` (shortcut hints), and `registerShortcut` for keys. No hand-rolled `role=` attributes on ui-sdk parts. Pinned at `@ui-sdk/react@0.1.0-beta.25`. The intro loads no ui-sdk: its Send and "Skip intro" are native buttons, which keeps ui-sdk's 14.6 KB gzip for a `Button` alone out of the first chunk.
- **Icons.** Material Symbols Outlined, weight 300, optical size 24, fill 0, grade 0, drawn at 24 px. `scripts/fetch-icons.ts` downloads `symbols/web/<name>/materialsymbolsoutlined/<name>_wght300_24px.svg` from `google/material-design-icons` (Apache-2.0) at a pinned commit, for the names in `src/app/icons/icons.json`. The SVGs are committed and inlined as React components with `fill="currentColor"` and `aria-hidden="true"`. There is no icon font, so nothing flashes while a font loads and no request leaves the site. The npm package `@material-symbols/svg-300` ships optical size 48 only, so it does not meet the spec. The kit's own icon component is replaced by an adapter onto these SVGs.
- **Typed prompt.** GSAP SplitText, not Pretext, Magic UI's typing animation or Fancy Components' typewriter. See [Typed prompt and Pretext](#typed-prompt-and-pretext).
- **Gemini UI.** prompt-kit parts copied as source, set in Google Sans Flex, with Gemini's light and dark surfaces. See [Gemini UI: prompt-kit](#gemini-ui-prompt-kit).
- **Delight libraries.** Effects after Vaul, Magic UI, Fancy Components and motion-primitives, each behind a pane toggle. Vaul is installed. The rest are copied and animated by GSAP. See [Delight libraries](#delight-libraries).
- **Settings.** Every layout, interaction, motion, look and audio value lives in one typed registry, `src/settings/registry.ts`, with its defaults in `src/settings/defaults.json`. Tweakpane renders the pane from the registry inside developer mode. See [Settings registry and Tweakpane](#settings-registry-and-tweakpane).
- **Developer mode.** One way in: `?devmode=true` shows the developer mode key. Without the flag there is no key, no dev code is requested, and no saved setting applies. Every build honors the flag until pr-22, which compiles developer mode out of the production build before the public launch. See [Developer mode](#developer-mode).
- **Media modes.** `V_Mode` in the view's manifest is `"image"` or `"video"`. Image mode is a first-class mode with its own shader, not a fallback. All tests run in both modes.
- **Devices and browsers.** The real devices are Leo's iPhone 16 on iOS 27.2.1, in Safari and in Chrome, and his iPad Pro 11-inch (2nd generation) on the latest iPadOS, in Safari. The probe records each device's OS version with its results. Chrome on iOS uses WebKit in Hong Kong, so the two share an engine, but their toolbars leave different heights, so both are tested (inferred: Apple allows other engines only in the EU and Japan). The desktop target is the latest Chrome and Safari on a Mac. There is no Android target. The support policy is the latest two major versions of Safari (macOS, iOS and iPadOS), Chrome and Firefox. Every API the plan uses is in all of them except `scrollend`, which arrived in Safari 26.2. Settle detection therefore uses a scroll-idle timer everywhere, with one code path.
- **Hosting.** Every asset is served same-origin from Pages. Each file stays under Pages' 25 MiB limit, so WebGL textures need no CORS setup. If the chosen video strategy needs a larger file, clips move to R2 behind a custom domain with CORS.
- **Timeline math.** A view's timeline is its transitions in order, each with its own duration. Frame `r` sits at the sum of the durations before it. For HK that is 49 × 3000 ms, so frame 50 sits at 147 000 ms. The timeline's x axis counts frames, not milliseconds, so every transition gets the same width on screen whatever its duration.
- **Analysis.** The noise measures and the YOLO26 detections are computed offline by Python scripts in `analysis/`, and only their JSON output is committed and shipped. CI never runs them; it parses their output. YOLO26 and YOLOE-26 are AGPL-3.0 and run only offline in `analysis/yolo/`. The site never ships, imports or serves them or their weights.
- **Audio.** Web Audio, one `AudioContext` for the ambient loops, the analyser that feeds the bar graph, and the kit's interaction sounds, behind one master gain that the mute key controls.
- **Safety.** The intro and outro can be skipped at any point (WCAG 2.2.2), and they never flash more than 3 times in a second (WCAG 2.3.1). The auto rounds hold a 200 ms floor between images, and a flash check measures every variant.
- **Agent skills.** Eight chosen skills are installed in Leo's personal skills for every agent. Leo's spec wins wherever a skill disagrees, per the override list in the skills README. See [Skills for PR workers](#skills-for-pr-workers).

### Typed prompt and Pretext

Checked on 13 Dec 2026: `chenglou/pretext`, npm `@chenglou/pretext` 1.0.0 (published 14 Oct 2026), MIT, about 51k stars, last push Nov 2026. Its README calls it a "Pure JavaScript/TypeScript library for multiline text measurement & layout". `prepare(text, font)` and `layout(prepared, maxWidth, lineHeight)` return a paragraph's height and line count without DOM reflow, and `layoutWithLines` and `walkLineRanges` hand back line ranges for drawing text on canvas, SVG or DOM. It does not animate. It needs the web font loaded before `prepare`, font sizes in px, and a named font, because `system-ui` measures wrong on macOS. Measured gzip is 39.4 KB.

The verdict is to skip it. A typed prompt needs no text measurement. With GSAP SplitText, the whole prompt sits in the composer from the first frame, split into characters that start hidden (`visibility: hidden`) and turn visible one by one. The composer therefore has its final height before the first character shows, with no layout shift, and nothing has to be measured. SplitText costs 3.2 KB gzip on top of the GSAP core the site already ships. Its `aria: "auto"` option labels the parent with the full text and hides the character spans, so a screen reader reads the prompt once and whole. Pretext would earn its 39.4 KB only if the prompt were drawn on the three.js canvas, or if the chat thread needed virtualizing, and 50 bubbles do not. GSAP's TextPlugin was also rejected: it rewrites the element's text, so the composer would grow line by line as the text types.

Leo also offered Magic UI's typing animation and Fancy Components' typewriter, and asked for the simplest. Both set the element's text to a growing slice of the string each tick, so the composer would grow as it does with TextPlugin, and both import Motion, which the site does not install. The SplitText typing is the simplest of the three here: it reuses GSAP and needs no layout work. It takes Magic UI's three caret styles and its blink (IN3), and `delight.typing` turns it off (DL1).

## UI kit: spec-01

Checked on 14 Dec 2026. `shuding/spec-01`, MIT ("Copyright (c) 2026 Shu Ding"), created 13 Nov 2026, last commit `b8f91b6` on 14 Nov 2026, 161 stars, one author. Its README: "A hardware theme for Vercel UI SDK… Every control here is a Vercel UI SDK component underneath." It ships as a shadcn registry at `https://spec-01.vercel.app/r/registry.json` with 122 items: the `hardware` skin, 61 components, 52 examples and 7 devices. The skin is plain CSS scoped to `[data-skin="hardware"]` with `data-kit` hooks, no Tailwind. Every item depends on `hardware`, which installs the `<Hardware keyColor={{ l, c, h }}>` root (an OKLCH key color), the skin CSS, and page-wide behaviors: haptics, synthesized interaction sounds, a block caret, keyboard-only focus rings and Safari's Tab order.

**What the site uses, against Leo's list.**

| Leo asked for | Kit part | Where |
|---|---|---|
| Display frame | `Display` with `aspect` set to the view's ratio, `"56 / 75"` for HK | the stage: the three.js canvas sits in the display screen, inside the 11 px black bezel |
| LCD monitor | `Lcd` and `LcdDigits` (unlit digits show as a ghost "88") | the transport: the frame number "05" and the timecode |
| Buttons | `Button`, `ButtonGroup`, `Toolbar` | previous, play and next as one group; mute, loupe and dev mode; Send stays Gemini's |
| Tabs | `Tabs` | Notes and Stats, with motion-primitives' sliding highlight as an option (DL5) |
| Audio wave | `BarGraph` | the mini graph beside the LCD. The kit has no waveform part. Its music-player device draws a 16-bar spectrum, and `BarGraph` is its level meter, so the graph is a `BarGraph` fed from an `AnalyserNode`. |
| Pagination | `PageWheel` over ui-sdk `Pagination` | the page-wheel timeline variant |
| Everything else | `Slider` skin, `Drawer`, `Dialog`, `Tooltip`, `Scroll Area` | strip, phone drawer (or a Vaul sheet, DL3), About, shortcut hints, lists |

**How it is installed.** `scripts/vendor.ts` copies the source of the items above from `shuding/spec-01` at a pinned commit into `src/kit/`, rewrites `@/registry/hardware/` imports to `@/kit/`, keeps the MIT notice in `src/kit/LICENSE`, and records the commit and item list in `src/kit/VENDOR.md`. The shadcn CLI is not used, for two reasons. The items declare `@ui-sdk/react@0.0.0-20261111125312.ga16c1d57`, a snapshot that npm does not have (404), so `shadcn add` cannot install them as published. And the CLI expects a shadcn project with `components.json`. The vendored copies run on `@ui-sdk/react@0.1.0-beta.25`: every one of the 34 ui-sdk exports they import exists in beta.25, checked by importing each one, and `tsc` checks their props. An upstream update is a rerun of the script at a newer commit. The same script copies the prompt-kit parts and Magic UI's blur into `src/vendor/`, reading one file per source in `scripts/vendor/` with its repo, commit, files and rewrites.

**Where it does not fit, and what the plan does.**

1. **Light panels against iMovie's graphite.** The kit is built from light molded panels and has no dark theme. Leo asked for the kit and for the iMovie direction, and both cannot set the color scheme. The kit owns the look. iMovie owns the arrangement and the interaction: the viewer above the timeline, the skimmer, the fixed playhead on touch, the inspector at the bottom on phones. The stage sits in the kit's black display bezel, so the images still read against black.
2. **The kit's `Device` shell zooms a whole device down to fit a narrow page instead of reflowing it.** The site does not use `Device`. Kit parts sit in the responsive iMovie grid.
3. **Icons.** The kit's `icon.tsx` imports `@carbon/icons-react`. Leo's spec is Material Symbols. The vendor script replaces `icon.tsx` with an adapter that keeps the kit's `<Icon name>` API and maps each kit name the vendored items use (`prev`, `next`, `chevron-down`, `info`, `close`, `plus`, `minus`, `more`, `check` and the rest) to a Material Symbols SVG. It fails on an unmapped name. Carbon is never installed.
4. **Font.** The skin imports IBM Plex Mono from Google Fonts with `display=block`, which is a third-party request and a wait on invisible text. The site self-hosts a Latin subset of IBM Plex Mono (OFL-1.1) as woff2, preloads it, and drops the import. IBM Plex Mono has no CJK glyphs, so labels such as 招牌 and 舞獅 fall back to the system's CJK font, PingFang HK on Apple devices (inferred).
5. **Sounds and haptics.** The skin plays a synthesized click on every press and fires the iOS haptic through a hidden switch, with its own mute in `localStorage`. The site routes the kit's sounds through the master gain and the mute key, and exposes `audio.uiSounds` and `look.haptics`.
6. **Motion.** The kit's eases never overshoot ("mechanisms move rather than springs"). Leo asked for a slight bounce on the loupe, so that motion overshoots, and so do the delight effects he turns on that carry a small bounce from their libraries (DL5, DL7). Everything else uses the kit's `--ease-detent` and `--ease-settle`.
7. **Weight.** All skin CSS is 453 KB raw and 170 KB gzip, of which 106 KB gzip is base64 texture PNGs in `hardware-textures.css`. The intro imitates Gemini and does not use the kit, so the kit CSS ships in the editor chunk and loads during the intro's 30 s. pr-03 imports only the skin files the used parts need, against a budget of 60 KB gzip for editor CSS. If the textures break it, the build moves them into hashed PNG files.
8. **Target size.** Some kit parts draw smaller than 40 px; the devices' checkboxes are 30 px tall. Every control keeps a 40 × 40 active area by padding its hit area, and the layout spec measures it.
9. **Upkeep.** The kit is a month old with one author. Vendoring means the site owns its copy and never breaks on an upstream change.
10. **Delight effects that overlap the kit.** motion-primitives' sliding highlight can replace the kit Tabs' indicator (DL5, off by default), and Vaul can replace the kit-skinned ui-sdk `Drawer` on phones (DL3). Each is a pane toggle, so Leo keeps the kit wherever an effect clashes with it. Delight parts inside the `<Hardware>` root take the kit's colors, font and eases through its CSS variables, and Tailwind supplies only layout utilities there.

The fake Gemini UI does not use the kit, because it imitates Gemini. The outro carries the images from the Gemini look into the hardware look.

## Gemini UI: prompt-kit

Checked on 14 Dec 2026. prompt-kit (`ibelick/prompt-kit`, [prompt-kit.com](https://prompt-kit.com)) is a set of chat UI parts for AI apps, MIT, 3.2k stars, last push Sep 2026. It ships as a shadcn registry of React 19 components on shadcn/ui and Tailwind v4. Leo asked for it so the fake Gemini UI looks real. The site copies the parts it needs as source, as it does the kit, and keeps their markup, classes and proportions.

| prompt-kit part | Where | What changes |
|---|---|---|
| `PromptInput`, `PromptInputActions`, `PromptInputAction` | the composer and its action row | The textarea becomes a display element that holds the typed prompt (IN1), because nobody types into it. The shadcn `Textarea` and `Tooltip` imports are dropped. Send and "Skip intro" are native `<button>`s with Material Symbols icons. |
| `Message`, `MessageContent` | the prompt bubbles and the image replies | The Markdown renderer and the avatar are removed. A bubble holds its round's prompt as plain text, or its image. |
| `ChatContainer` | not used | It scrolls the thread with `use-stick-to-bottom`. The thread moves by transform instead (pr-13). |
| `TextShimmer`, `Loader` | not used | The shimmer animates `background-position`, a repaint per frame. The develop reveal (IN5) shows progress instead. |

- **Look.** Gemini's own surfaces in light and dark (IN13), Google Sans Flex (IN14), the rounded composer, and the disclaimer row under it, where "Skip intro" sits (IN10).
- **Tokens.** shadcn's color tokens (`background`, `foreground`, `muted`, `primary`, `input` and the rest) are CSS variables scoped to `[data-skin="gemini"]`, one set per scheme. Tailwind's `dark:` variant keys off `data-scheme`, which IN13 sets, not off the system query.
- **Styling.** Tailwind 4.3.5 through `@tailwindcss/vite`, utilities only. Preflight is left out, because it would restyle the kit and ui-sdk. `global.css` orders the cascade as ui-sdk's layer, then Tailwind's `theme` and `utilities` layers, and the kit CSS stays unlayered, so it keeps its specificity inside the editor. A reset scoped to `[data-skin="gemini"]` gives the copied parts the `box-sizing`, zero margins and `border: 0 solid` their classes expect from preflight. `cn` is `clsx` alone (0.25 KB gzip) without `tailwind-merge` (9 KB), so no part is ever given two classes for the same property.
- **Cost.** The copied parts add about 2 KB gzip of JS to the first chunk (inferred), and the intro's CSS, Tailwind included, stays under 15 KB gzip (pr-12's perf box).

## Delight libraries

Checked on 14 Dec 2026, each link read at its source. Leo asked for these effects, each behind an on and off switch in the pane, because some may clash with the kit. Every source is MIT.

| Effect | Source | What the source does | What the site does | Toggle, default |
|---|---|---|---|---|
| Phone sheet for the inspector's full lists | `emilkowalski/vaul` 1.1.2 (npm, Dec 2024; repo pushed Dec 2026, 8.9k stars), peers React 16.8 to 19 | Radix Dialog, CSS transforms, its own drag with snap points | Installed as shipped (DL3) | `delight.vaul`, on |
| Blur at the end of the inspector lists | Magic UI `progressive-blur` (24k stars) | Eight stacked `backdrop-filter` layers under masks, up to 64 px, plain CSS | Copied, the strongest layer capped at 16 px (DL4) | `delight.blur`, on |
| Typing for the prompts | Magic UI `typing-animation`, Fancy Components `typewriter` (3.4k stars) | Each sets the text to a growing slice every tick and imports Motion | Not copied. The SplitText typing (IN1) takes Magic UI's caret styles (IN3). | `delight.typing`, on |
| Glow for Send | motion-primitives `glow-effect` (7.2k stars) | A blurred gradient layer behind the child, moved by Motion: rotate, pulse, breathe, color shift or flow | Copied for its layer, rebuilt on GSAP (DL2). The kit has no glow, and Send is outside the kit. | `delight.glow`, on |
| Scramble-in for About | Fancy Components `scramble-in` | `setInterval` reveals one letter per 50 ms behind 2 scrambled letters, rewriting the text each tick | Rebuilt on GSAP over an `aria-hidden` copy (DL8) | `delight.scramble`, on |
| Sliding highlight for tabs | motion-primitives `animated-background` | A highlight that follows the active item through Motion's `layoutId` | Rebuilt on GSAP with `clip-path` (DL5) | `delight.tabHighlight`, off |
| "+" label on player hover | motion-primitives `cursor` | A custom cursor that springs after the pointer through Motion's `useSpring` | Rebuilt on GSAP `quickTo`, beside the native cursor (DL6) | `delight.plusCursor`, off |
| Morph into About | motion-primitives `morphing-dialog` and `morphing-popover` | A shared `layoutId` between trigger and panel, with its own portal, focus and Esc handling | `morphing-dialog`'s look, rebuilt with GSAP Flip over the ui-sdk `Dialog` (DL7). The popover is not used, because About holds long copy. | `delight.morph`, on |
| Progressive blur, second version | motion-primitives `progressive-blur` | The same stacked `backdrop-filter` technique as Magic UI's, as `motion.div`s | Not needed. Magic UI's copy does the same with no Motion. | none |

The defaults are on for the effects Leo asked for outright and off for the two he made conditional: the tab highlight "if spec-01 is too heavy", and the optional "+" label. Each toggle applies live, and its off state is the kit or ui-sdk behavior described elsewhere in this plan.

**Motion stays out.** Eight of the ten source parts above, Vaul aside, import `motion/react`; only scramble-in and Magic UI's blur do not, and prompt-kit's and motion-primitives' manifests list Motion 12. Motion would add 57.9 KB gzip with its `domMax` features, or 5.6 KB for springs alone, and it would put a second animation engine on elements that GSAP already moves. The site keeps one owner per element instead. Each part is copied for its markup, classes, props and timings, and its motion is rewritten on GSAP:

- **glow-effect.** The gradient layer and its static blur stay as shipped, at most 20 px. GSAP breathes the layer by opacity and scale on IN4's timing, or turns it by rotation. The color-shift and flow modes animate `background`, a repaint per frame, so they are left out.
- **animated-background.** One highlight layer spans the tab row, and GSAP tweens its `clip-path: inset()` to the active tab's box, so nothing animates layout. While it is on, it replaces the kit Tabs' own indicator.
- **cursor.** A small "+" label, `aria-hidden` with `pointer-events: none`, follows the pointer over the stage through `gsap.quickTo` on `x` and `y`, offset beside the native cursor, which stays. It shows on fine pointers only, hides while the loupe shows, and says that a click opens the loupe.
- **morphing-dialog.** The ui-sdk `Dialog` keeps the semantics: focus trap, Esc, focus return and `DialogTitle`. A plain surface layer runs the morph. GSAP Flip moves it from the About key's box to the dialog's box, then the content fades in. A close plays it back into the key, and `open` turns false when it ends (AB2).
- **scramble-in.** One GSAP tween replaces the `setInterval`: its progress sets how many letters are revealed and which run scrambled ahead of them. The real text sits underneath from the first frame at its final size, transparent, so the dialog never resizes and a screen reader reads the text whole. Only an `aria-hidden` copy on top scrambles, drawing each scrambled letter from the same script as the letter it covers, so every glyph keeps its width. The title leads, and each paragraph follows by an offset.
- **typing-animation and typewriter.** See [Typed prompt and Pretext](#typed-prompt-and-pretext).

**Vaul.** Leo asked for Vaul by name, and it is the one delight part that runs as shipped.

- On phones it replaces the ui-sdk `Drawer` that holds the full Notes or Stats list. The inline card stays in the layout (L9). "All notes" or "All stats", or a tap on the grab handle above the card, opens the sheet at its half point. A drag moves it between the half and full points, or down to close.
- It is non-modal at the half point, so the stage and the transport stay live and a tapped note scrubs in view. The backdrop fades in only at the full point.
- It loads lazily, on phones only, while `delight.vaul` is on, and costs 23.6 KB gzip with Radix Dialog. With the toggle off, the kit-skinned ui-sdk `Drawer` holds the lists. The developer mode pane stays in the ui-sdk `Drawer` either way.
- It sets `touch-action: none` on its sheet, which blocks page zoom as ZM7 needs. The lists inside it scroll with their own `pan-x pan-y`.
- It does not read `prefers-reduced-motion`, so a CSS override shortens its slide to `a11y.reducedFadeMs`. Its body styles are off (`noBodyStyles`), because the page never scrolls.

**Progressive blur.** The inspector lists, which become the analysis panel in developer mode, fade their bottom edge under the blur while more rows sit below. It is plain CSS: stacked `backdrop-filter` layers under masks, the strongest capped at 16 px, inside the 20 px rule for static blurs. Each list pads its end by the blur's height, so the last row always scrolls clear, and the blur hides once the list reaches its end. It is off under `prefers-reduced-transparency` and `prefers-contrast: more`. A backdrop blur repaints as rows scroll under it, so pr-08's perf box measures list scrolling with it on, and Leo can turn it off if it costs frames on his iPhone.

**Vendoring.** `scripts/vendor.ts` copies the parts that run without Motion, prompt-kit's and Magic UI's blur, at a pinned commit into `src/vendor/<source>/`, with that repo's licence file as GitHub's licence API reports it and a `VENDOR.md` of repo, commit and files. It reads one file per source in `scripts/vendor/`, rewrites `@/lib/utils` to `src/vendor/cn.ts`, and fails if a copied file imports `motion/react`. The GSAP rebuilds are one file per effect, each headed by its source's MIT notice and using Material Symbols in place of `lucide-react`. They sit in `src/app/delight/`, except the "+" label, which sits with the stage overlays in `src/app/stage/`. One file per source and per effect keeps parallel PRs from editing the same file. The shadcn CLI is not used, for the same reasons as the kit. Installing Vaul departs from the skills README's override 4, as [Skills for PR workers](#skills-for-pr-workers) records.

## Data shapes

Dataset fields use short entity-prefix names: `P_` place, `M_` model, `V_` view, `F_` frame, `T_` transition, `C_` clip, `N_` note, `K_` note kind, `S_` stat event, `L_` stat label, `G_` measure, `A_` audio cue. Every JSON file stays untyped until a valibot parser checks it at the fetch boundary. Code past the parser trusts the types.

Nothing assumes 3 s, 50 frames, 1080p or a portrait ratio. The frame count is `V_Rounds`, each transition carries its own `T_Ms`, each clip carries its own size and frame rate, and the stage ratio is `V_AspectW:V_AspectH`.

```ts
type Brand<T, B> = T & { readonly __brand: B }
type PlaceId = Brand<string, "PlaceId">   // "hk"
type ModelId = Brand<string, "ModelId">   // "nano-banana-pro"
type ViewKey = Brand<string, "ViewKey">   // "hk.nano-banana-pro", checked as `${PlaceId}.${ModelId}`
type Round = Brand<number, "Round">       // 1..V_Rounds
type Ms = Brand<number, "Ms">             // time on one view's timeline
type Box = { x: number; y: number; w: number; h: number }   // 0..1 of the frame, top left origin
type Area = { x: number; y: number; r: number; zoom: number }
// A loupe on a frame: centre x, y in 0..1 of the frame, radius r as a share of the frame width, zoom as a multiple.

interface Place { P_Id: PlaceId; P_Label: string; P_Order: number }
interface Model { M_Id: ModelId; M_Label: string; M_Vendor: string; M_Order: number }

interface RegistryView {   // one row per published view
	V_Key: ViewKey
	V_Label: string
	V_Mode: "image" | "video"
	V_Manifest: string       // "hk.nano-banana-pro/manifest.3fa9c1d2.json"
}
interface Registry { places: Place[]; models: Model[]; views: RegistryView[] }

interface View {
	V_Key: ViewKey
	V_Place: PlaceId
	V_Model: ModelId
	V_Label: string          // "Hong Kong · Nano Banana Pro"
	V_Mode: "image" | "video"
	V_Rounds: number         // 50 here, any count of 2 or more
	V_AspectW: number        // 56, the stage box ratio
	V_AspectH: number        // 75
}

interface Frame {          // V_Rounds rows, generated by scripts/build-derivatives.ts
	F_Round: Round
	F_Prompt: string         // text the fake composer types for this round
	F_Alt?: string           // screen-reader description; "Round 07 of 50" when absent
	F_NatW: number           // native pixels, any size within 0.5% of the view's ratio
	F_NatH: number
	F_Hash: string           // sha256 of the master
	F_Src: { thumb: string; mid: string; full: string; zoom: string }
}

interface Transition {     // V_Rounds - 1 rows in order. This is the view's timeline.
	T_From: Round            // T_To is T_From + 1, derived, never stored
	T_Ms: Ms                 // duration. Image mode: from view.json. Video mode: the clip's length.
	T_Clip?: Clip            // required when V_Mode is "video"
}

interface Clip {           // generated by scripts/encode-clips.ts
	C_W: number              // per clip; the stage fits each clip into the view's ratio
	C_H: number
	C_Fps: number            // 24 for Kling
	C_Frames: number         // 72 for a 3 s Kling clip
	C_Src: Record<string, string>   // variant keys are set by the chosen strategy
	C_Hash: string           // sha256 of the master
	C_Prompt?: string        // from kling.csv
}

type Anchor = { round: Round; pos: number }
// pos runs 0 <= pos < 1 through the transition that leaves `round`; 0 is on the frame.
// Written in JSON as "R07" or "R07+0.50". The player's timecode shows the same text.

interface NoteKind { K_Id: string; K_Label: string; K_Color: string }
interface Note {
	N_Id: string             // "n001"
	N_At: Anchor             // stamped from the playhead, written "R07" or "R07+0.50"
	N_Kind: string           // a K_Id
	N_Body: string
	N_Area?: Area            // the loupe a viewer sees when they tap the note
}

interface StatLabel {
	L_Id: string             // "neon-sign"
	L_Name: string           // "Neon 招牌"
	L_Kind: "count" | "tag"  // count: one of Leo's labels; tag: a detector class
	L_Src: "hand" | "yolo26" // who produced its events
	L_Color: string          // its bar, line and box color
}
interface StatEvent {      // one row per occurrence on a frame
	S_Label: string          // an L_Id
	S_At: Anchor             // on a frame, so pos must be 0: "R07"
	S_Box?: Box              // where it is, when known
	S_Conf?: number          // detector confidence 0..1, absent for hand counts
}

interface Measure {        // one value per frame, from analysis/measure.py or by hand
	G_Id: string             // "noise"
	G_Name: string           // "Noise"
	G_Method: string         // "wavelet noise sigma of luma at 896 × 1200"
	G_Src: "script" | "hand"
	G_Color: string
	G_Values: number[]       // V_Rounds values, index = round - 1
}

interface AudioCue {       // ambient audio, one per frame in this build
	A_Id: string             // "a07"
	A_Src: string            // "hk.nano-banana-pro/audio/07.<hash8>.m4a"
	A_From: Anchor           // "R07"
	A_To?: Anchor            // absent: plays to the end
	A_Gain: number           // 0..1
	A_Loop?: { start: number; end: number }   // seconds into the decoded buffer
	A_OnScrub: "mute" | "follow" | "duck"
}

interface ViewManifest {   // public/media/<ViewKey>/manifest.<hash>.json
	view: View
	frames: Frame[]
	transitions: Transition[]
	noteKinds: NoteKind[]
	notes: Note[]
	statLabels: StatLabel[]
	stats: StatEvent[]       // hand counts and detector tags together
	measures: Measure[]
	audio: AudioCue[]        // empty until Leo's loops land; the synthesized stand-in needs none
}
```

Parse-time checks: `frames` has `V_Rounds` rows and `transitions` has `V_Rounds - 1`, both in order. Every frame matches the view's ratio within 0.5%. In video mode every transition has a clip, and `T_Ms` equals `C_Frames / C_Fps × 1000` within one clip frame. Every anchor names an existing round, and every stat anchor sits on a frame. Every `Box` lies inside 0..1, every `Area` has `0 < r <= 0.5` and `1 <= zoom <= loupe.zoomMax`, every `S_Conf` lies in 0..1, every measure has exactly `V_Rounds` finite values, and every `S_Label`, `N_Kind` and cue anchor resolves.

**Anchors survive re-timing.** Notes, stats and audio cues point at a round plus a position through the transition after it, never at milliseconds. `buildTimeline(transitions)` resolves anchors to `Ms` at load. If a clip is regenerated at 5 s instead of 3 s, every note still lands on the same picture. The timeline's x axis uses the same frame units (`round - 1 + pos`), so a long transition does not widen its slot on screen.

**Boxes and areas are in frame units.** A `Box` or an `Area` is a share of the frame, never of the stage or the screen, so it survives every tier, every layout, the touch zoom, and frames 01 to 12 being 896 wide while 13 to 50 are 1792 wide.

**Audio seam.** The engine emits transport events through `player.onTransport(fn)`: `{ type: "play" | "pause" | "seek" | "scrub-start" | "scrub-end" | "rate" | "ended", at: Ms, anchor: Anchor, rate: number }`. The audio module in `src/audio/` subscribes, schedules `AudioCue`s from their anchors, and applies `A_OnScrub` while the user scrubs. The device probe and the tests read the same stream.

**Files.** `content/registry.json` lists places and models. Each view lives in `content/<ViewKey>/` with `view.json` (mode, ratio, default transition length), `frames.json` (prompts, alt text), `notes.json`, `stats.json` (Leo's label list and hand counts), `tags.json` (detector labels and events, written by `analysis/yolo/`), `measures.json` (written by `analysis/measure.py`, plus any hand measure) and, once Leo's loops land, `audio.json` (written by `scripts/encode-audio.ts`). The build merges them into the manifest. It writes `public/media/registry.json`, served `no-cache`, and hashed manifests next to the media. `?v=<ViewKey>` selects a view, and the default is the first production view. Test views such as `test.synthetic` go into the registry only on dev, CI and preview builds. A new city or model is a new `content/<ViewKey>/` folder and a rebuild, and the six buttons render from the registry.

**Placeholder content.** Notes run on placeholders until Leo writes his. `content/hk.nano-banana-pro/notes.json` holds 10 placeholder notes at `R01`, `R06`, up to `R46`, using two kinds from his brief, `shown` and `absent`. Every body starts with "Placeholder". The notes at `R11` and `R36` carry an `N_Area`. `stats.json` holds the label list as data. Its seed is Leo's four labels, `neon-sign` (Neon 招牌), `chinese-chars` (Chinese characters), `delivery-worker` (Food delivery worker) and `lion-dance` (舞獅 Lion dance), with fixture events marked as fixtures until vision-draft lands. Leo adds labels in developer mode ([Developer mode](#developer-mode)). The noise measure in `measures.json` and the YOLO26 catalogue in `tags.json` sit beside the list, not in it.

Pure functions in `src/model/`, written test first:

- `buildTimeline(transitions)` returns `{ starts: Ms[]; total: Ms }`. `msOf(tl, anchor)` and `anchorAt(tl, t)` convert between the two forms.
- `prevFrame(tl, t)`, `nextFrame(tl, t)` and `nearestFrame(tl, t)`, with a 1-video-frame tolerance at boundaries. A tie at the midpoint goes forward.
- `formatAnchor`, `parseAnchor`, `formatTime` (`m:ss.s`), and `timecode(tl, t)`, which reads "R07 · 0:18.0" on a frame and "R07+0.50 · 0:19.5" between frames. `frameNumber(tl, t)` gives the LCD's two digits, the round under the playhead.
- `scrubDuration(cfg, fromRound, toRound)`: base plus a per-frame cost, capped. The values come from the settings registry.
- `tally(stats, round)`: per label, the count on that frame and the running total over rounds 1 to `round`. Counts change when the playhead reaches a frame.
- `seriesOf(stats, labelId)`: the per-frame count for one label, `V_Rounds` values, for line charts and peaks.
- `boxesAt(stats, labelId, round)`: the boxes for one label on one frame.
- `activeNote(notes, tl, t)`: the latest note at or before `t`.
- `axisOf(anchor)` and `anchorOfAxis(x)` for the timeline's frame-unit x axis.
- `frameToStage(point, frameRect, view)` and `stageToFrame(point, frameRect, view)`: the one mapping every overlay, loupe and zoom uses between frame units and stage pixels.

State machines, each a pure reducer that takes its config from the settings registry and a fake clock in tests:

```ts
type PlayerState =
	| { tag: "loading" }
	| { tag: "paused"; at: Ms }
	| { tag: "playing"; from: Ms; startedAt: number }
	| { tag: "scrubbing"; at: Ms; via: "drag" | "wheel" | "reel"; resume: boolean }   // the playhead follows the input
	| { tag: "settling"; from: Ms; to: Ms; startedAt: number; durationMs: number; resume: boolean }
	| { tag: "shuttling"; at: Ms; dir: 1 | -1; rate: number; resume: boolean }
	| { tag: "ended" }

type Skim =               // fine pointers only; never changes PlayerState
	| { tag: "off" }
	| { tag: "on"; at: Ms }
	| { tag: "leaving"; from: Ms; startedAt: number }   // crossfading back to the playhead

type OutroVariant = "stack-grid" | "magnify-trail" | "spiral" | "depth" | "contact-sheet" | "mahjong" | "crt-off"

type Phase =
	| { tag: "intro"; round: Round; step: "typing" | "ready" | "sending" | "developing"; auto: boolean }
	| { tag: "outro"; variant: OutroVariant; step: "running" | "awaiting-tap" }
	| { tag: "editor"; panel: "notes" | "stats"; aboutOpen: boolean; playedThrough: boolean }

type HoldGesture =        // turns key and pointer presses on previous and next into STEP or SHUTTLE
	| { tag: "idle" }
	| { tag: "pressed"; dir: 1 | -1; since: number; via: "key" | "pointer" }   // a shuttle after hold.ms
	| { tag: "shuttling"; dir: 1 | -1; via: "key" | "pointer" }

type Loupe =              // the one loupe, driven by the user on desktops or by a note anywhere
	| { tag: "hidden" }
	| { tag: "shown"; area: Area; exp: number; by: "user" | { note: string }; dragging: boolean }

type Inspect =            // at most one inspection overlay on the stage
	| { tag: "none" }
	| { tag: "note"; id: string }       // its area shows through the loupe
	| { tag: "stat"; label: string }    // its boxes draw on the frame at the playhead

type View2D = { scale: number; x: number; y: number }   // touch zoom: 1 is fit; x, y pan in frame units
```

A tap on a frame is a `settling` run from the playhead to that frame over `scrubDuration`. That is the fast scrub. A drag, wheel or reel flick is `scrubbing`, and when the input stops it becomes a short `settling` to `nearestFrame`. `resume` records whether playback was running, so playback continues from the new frame. `playedThrough` flips on the first entry into `ended` and is the hook for the six buttons. `SKIP` moves any `intro` or `outro` phase straight to `editor`, paused at 0, and is ignored after that. The stage shows `Skim.at` while a skim is on and the playhead otherwise.

`Inspect` clears on play, on a tap on another note or stat, and on Esc. A note inspection also clears when the playhead leaves the note's anchor. When a note inspection clears, the loupe returns to what the user had before it: hidden, or shown where they left it.

## Settings registry and Tweakpane

Leo asked to see every layout, interaction and motion decision and to tune it himself. One registry is the single source for those values. The pane, the CSS, the reducers, the stage, the audio module and the tests all read it.

```ts
// src/settings/registry.ts
type Spec =
	| { kind: "number"; min: number; max: number; step: number; unit?: "ms" | "px" | "%" | "x" | "fps" | "dB" | "°" }
	| { kind: "boolean" }
	| { kind: "option"; options: readonly string[] }
	| { kind: "color" }
	| { kind: "ease" }        // cubic-bezier, edited with @tweakpane/plugin-essentials
	| { kind: "readonly" }    // shown, not edited, for values another tool owns

export const registry = defineRegistry({
	"scrub.tapMaxMs": { group: "Timeline and scrub", decision: "TL7", label: "Fast scrub cap", kind: "number", min: 200, max: 2000, step: 10, unit: "ms" },
	// one entry per tunable row of the decision register below
})
export type SettingKey = keyof typeof registry
export type Settings = { [K in SettingKey]: ValueOf<(typeof registry)[K]> }
```

- **Defaults.** `src/settings/defaults.json` holds `{ "schema": 1, "values": { ... } }`. A unit test fails if any registry key lacks a default, any default sits outside its range, or the file holds a key the registry does not know.
- **Runtime.** A small store (`useSyncExternalStore`) holds the live values. Layout and look values are also written as CSS variables on `:root`, and the kit's key color goes to the `<Hardware>` root. CSS cannot read a variable inside a media or container query, so a `ResizeObserver` on the app root computes the layout class from the registry's breakpoints and sets `data-layout="phone" | "tablet" | "desktop" | "short"`, and the CSS keys off that attribute. The engine and the reducers receive their values as a plain config object, so they stay pure.
- **The pane.** Tweakpane 4.0.5 with `@tweakpane/plugin-essentials`, about 63 KB gzip, loads lazily the first time developer mode opens. One folder per group, in the order of the decision register, each folder collapsed until opened. Each binding's label carries its decision id, such as "TL7 Fast scrub cap". On tablets and desktops the pane sits in a collapsible side panel. On phones it sits in a ui-sdk `Drawer`, because a floating panel would cover the editor. Tweakpane handles touch input. Changes apply live.
- **Saved values.** Live values persist in `localStorage` and apply on load only when the URL carries `?devmode=true`. A visit without the flag always runs on the committed defaults.
- **Save as defaults.** Under `pnpm dev`, a "Save as defaults" button posts the values to the dev-server endpoint described under [Developer mode](#developer-mode), which validates them and rewrites `src/settings/defaults.json`. Leo commits the change.
- **Export.** "Copy" puts the file on the clipboard, which works best on the iPhone, and "Download" saves `hk-maxxing-settings-<date>.json`. The file is `{ "schema": 1, "exportedAt": "...", "values": { all values }, "changed": [keys that differ from defaults] }`.
- **Import.** "Import" takes a pasted or chosen file. `parseSettingsFile` rejects an unknown key, a wrong type, a value out of range, or a schema mismatch, and lists every error in the pane. A partial file is allowed, and missing keys keep their current value. "Reset" returns to the committed defaults.
- **New defaults from a file.** `pnpm settings:import <file>` validates the file the same way, rewrites `defaults.json`, and prints each changed decision as id, label, old value and new value. The dev-server save prints the same list. That output goes into the PR body.
- **Theatre.** The intro speed ramp is a keyframed curve that Leo shapes in Theatre's studio under `pnpm dev`. The registry lists it as a `readonly` entry (`intro.ramp`) pointing at `src/motion/theatre-state.json`, and the pane shows its per-phase intervals without editing them. Tweakpane owns scalars and Theatre owns curves.
- **Replays.** The Intro folder has "Replay intro", and the Outro folder has "Replay outro", which reruns the chosen variant from round 50.
- **Determinism in tests.** Tests run on the committed defaults, because a fresh Playwright context has no `?devmode=true` and no `localStorage`. A spec that needs other values uses the `settings()` fixture, which writes them to `localStorage` before load and opens the page with `?devmode=true`. Specs compute expected timings from the registry, never from hard-coded numbers, so retuning a value cannot break a test that still describes correct behavior. Motion specs drive time with Playwright's `page.clock`. Typing jitter and every seeded layout (the stack grid's scatter, the mahjong shuffle) use seeded random generators.

## Developer mode

Leo's rule: the developer mode key is visible only with `?devmode=true` in the URL, and it comes out before the public launch. Developer mode is the only way into the pane, Stats.js and the analysis panel.

- **The flag.** `?devmode=true` shows the developer mode key, a kit `Toggle` with the Material `code` icon. It sits at the right end of the transport on tablets and desktops, and in the top bar beside About on phones and in the short layout's transport row. Without the flag there is no key, the dev chunk is never requested, and `localStorage` settings are ignored. The flag only shows the key; developer mode itself is off until the key is pressed. Its on or off state persists in `localStorage` under the flag.
- **Stats.js.** `stats.js` 0.17.0 (mrdoob, MIT, 1.3 KB gzip) in the top-left corner of the viewport. Its own panels show FPS, frame time in ms, and heap MB where the browser reports it (Chromium only). Two custom `Stats.Panel`s add DEC, the engine's decoded megabytes, and DROP, frames the engine missed. A click cycles the panels, as in Stats.js.
- **Tweakpane.** The pane from [Settings registry and Tweakpane](#settings-registry-and-tweakpane), collapsible at the side on tablets and desktops and in a drawer on phones.
- **Entrance.** Pressing the key brings the three in as one entrance. The pane's column leads with `--ease-settle`, the editable Notes tab follows by its offset, and Stats.js appears with no motion. Pressing it again during the entrance reverses from where it is.
- **Analysis panel, desktop only.** On the desktop layout with a fine pointer, developer mode makes the Notes tab editable. Tablets and phones in developer mode get Stats.js and the pane, and their notes stay read-only.
  - **Stamp.** "New note" (`add_comment`, or N) pauses playback if it is running and stamps `N_At` with the anchor under the playhead, "R07" on a frame or "R07+0.50" between frames, as frame.io stamps a comment with the current time. An inline editor opens with the kind (a select of note kinds, with "New kind" adding one with a color), the body, and the stamped timecode with "Set to playhead" to restamp it. Cmd+Enter saves and Esc cancels.
  - **Area.** "Mark area" (`filter_center_focus`) arms the stage. The next click places the loupe there. Leo drags it into place, with text selection off and the rest of the app `inert` as in any loupe drag (LP13), and sets its size and zoom with the loupe's own keys and wheel ([Loupe](#loupe-desktop)). "Done" saves `N_Area` in frame units, and "Clear area" removes it.
  - **Edit.** Each note row in the panel has `edit` and `delete`. The list stays sorted by anchor.
  - **Labels.** The Stats tab becomes editable too. "New label" adds a count label with a name and a color, and each label row has `edit` and `delete`. A new label starts with no events until vision-draft counts it and Leo corrects the counts. Deleting a label that has events asks for confirmation in the panel.
- **Where notes go.**
  - Under `pnpm dev`, each save posts the notes to a dev-server endpoint, which validates them with the notes parser and rewrites `content/<ViewKey>/notes.json`. The status line reads "Saved to content/hk.nano-banana-pro/notes.json". Leo commits the file and opens a PR.
  - On a preview, a Pages build cannot write the repo. Each save keeps a draft in `localStorage`, keyed by the view and by the hash of the committed notes file, and the status line reads "Draft in this browser. Export to keep it." "Copy" and "Download" export the notes file, and `pnpm notes:import <file>` validates it, rewrites `content/<ViewKey>/notes.json` sorted by anchor, and prints the added, changed and removed note ids for the PR body. When the committed file changes under a draft, the panel shows both counts and offers to keep the draft or discard it.
  - The endpoint is a Vite plugin, `vite-plugins/dev-write.ts`, with `apply: "serve"`, so it exists only under `pnpm dev` and never in a build. It accepts only the notes file, the label list in `stats.json` and the settings defaults, only for paths it computes itself, and only after the parser passes. On previews the label list travels in the same draft and export as the notes, and `pnpm notes:import` lands both. The same endpoint serves "Save as defaults".
- **What viewers see.** A tap on a note fast-scrubs to `N_At`. If the note has an area, the loupe scales in on that area at its recorded size and zoom once the scrub lands, on every device. It goes away when playback resumes, when another note is tapped, when the playhead leaves the note's anchor, or on Esc. On phones and tablets the note's loupe does not drag, and a pinch dismisses it.
- **Launch prep.** pr-22 compiles developer mode out of the production build before the public launch. Production builds are the builds of the Pages production branch, `production`, which leo-pages-connect sets. In them the flag does nothing, and neither the key nor the Stats.js, Tweakpane, analysis panel or dev-write code is in the bundle. Previews and `pnpm dev` keep `?devmode=true`, so later work can still tune and annotate.

## Decision register

Every decision the build makes about layout, interaction, motion, look and audio, grouped as the pane groups them. "Fixed" rows are structure or Leo's own spec, and the pane does not show them. Every other row is a pane binding. pr-01 registers every row with its default, so later PRs never edit the registry or `defaults.json` side by side. Each later PR wires the rows it implements, shows them in the pane, and lists them in its body.

### Layout (L)

| Id | Decision | Default | Setting |
|---|---|---|---|
| L1 | Layout class by app size: phone when narrower than the breakpoint, short when lower than the height breakpoint, otherwise tablet or desktop | 600 px, 500 px | `layout.phoneMaxW`, `layout.shortMaxH` |
| L2 | Phone, top to bottom: top bar, stage, transport row, timeline, inspector content, inspector tabs. This is iMovie on iPhone, with the viewer above the timeline and the inspector at the bottom. | fixed | |
| L3 | Phone stage height cap, as a share of the app height, bezel included | 44% | `layout.phone.stageMaxH` |
| L4 | Tablet and desktop: stage and inspector side by side, transport under the stage, timeline across the full width at the bottom | fixed | |
| L5 | Inspector width on tablet and desktop | clamp(280 px, 30vw, 420 px) | `layout.panel.minW`, `layout.panel.vw`, `layout.panel.maxW` |
| L6 | Short layout for phones in landscape: the tablet grid with no top bar. About and the developer mode key move to the end of the transport row. | fixed | |
| L7 | Bar heights | top bar 44 px on phones and 48 px wider; transport 52 px on phones and 60 px wider | `layout.topBarH.phone`, `layout.topBarH.wide`, `layout.transportH.phone`, `layout.transportH.wide` |
| L8 | The page never scrolls. Only the inspector lists, the drawer or the Vaul sheet, the pane and About scroll inside themselves. | fixed | |
| L9 | On phones the inspector shows the item at the playhead inline, and a sheet holds the full list: Vaul's with DL3 on, the ui-sdk `Drawer` with it off | fixed | |

### Look (LK)

| Id | Decision | Default | Setting |
|---|---|---|---|
| LK1 | The editor wears the spec-01 hardware skin: light molded panels, the stage in a black display bezel, LCDs for readouts. The intro keeps Gemini's look, built from prompt-kit parts. | fixed, Leo's spec | |
| LK2 | Kit key color, OKLCH | the kit's default, l 0.24, c 0, h 0 | `look.keyL`, `look.keyC`, `look.keyH` |
| LK3 | Playhead white, skimmer red, as in Final Cut | `#ffffff`, `#ff453a` | `look.playhead`, `look.skimmer` |
| LK4 | Icons: Material Symbols Outlined, weight 300, optical size 24, fill 0, grade 0, drawn at 24 px, inside kit parts too | fixed, Leo's spec | |
| LK5 | Minimum active area for every control, never below Leo's 40 | 40 × 40 px | `look.minTarget` (min 40) |
| LK6 | Type: a self-hosted IBM Plex Mono subset, preloaded, with the system CJK font for Chinese labels | fixed | |
| LK7 | Kit haptics on iOS presses | on | `look.haptics` |
| LK8 | Kit motion: `--ease-detent` for anything that snaps, `--ease-settle` for screens and pop-ups, no overshoot except the loupe and the delight effects Leo turns on (DL5, DL7) | fixed | |
| LK9 | Browser chrome follows the phase. The intro uses IN13's scheme, by default the visitor's system scheme as Gemini does, with `color-scheme` to match and Gemini's surface color as `theme-color`. The editor sets `color-scheme: light` and the kit's panel color. The body background switches with them, because Safari 26 and later tint the toolbars from the page's own background (inferred). | fixed | |
| LK10 | Tap feedback comes from the kit's pressed states, haptics and sounds, so controls set `-webkit-tap-highlight-color: transparent`. The root sets `-webkit-text-size-adjust: 100%`, so iOS never inflates text on rotation. | fixed | |
| LK11 | Every number that changes in place uses `font-variant-numeric: tabular-nums`: the LCD frame counter, the timecode, stats counts and totals, note timestamps, the loupe's zoom readout and the dev panels. IBM Plex Mono is already monospaced, so this holds the width where a readout falls back to a system font. | fixed | |

### Timeline and scrub (TL)

| Id | Decision | Default | Setting |
|---|---|---|---|
| TL1 | Filmstrip mode follows the primary pointer: a fine pointer gets the strip, a coarse pointer gets the reel. Phones always get the reel. | auto | `timeline.mode` (auto, strip, reel) |
| TL2 | The x axis counts frames, so every transition gets the same width whatever its duration | fixed | |
| TL3 | Strip: all frames fit the width, and the playhead moves along it | 72 px tall | `strip.h` |
| TL4 | Reel: large tiles pan under a fixed playhead at the center | 72 px tall on phones, 104 px on tablets, 56 px in the short layout | `reel.tileH.phone`, `reel.tileH.tablet`, `reel.tileH.short` |
| TL5 | The reel snaps to a frame on release, using CSS scroll snap, switched on only while the user owns the scroll | on | `reel.snap` |
| TL6 | When a drag ends or the scroll goes idle, the playhead settles on the nearest frame | settle 150 ms, idle 120 ms | `scrub.settleMs`, `scrub.idleMs` |
| TL7 | Fast scrub duration: a base plus a cost per frame crossed, capped, with an ease | 200 ms + 10 ms per frame, cap 700 ms, `cubic-bezier(0.45, 0, 0.55, 1)` | `scrub.tapBaseMs`, `scrub.tapPerFrameMs`, `scrub.tapMaxMs`, `scrub.tapEase` |
| TL8 | Wheel and trackpad scale on the strip | 50 px of wheel per frame | `scrub.wheelPxPerFrame` |
| TL9 | After a scrub, playback resumes if it was running | on | `scrub.resume` |
| TL10 | Hover skim on fine pointers: the stage shows the frame under the pointer, and the playhead stays put | on | `skim.enabled` |
| TL11 | Skim entry cuts straight to the pointer position | 0 ms | `skim.enterMs` |
| TL12 | When the pointer leaves, the stage crossfades back to the playhead | fade over 120 ms | `skim.leave` (fade, scrub, cut), `skim.leaveMs` |
| TL13 | A click while skimming sets the playhead at the skim position and settles on the nearest frame. Space while skimming plays from the skimmer, as in iMovie and Final Cut. | fixed | |
| TL14 | Skimming during playback shows the skim frame while playback continues underneath | preview | `skim.whilePlaying` (preview, off) |
| TL15 | Thumbs stand in while the scrub moves faster than decoding can follow | above 12 frames per second | `scrub.thumbAboveFps` |
| TL16 | Pinch zooms only the media on the stage (ZM1). The timeline, like every other UI region, cannot be zoomed, and the reel has no edge-hold jumps. 50 frames read well at one scale. | fixed, Leo's spec | |
| TL17 | Timeline kind: the filmstrip, or the kit's page wheel in its place. Leo picks one. | filmstrip | `timeline.kind` (filmstrip, pagewheel) |
| TL18 | Page wheel keys: hold to keep paging, as the kit does. The delay is TR2's `hold.ms`, so a hold on the wheel and on the transport start alike. | `hold.ms`, then one page every 80 ms | `pagewheel.repeatMs` |

### Transport (TR)

| Id | Decision | Default | Setting |
|---|---|---|---|
| TR1 | The transport row: the LCD and the mini bar graph at the left, previous, play and next as one key group in the center, then mute, the loupe key (fine pointer only) and the developer mode key (with the flag) at the right | fixed | |
| TR2 | Hold time before a press becomes a shuttle. Leo asked for a long hold, so it matches iOS's long press. | 500 ms | `hold.ms` |
| TR3 | Shuttle rate ramp | 2× to 8× over 1500 ms | `shuttle.minRate`, `shuttle.maxRate`, `shuttle.rampMs` |
| TR4 | Releasing a shuttle lands on the next frame in the direction of travel | next | `shuttle.release` (next, nearest) |
| TR5 | Timecode reads "R07 · 0:18.0" on a frame and "R07+0.50 · 0:19.5" between frames. Notes use the same anchor text. | fixed | |
| TR6 | Playback stops on the last frame. Play from the end restarts at frame 1. | no loop | `play.loop` |
| TR7 | The LCD's digits show the round under the playhead, "05", with an unlit "88" behind them, and three digits when a view has more than 99 rounds | fixed, Leo's spec | |
| TR8 | On phones the LCD shows the digits and `m:ss.s`. Tablets and desktops show the digits and the full TR5 timecode. | fixed | |

### Media (MD)

| Id | Decision | Default | Setting |
|---|---|---|---|
| MD1 | The view's manifest sets the media mode | data | |
| MD2 | Image-mode transition style | push: a crossfade with a 3% scale push | `image.style` (crossfade, push, displace), `image.pushScale`, `image.displaceAmt` |
| MD3 | Image-mode easing across a transition | `cubic-bezier(0.42, 0, 0.58, 1)` | `image.ease` |
| MD4 | Video seams: a hard cut when the boundary scores at or above the SSIM threshold, otherwise a short crossfade | 0.92, 80 ms | `seam.cutSsim`, `seam.fadeMs` |
| MD5 | Decode window: ±1 frame plus the last 2 tapped on phones and tablets, ±3 plus the last 4 on desktops | as stated | `decode.radius.touch`, `decode.radius.desktop`, `decode.recent.touch`, `decode.recent.desktop` |
| MD6 | Stage tier: `mid` when the stage is 1008 device px wide or less, otherwise `full` | fixed | |
| MD7 | Video strategy, chosen by pr-07's bakeoff | fixed by evidence | |
| MD8 | The `zoom` tier loads for the frame under the loupe or the touch zoom once the magnified view needs more pixels than the stage tier holds. One zoom frame stays decoded on phones and tablets, two on desktops. | fixed | |

### Loupe, desktop (LP)

| Id | Decision | Default | Setting |
|---|---|---|---|
| LP1 | Fine pointers only. The loupe key (`zoom_in`) in the transport shows and hides it. A click on the image shows it at that spot, or moves it there when it already shows. | fixed, Leo's spec | |
| LP2 | It scales in from nothing with a slight overshoot and scales out without one | in 320 ms with `back.out(1.4)`, out 160 ms | `loupe.inMs`, `loupe.overshoot`, `loupe.outMs` |
| LP3 | Radius, as a share of the frame width | 0.16 | `loupe.radius` (0.06 to 0.4) |
| LP4 | Zoom | 2.5×, at most 8× | `loupe.zoom`, `loupe.zoomMax` |
| LP5 | Glass distortion, magnify-3d's exponent, where higher is flatter | 35 | `loupe.exp` (1 to 100) |
| LP6 | Minimal skeuomorphism after Preview and Aperture: a thin metal rim, a faint glass highlight, a soft drop shadow, and the zoom printed small on the rim | rim 5 px, shadow 0.35, highlight 0.2, readout on | `loupe.rimPx`, `loupe.rimColor`, `loupe.shadow`, `loupe.highlight`, `loupe.readout` |
| LP7 | A drag relocates it. It never follows the cursor and its centre stays on the image. | fixed, Leo's spec | |
| LP8 | It magnifies the `zoom` tier on a settled frame and whatever the stage draws while the playhead moves | fixed | |
| LP9 | Keys and wheel, after magnify-3d: L shows the loupe and moves focus to it, or hides it when it shows. While it has focus, the arrows move it, + and - zoom, [ and ] resize, and Esc hides it and returns focus to the loupe key. Over the loupe the wheel zooms, Shift+wheel resizes, and Option+wheel changes the distortion. | fixed | |
| LP12 | Keyboard move step, as a share of the frame width | 1%, 10% with Shift | `loupe.keyStep`, `loupe.keyStepShift` |
| LP13 | While the loupe is dragged, the document turns off text selection and everything outside the stage is `inert` until release | fixed | |
| LP10 | Crosshair at the centre | off | `loupe.crosshair` |
| LP11 | The user's loupe stays up through play, scrub, step and skim, magnifying what the stage shows | on | `loupe.persist` |

### Zoom on phones and tablets (ZM)

| Id | Decision | Default | Setting |
|---|---|---|---|
| ZM1 | Coarse pointers only. A pinch zooms and pans the media inside the stage. Nothing else zooms, and there are no zoom controls. | fixed, Leo's spec | |
| ZM2 | Maximum zoom over fit | 4× | `zoom.max` (2 to 8) |
| ZM3 | Double tap: at fit, zoom to a fixed level centred on the tap; when zoomed, return to fit. Photos does the same. | 2.5×, 260 ms, `--ease-settle` | `zoom.doubleTap`, `zoom.animMs`, `zoom.ease` |
| ZM4 | Past either zoom limit or a pan edge, the media gives on Apple's rubber-band curve, offset = (1 - 1 / (x × c / d + 1)) × d, and springs back on release | c 0.55 | `zoom.rubber` |
| ZM9 | A pan released with speed coasts and slows on Apple's deceleration, seeded with the finger's velocity, then rubber-bands at an edge | rate 0.998 per ms | `zoom.decel` |
| ZM5 | Zoom and pan persist through play, step and scrub. A double tap returns to fit. | fixed | |
| ZM6 | One finger pans only while zoomed. At fit, a one-finger drag on the stage does nothing. | fixed | |
| ZM7 | The UI cannot be zoomed. `touch-action: none` on the stage, `touch-action: pan-x pan-y` on every UI region, and `pan-x` on the reel. Vaul's sheet sets `none`, which blocks page zoom too. The viewport meta never carries `user-scalable` or `maximum-scale`. | fixed, Leo's spec | |
| ZM8 | Double tap timing and slop | 300 ms, 24 px | `zoom.doubleTapMs`, `zoom.doubleTapSlopPx` |

### Hover cue (HV)

| Id | Decision | Default | Setting |
|---|---|---|---|
| HV1 | Fine pointers only. While the pointer is over the stage, playing or paused, the image breaks into pixel blocks under it that drift with its motion and settle back, with a slight RGB split, after atelier-ui's Pixel Media. Off while the loupe shows and under reduced motion. | fixed, Leo's spec | |
| HV2 | On or off | on | `hover.enabled` |
| HV3 | Blocks per axis, push radius in blocks, strength, RGB split and trail persistence, set subtler than Pixel Media's 22, 4, 1.65, 0.25 and 0.93 | 22, 4, 0.6, 0.12, 0.93 | `hover.grid`, `hover.radius`, `hover.strength`, `hover.aberration`, `hover.trail` |

### Intro (IN)

| Id | Decision | Default | Setting |
|---|---|---|---|
| IN1 | Prompts type out with GSAP SplitText, while DL1 is on. The full text sits in the composer from the start, and characters turn visible one by one. | fixed | |
| IN2 | Typing rhythm | 28 characters per second, jitter 0.35, 180 ms extra after punctuation, seed 7 | `intro.typeCps`, `intro.typeJitter`, `intro.typePunctMs`, `intro.typeSeed` |
| IN3 | Caret style and blink period, with the styles of Magic UI's typing animation | line, 530 ms | `intro.caretStyle` (line, block, underscore), `intro.caretMs` |
| IN4 | Send breathing: a static glow layer behind Send breathes by opacity and scale, DL2's gradient while it is on and a single-color ring while it is off. Its blur and shadow never animate. | 2400 ms per breath, glow 0.8 | `intro.breathMs`, `intro.glowMax` |
| IN5 | Develop reveal: the `thumb` tier upscaled to the bubble under a static blur, and the sharp `mid` image uncovered top to bottom by a soft-edged band that moves by transform. The blur never animates. | 1400 ms, 6 px blur (at most 20) | `intro.revealMs`, `intro.revealBlurPx` |
| IN6 | Auto rounds start after two manual sends | fixed, Leo's brief | |
| IN7 | Auto rounds type their prompt at twice the speed up to this round, after which the prompt appears whole | round 6 | `intro.autoTypeUntil` |
| IN8 | The auto speed ramp lives in Theatre.js | Theatre | `intro.ramp` (read-only) |
| IN9 | The intro plays on every visit | on | `intro.everyVisit` |
| IN10 | A subtle "Skip intro" text button sits at the bottom right from first paint until the editor takes input, through the manual rounds, the auto rounds and the outro (WCAG 2.2.2). It shares the row under the composer where Gemini prints its disclaimer, clear of Send, on every layout. Subtle means small, unfilled and quiet in tone, never below 4.5:1 text contrast, with a 40 × 40 px active area. It and Esc stop the intro and crossfade to the editor on frame 01, as the reduced-motion outro does. Loading continues in the background, and thumbs stand in until the stage tier arrives. | fixed, Leo's spec | |
| IN11 | Flash ceiling (WCAG 2.3.1): no more than 3 flashes, general or red, in any one second, in any area larger than a quarter of a 10° field, which WCAG puts at 341 × 256 px for a 1024 × 768 screen. `scripts/flash-check.ts` measures the intro and every outro variant ([Flash check](#flash-check)). | fixed | |
| IN12 | Floor on the auto interval. WCAG counts a flash as a pair of opposite changes, so one image change per 200 ms makes at most 2.5 flashes per second whatever the images hold. The stutter of rounds 41 to 47 only lengthens gaps. | 200 ms (min 167) | `intro.minIntervalMs` |
| IN13 | Color scheme of the Gemini intro | system | `intro.scheme` (system, light, dark) |
| IN14 | The intro sets Gemini's type in Google Sans Flex (OFL-1.1), the 50 KB Latin woff2 for weights 400 to 500, self-hosted and preloaded with `font-display: optional`, so a late font never reflows the composer. Chinese falls back to the system CJK font. | fixed | |

### Outro (OT)

| Id | Decision | Default | Setting |
|---|---|---|---|
| OT1 | Seven outro variants. Leo picks one in the pane, and "Replay outro" reruns it. | `stack-grid` until Leo picks | `outro.variant` |
| OT2 | Every variant runs in one full-screen three.js layer of 50 textured planes and ends with each plane exactly over its timeline tile and frame 01 over the stage. The layer then hands over to the DOM in one frame and is disposed. | fixed | |
| OT3 | With the page-wheel timeline, every variant ends with the images stacking behind frame 01 on the stage | fixed | |
| OT4 | Pace multiplier over the chosen variant | 1.0 | `outro.pace` (0.5 to 2) |
| OT5 | The stack-grid cluster waits for a tap and breathes like Send, as Leo described | fixed, Leo's spec | |
| OT6 | Each variant's own parameters, listed under [Outro variants](#outro-variants) | per variant | `outro.<variant>.*` |
| OT7 | No uniform stagger. Wherever a variant staggers, frame 01 leads, its neighbours follow as support, and the rest trail on an eased spread outward from frame 01, through GSAP's `stagger: { amount, from: 0, ease }`. Variants that move as one body (the trail, the spiral) carry their images instead of staggering them. | per variant | `outro.<variant>.spread`, `outro.<variant>.spreadEase` |

### Inspector (PN)

| Id | Decision | Default | Setting |
|---|---|---|---|
| PN1 | Notes and Stats as kit `Tabs`. On phones the tabs sit at the bottom within thumb reach, like iMovie's inspector bar. On wider layouts they head the panel. | fixed | |
| PN2 | The active note follows playback, and the list scrolls to keep it in view | on | `panel.follow` |
| PN3 | Tapping a note fast-scrubs to its anchor, with the TL7 timing | fixed | |
| PN4 | A note with an area opens the loupe on it once the scrub lands, on every device, and clears per the `Inspect` rules | fixed, Leo's spec | |
| PN5 | A note row shows its timecode, a color chip with the kind in text, the first line of the body, and `filter_center_focus` when it has an area | fixed | |

### Stats (ST)

| Id | Decision | Default | Setting |
|---|---|---|---|
| ST1 | The Stats tab has three sections: Counts (Leo's labels), Noise (a per-frame measure) and Tags (YOLO26's classes, shown once `tags.json` has rows) | fixed | |
| ST2 | A count row: the label, a kit `BarGraph` of the count on the frame at the playhead against the label's peak, that count in LCD digits, and the running total in small figures | fixed | |
| ST3 | Counts change when the playhead reaches a frame, not during a transition | fixed | |
| ST4 | Count bar segments and tween | 10 segments, 300 ms | `stats.segments`, `stats.tweenMs` |
| ST5 | The noise chart: the chosen measure as a line over all frames, with a marker at the playhead | `noise` | `stats.measure` (one option per measure in the manifest) |
| ST6 | A tag row: the class and a line chart of its per-frame count, sorted by peak. Detections under the confidence floor are left out. | floor 0.40 | `tags.minConf` |
| ST7 | Tapping a count or tag row draws that label's boxes on the frame at the playhead in its color. Steps and scrubs carry them to each new frame, and they hide while the playhead is between frames. They clear per the `Inspect` rules or on a second tap. | fixed, Leo's spec | |
| ST8 | Box style | 2 px stroke, 12% fill, label chip on | `overlay.strokePx`, `overlay.fill`, `overlay.chips` |
| ST9 | A tapped row with no box on the current frame says "no boxes on this frame" in the row | fixed | |
| ST10 | The count labels are data in `stats.json`, seeded with neon 招牌, Chinese characters, food delivery worker and 舞獅. Leo adds, renames, recolors and removes labels in developer mode's analysis panel. | fixed, Leo's spec | |

### Audio (AU)

| Id | Decision | Default | Setting |
|---|---|---|---|
| AU1 | One ambient loop per frame. Across a transition the two loops crossfade with the playhead at equal power. Audio plays while the player plays or scrubs and is silent while it is paused. | fixed | |
| AU2 | Source: the synthesized stand-in until Leo's loops land, then his files | synth | `audio.source` (synth, files, off) |
| AU3 | The stand-in: filtered noise for each frame whose brightness and level follow that frame's noise measure, so the decay is audible before any file exists | 400 to 6000 Hz | `audio.synthMinHz`, `audio.synthMaxHz` |
| AU4 | Master gain | 0.7 | `audio.gain` |
| AU5 | The mute key (`volume_up` and `volume_off`) and M toggle the master gain. The choice is remembered across visits. | starts unmuted | `audio.startMuted` |
| AU6 | The mini bar graph reads an `AnalyserNode` after the mute, so it lies flat while muted | 8 bands, 8 segments, smoothing 0.7 | `audio.bands`, `audio.segments`, `audio.smoothing` |
| AU7 | During a live scrub the mix follows the playhead. Fast scrubs and shuttles duck it. | -12 dB | `audio.duckDb` |
| AU8 | The kit's interaction sounds go through the same master gain and mute | on, at -18 dB | `audio.uiSounds`, `audio.uiDb` |
| AU9 | Audio starts on the first press of Play, a user gesture. Web Audio on the iPhone follows the silent switch (inferred), and the site leaves that alone. | fixed | |

### Developer mode (DV)

| Id | Decision | Default | Setting |
|---|---|---|---|
| DV1 | `?devmode=true` shows the developer mode key. Without it there is no key, no dev code and no saved setting. It is the only way into the pane, Stats.js and the analysis panel. | fixed, Leo's decision | |
| DV2 | The key sits at the right end of the transport, and in the top bar on phones | fixed | |
| DV3 | Stats.js corner | top-left | `dev.statsCorner` (top-left, top-right, bottom-left, bottom-right) |
| DV4 | Pane side and starting state on tablets and desktops | right, open | `dev.paneSide`, `dev.paneOpen` |
| DV5 | The analysis panel, editable notes, is desktop only | fixed, Leo's spec | |
| DV6 | "New note" pauses playback and stamps the anchor under the playhead | fixed, Leo's spec | |
| DV7 | Notes save to the repo under `pnpm dev`, and to a browser draft with export on previews | fixed | |
| DV8 | pr-22 compiles developer mode out of production builds before the public launch. Previews and `pnpm dev` keep it. | fixed, Leo's decision | |

### About (AB)

| Id | Decision | Default | Setting |
|---|---|---|---|
| AB1 | Opening About pauses playback | on | `about.pauses` |
| AB2 | Open and close durations. With DL7 off the dialog fades and scales slightly. The Dialog is controlled, so a close runs its GSAP exit first and sets `open` false when the tween ends. | 360 ms, 240 ms | `about.openMs`, `about.closeMs` |

### Delight (DL)

| Id | Decision | Default | Setting |
|---|---|---|---|
| DL1 | Typed prompts (IN1 to IN3). Off, each prompt appears whole and Send breathes at once. | on | `delight.typing` |
| DL2 | Send's glow after motion-primitives' glow-effect: a static blurred gradient in Gemini's colors behind Send, breathed by opacity and scale or turned by rotation. Off, IN4's single-color ring breathes. | on, breathe, 8 px blur (at most 20) | `delight.glow`, `delight.glowMode` (breathe, rotate), `delight.glowBlurPx` |
| DL3 | Vaul sheet for the phone inspector's full lists, with a half and a full snap point. Off, the ui-sdk `Drawer` holds them. | on, 55% and 92% of the app height | `delight.vaul`, `delight.vaulHalf`, `delight.vaulFull` |
| DL4 | Progressive blur at the end of the inspector lists, after Magic UI | on, 25% of the list height, strongest layer 16 px | `delight.blur`, `delight.blurHeight`, `delight.blurMaxPx` (at most 20) |
| DL5 | Sliding tab highlight after motion-primitives' animated-background, in place of the kit Tabs' indicator | off, 300 ms, overshoot 1.2 | `delight.tabHighlight`, `delight.tabMs`, `delight.tabOvershoot` |
| DL6 | A "+" label beside the pointer over the stage after motion-primitives' cursor, fine pointers only | off, 16 px offset, 150 ms lag | `delight.plusCursor`, `delight.plusOffsetPx`, `delight.plusLagMs` |
| DL7 | About opens as a morph from its key after motion-primitives' morphing-dialog, on AB2's durations. Off, AB2's fade and scale. | on, overshoot 1.1, content fade 120 ms | `delight.morph`, `delight.morphOvershoot`, `delight.morphFadeMs` |
| DL8 | About's text scrambles in after Fancy Components' scramble-in, the title first and each paragraph after it | on, 900 ms, 4 scrambled letters, 80 ms between blocks | `delight.scramble`, `delight.scrambleMs`, `delight.scrambleLetters`, `delight.scrambleOffsetMs` |

### Accessibility (AX)

| Id | Decision | Default | Setting |
|---|---|---|---|
| AX1 | Reduced motion swaps motion for fades, per the Reduced motion section | 150 ms fades | `a11y.reducedFadeMs` |
| AX2 | The stage caption updates only when the playhead settles on a frame | fixed | |
| AX3 | The intro's live region speaks at the two manual sends, at the start of the auto rounds, and at the end | fixed | |
| AX4 | The UI cannot be zoomed by pinch or double tap on touch devices (ZM7), so a low-vision visitor cannot pinch the controls larger. Safari's text size control still scales the page and the layout reflows (inferred, checked on the iPhone and iPad), and iOS's system Zoom still works. | fixed, Leo's spec | |
| AX5 | Interruptions: every animated piece of UI chrome takes a new input at any moment, retargets from where it is, and ends in the state the last input asked for. GSAP tweens use `overwrite: "auto"`. | fixed | |

## Layout and input

### What iMovie and Photos do, from Apple's guides

- **iPhone and iPad.** "The timeline is where all your video clips and photos appear as thumbnails in sequence below the viewer." The playhead is "the white vertical line" in the timeline, and you scroll the timeline under it. Tapping a clip reveals "the inspector at the bottom of the screen". Pinching the timeline zooms it, and touching and holding either edge jumps to the start or end.
- **Mac.** You skim "by moving the pointer back and forth over clips", and the frames show in the viewer. Final Cut's guide says the skimmer previews clips "without affecting the playhead position". Space plays "beginning from the frame beneath the playhead or skimmer". The Left and Right arrows move one frame. The play controls sit below the viewer.
- **Photos.** A pinch zooms a photo or a playing video, a drag pans it, and a double tap zooms in and back out.
- **Taken.** The viewer sits above the timeline. On touch the playhead is fixed and the filmstrip scrolls. On phones the inspector sits at the bottom. On desktop the skimmer is separate from the playhead, Space plays from the skimmer, and the arrows step. On touch the media pinches and double taps as in Photos.
- **Left out.** Clip selection, trimming, pinch zoom of the timeline and edge-hold jumps. This is a viewer, not an editor, and 50 frames read well at one scale.

### Layouts

Sizes at the reference viewports come from Playwright 1.66's device profiles. The iPhone profile reports the area left under Safari's toolbars. The iPad profile reports the whole screen, so its numbers are an upper bound until pr-04 pins Leo's measured Safari viewport ([Playwright projects](#playwright-projects)). The page never scrolls, so Safari's toolbars stay expanded and these are the steady-state sizes. The stage is the kit's `Display`. Its outer box is given first, then the image inside the 11 px bezel. pr-03 measures the real numbers.

| Layout | When | Arrangement | At the reference size |
|---|---|---|---|
| Phone | app narrower than 600 px | One column: top bar, stage, transport row, reel or page wheel, inspector content, inspector tabs at the bottom | iPhone 16, 393 × 659: Display about 222 × 290 with a 200 × 268 image, reel 88, inspector content about 135 px. |
| Tablet | 600 px or wider, coarse pointer | Stage and inspector side by side, transport under the stage, reel or page wheel across the full width | iPad Pro 11 portrait, 834 × 1194: inspector 280, Display about 506 × 678 with a 484 × 648 image. Landscape, 1194 × 834: inspector 358, Display about 438 × 586 with a 416 × 557 image. |
| Desktop | 600 px or wider, fine pointer | The tablet grid with the strip in place of the reel | 1440 × 900: inspector 420, Display about 511 × 684 with a 489 × 655 image, strip 72 px tall. |
| Short | app lower than 500 px | The tablet grid with no top bar and a compact reel | iPhone 16 landscape, 734 × 343: Display about 158 × 211 with a 136 × 182 image. Portrait stays the main phone layout. |

- **Phone details.** The top bar holds the title on the left and About on the right, with the developer mode key beside About when the flag is on. In the short layout both move to the end of the transport row. The stage is as tall as `layout.phone.stageMaxH` allows and centered. The transport row holds the LCD (frame digits and `m:ss.s`) and the mini bar graph on the left, previous, play and next centered, and mute on the right. The inspector shows the note at the playhead as a card, or the top stats rows, with an "All notes" or "All stats" button and a grab handle that open the full list in a sheet (L9, DL3). The tabs sit at the bottom edge above the safe-area inset.
- **Tablet and desktop details.** The stage and the transport form one group, centered in the left column. The transport row holds the LCD (frame digits and the full timecode) and the bar graph at the left, the key group in the center, and mute, the loupe key (fine pointer only) and the developer mode key (flag only) at the right. The inspector spans the stage and transport rows. The reel, strip or page wheel spans the full width. In developer mode the pane opens as a side panel at `dev.paneSide`, narrowing the inspector column first and the stage second.
- **Everywhere.** The app fills `100dvh` and pads with `env(safe-area-inset-*)` under `viewport-fit=cover`. `overscroll-behavior: none` stops the rubber band on the page, and the drawer, the Vaul sheet, the dialog and the inspector lists set `overscroll-behavior: contain`. The image keeps the view's ratio within 1 px. Everything below the app root sits inside one `<Hardware>` root, except the intro. `color-scheme`, `theme-color`, tap highlight and text size adjust follow LK9 and LK10. No rule uses `transition: all`.

### Timeline: strip and reel

One ui-sdk `Slider` is the timeline's accessible control in both filmstrip modes. Its value is the frame axis times 1000, from 0 to `(V_Rounds - 1) × 1000`. One frame is 1000 and the large step is ten frames. The `format` function gives value text such as "Frame 7 of 50, 0:18.0".

- **Strip (fine pointer).** The Slider, in the kit's slider skin, is also the visible control. Its track paints every `thumb` tile with `object-fit: cover`, about 27 px each at 1440 px. The playhead moves along the strip during playback. A press cancels the Slider's own change (`details.cancel()` on `track-press`). With skim on, the press commits the skim position. With skim off, it fast-scrubs to the frame under the pointer. A `drag` scrubs live. Wheel and trackpad scrub live and settle after `scrub.idleMs`.
- **Reel (coarse pointer).** The reel is a native horizontal scroll container of tiles in the view's ratio (54 × 72 on phones, 78 × 104 on tablets), padded by half its width on each side, so the first and last frames can reach the center. A 2 px white playhead line is fixed at the center. Scrolling is the scrub, with native momentum. CSS `scroll-snap-type: x mandatory` on tile centers is switched on when a touch or wheel starts and off when the player drives the scroll, because browsers re-snap programmatic scrolls too. A scroll-idle timer marks the settle. During playback the player owns the scroll and writes `scrollLeft` each frame. A touch hands ownership to the user until the settle. A tap on a tile fast-scrubs to it, and one GSAP tween drives both the engine time and the reel's scroll, so the two stay locked. The reel is `aria-hidden`. The visually hidden Slider takes keyboard and screen-reader input, and focus draws a ring around the reel.
- **Tiles.** Reel tiles at 72 CSS px on a 3× phone are 216 device px tall, and the `thumb` tier is 225 px tall, so the reel never upscales.

### Timeline: page wheel

`timeline.kind: "pagewheel"` puts the kit's `PageWheel` where the filmstrip was, with `pageCount = V_Rounds`. It is the simpler variant Leo asked to try, and he picks between the two.

- The wheel shows the round under the playhead and moves with playback.
- Choosing a page fast-scrubs to that frame with the TL7 timing. Its previous and next keys step one frame and keep paging while held (TL18), through the same `HoldGesture` as the transport keys, so a hold on the wheel and a hold on the transport behave alike.
- There is no skim and no live scrub in this variant. Previous, next and Space work as everywhere.
- The wheel is ui-sdk `Pagination` underneath, a navigation landmark of buttons that screen readers and keyboards already handle. The visually hidden Slider stays for the adjust gesture.
- The region is shorter than the filmstrip, and the stage takes the height it frees.

### Hover skim

- Skim applies only under `(hover: hover) and (pointer: fine)`. Phones and tablets scrub by flicking the reel.
- Moving the pointer over the strip shows the frame under it on the stage. A red skimmer line marks that spot, and the timecode switches to the skim position in the skimmer color. The playhead and the play state do not change.
- When the pointer leaves, the stage crossfades back to the playhead over `skim.leaveMs`.
- A click commits: the playhead moves to the skim position and settles on the nearest frame over `scrub.settleMs`. The stage is already showing that spot, so it never jumps back.
- Pressing and dragging ends the skim and starts a live scrub of the playhead.
- Space while skimming plays from the skimmer.
- During playback a skim shows the skim frame while playback continues underneath, and leaving returns to the moving playhead (`skim.whilePlaying`).
- Skim latency is measured under the `drag-scrub` predicate.

### Loupe (desktop)

- **Showing it.** The loupe key in the transport toggles it, scaling in at the image's centre or wherever it last stood. A click on the image (a press and release that moves under 4 px) shows it there, or moves it there when it already shows. The scale-in runs from nothing to full size with the LP2 overshoot. Hiding scales it out without one.
- **Moving it.** A press on the loupe and a drag relocates it, with pointer capture, and it stays where it is dropped. It never follows the cursor. Its centre is clamped to the image. During the drag the document turns off text selection and everything outside the stage is `inert` (LP13). A second pointer during a drag is ignored.
- **The lens.** The stage canvas draws the lens as a second pass. Inside the circle, each pixel samples the source at the centre plus its offset divided by `loupe.zoom`, bent by magnify-3d's exponent profile so the edge bulges like glass (`loupe.exp`, higher is flatter). The same pass draws the rim, the highlight and the drop shadow, so nothing in the DOM covers the image. The zoom readout is a small DOM label on the rim, so its text stays crisp.
- **Its pixels.** On a settled frame the lens samples the `zoom` tier, native size, which loads on demand (MD8). Until it arrives, and while the playhead moves, the lens samples whatever the stage draws.
- **Controls.** Per LP9. The loupe is focusable as one element named, for example, "Magnifier at 42% across, 60% down, 2.5 times". L shows it and moves focus to it, so a keyboard user can move it with no pointer. While it has focus the arrows move it by `loupe.keyStep`, Shift and an arrow by `loupe.keyStepShift`, and the frame-step arrows do not fire. Esc hides it and returns focus to the loupe key.
- **With everything else.** The hover cue is off while the loupe shows. Play, scrub, step and skim leave the user's loupe in place (LP11). A note's area borrows the loupe and hands it back when the note clears.

### Zoom on phones and tablets

- **Gestures.** The stage takes pointer events with `touch-action: none` and pointer capture. Two pointers pinch: the scale follows the distance between them and the pan follows their midpoint, so the point under the fingers stays under them. One pointer pans while zoomed. While a finger is down the media follows it 1:1 with no easing. Scale runs from fit (1) to `zoom.max`. Past either end, and past a pan edge, the media gives on ZM4's rubber-band curve, where `x` is the distance past the limit and `d` the stage's size on that axis, and springs back on release. A pan released with speed coasts on ZM9's deceleration from the finger's velocity. A third finger is ignored, and lifting one of two fingers hands the gesture to a one-finger pan without a jump.
- **Double tap.** Two taps within `zoom.doubleTapMs` and `zoom.doubleTapSlopPx` zoom to `zoom.doubleTap` centred on the tap, or return to fit when zoomed. A single tap on the stage does nothing on touch, so no tap anywhere waits for a possible second one.
- **Drawing.** The zoom is a scale and an offset uniform on the stage plane, so a pinch costs no more per frame than a still. Once the scale needs more pixels than the stage tier holds, the `zoom` tier loads for the frame on screen (MD8).
- **The UI cannot be zoomed.** Leo's spec: the media zooms, the controls never do. It is built with `touch-action` alone. Every UI region sets `touch-action: pan-x pan-y`, which keeps list scrolling and turns off browser pinch and double-tap zoom on it. The reel sets `pan-x`, and the stage sets `none`. The viewport meta stays `width=device-width, initial-scale=1, viewport-fit=cover` and never carries `user-scalable` or `maximum-scale`, which iOS Safari ignores anyway. The tradeoff is AX4: a low-vision visitor cannot pinch the controls larger, while Safari's text size control and iOS Zoom still work.
- **Checked on the devices.** WebKit may still zoom the page on a pinch that starts on one region and spreads over another (inferred). The probe's zoom page (`/probe/#zoom`) highlights each region in turn, the top bar, transport, timeline, inspector, the drawer or the Vaul sheet, and the gaps between them, asks for a pinch and a double tap on each, and records `visualViewport.scale`, which must stay 1. Leo runs it on the iPad Pro and the iPhone 16 at pr-10 and pr-18. If any region lets the page zoom, pr-10 adds a `preventDefault` on WebKit's `gesturestart` and `gesturechange` at the app root as a backstop, and the viewport meta still never changes.
- **Overlays follow.** Boxes and a note's loupe map through `frameToStage` with the current `View2D`, so they stay on their spot while the media zooms. A pinch dismisses a note's loupe.

### Overlays

- One SVG layer sits inside the display screen above the canvas, sized to the image. It draws a stat's boxes from frame units through `frameToStage`, so the same boxes fit every tier, layout and zoom.
- At most one inspection shows at a time (`Inspect`): a note's loupe or a stat's boxes. Showing one clears the other.
- Boxes belong to frames, so they hide while the playhead is between frames and return when it lands. Each box carries its label chip in the label's color, and the layer is `aria-hidden`. A polite status line says what is shown, such as "6 neon signs marked on frame 7".

### Input map

| Action | Keyboard | Mouse or trackpad | Touch | Screen reader |
|---|---|---|---|---|
| Play or pause | Space, from the skimmer when one shows | Play key | Play key | Play key, announced as pressed or not |
| Skim | not available | Hover over the strip | not available | not available |
| Set the playhead | not available | Click the strip | not available | not available |
| Fast scrub to a frame | Page Up, Page Down, Home, End on the focused timeline | Click with skim off, click a page on the wheel, or click a note | Tap a tile, a page or a note | Adjust gesture on the timeline, one frame per step, or activate a note |
| Live scrub | not available | Drag along the strip, or wheel and trackpad over it | Flick or drag the reel | not available |
| Step one frame | Left and Right arrows | Previous and next keys | Previous and next keys | Previous and next keys |
| Shuttle | Hold an arrow | Hold previous or next | Hold previous or next | not available |
| Loupe | L, then + and -, [ and ], arrows while focused, Esc | Loupe key or a click on the image, drag to move, wheel with Shift or Option | not available | Loupe key; the focused loupe announces its place and zoom |
| Zoom the media | not available | not available | Pinch, pan, double tap | not available |
| Mute | M | Mute key | Mute key | Mute key, announced as pressed or not |
| Go to a note | Enter on a note | Click a note | Tap a note | Activate a note |
| Show a stat's boxes | Enter on a stat row | Click a stat row | Tap a stat row | Activate a stat row; the status line says what is marked |
| About | Enter on About | Click About | Tap About | Activate About |
| Developer mode | Enter on its key, with the flag | Its key, with the flag | Its key, with the flag | Its key, with the flag |
| New note | N, in developer mode on a desktop | "New note" | not available | "New note" |
| Skip the intro | Esc, or Enter on "Skip intro" | "Skip intro" | "Skip intro" | "Skip intro" |

### Keyboard and screen reader paths

- Tab order in the editor is About, the developer mode key when the flag is on, the transport keys (previous, play, next), mute, the loupe key, the loupe itself when shown, the timeline, the inspector tabs, then the list. During the intro, "Skip intro" comes first in the tab order and Send second, as a skip link comes first wherever it sits. It sits at the bottom right (IN10).
- The timeline's value text comes from the Slider's `format` function. The thumb's hidden range input lets VoiceOver adjust it with its own gestures, one frame per step. The LCD repeats what the value text says and is hidden from screen readers.
- The stage is a `<figure>` whose visually hidden caption updates when the playhead settles on a frame, with "Round 7 of 50." followed by `F_Alt`. It stays quiet during playback and scrubs.
- The bar graph is the kit's `role="img"` with the label "Ambient audio level". It never announces changes.
- The intro has one polite live region. It announces the two manual sends, the start of the automatic rounds, and "Round 50. The editor is ready." It never announces each round.
- Every shortcut goes through `registerShortcut`. A key the focused control handles stays with that control, every shortcut is off while the Dialog, the drawer, the Vaul sheet or a text field has focus, and the developer mode pane keeps its own keys while it has focus.
- Focus rings use `:focus-visible`, drawn by the kit's keyboard-only focus rules, and the slider thumb uses `:has(:focus-visible)`.

### Targets and icons

- Every control has an active area of at least 40 × 40 CSS px. An icon draws at 24 px inside it, and padding or a `::before` extends the hit area where the kit's visible part is smaller. Adjacent targets never overlap.
- Note and stat rows are at least 40 px tall. Reel tiles are at least 42 × 56, the short layout's size. Page wheel keys and pages are at least 40 × 40.
- The desktop strip is one control, the full width and 72 px tall. Its frames are positions on it, not separate targets.
- On touch devices the UI sets `touch-action: pan-x pan-y` and the stage `none` (ZM7), which also removes the double-tap delay. The UI cannot be zoomed; only the stage's media can. Previous and next set `-webkit-touch-callout: none` and `user-select: none`, so a long press on iOS opens no callout.
- Icons in use: `play_arrow`, `pause`, `skip_previous`, `skip_next`, `zoom_in`, `volume_up`, `volume_off`, `code`, `info`, `close`, `send`, `sticky_note_2`, `bar_chart`, `show_chart`, `label`, `list`, `add_comment`, `edit`, `delete`, `filter_center_focus`, `content_copy`, `download`, `upload`, `chevron_left` and `chevron_right`, plus whatever the kit adapter maps (`expand_more`, `add`, `remove`, `more_horiz`, `check`). Each is 150 B to 900 B of SVG.

### Reduced motion

`prefers-reduced-motion: reduce` is read by GSAP `matchMedia`, by a Theatre flag from the same query, and by the stage. It changes these:

- The typed prompt appears whole. Intro reveals become fades, the thread jumps instead of scrolling, and the automatic interval is fixed at 400 ms. "Skip intro" stays.
- Every outro variant becomes a crossfade from the chat to the editor, and the stack-grid tap is skipped.
- A tap on a frame or a note cuts to the frame with a crossfade instead of a fast scrub, and the reel jumps to it. Live scrubs are unchanged, because the user's finger or pointer drives them.
- The skim leave becomes a cut.
- The loupe fades in and out without scaling. The double-tap zoom jumps without animating. The hover cue is off.
- Stats bars change without a tween, and the About dialog fades.
- Delight effects: the glow holds still, the tab highlight and the "+" label move without easing, About's morph becomes AB2's fade, the text shows whole with no scramble, and the Vaul sheet slides in `a11y.reducedFadeMs` through a CSS override, because Vaul does not read the query.
- Playback is content and starts only when the user presses Play.

## Open-source survey

Checked on 13 and 14 Dec 2026. Each repo was opened on GitHub and each package was installed. Gzip sizes are measured: bundled and minified with esbuild, gzip -9, React and CSS excluded unless the row says CSS.

### Player and timeline

| Project | License | Maintenance | Fit with React 19 and ui-sdk | Gzip | Touch and accessibility | Verdict |
|---|---|---|---|---|---|---|
| Video.js 10, `@videojs/react` 10.9.0 | Apache-2.0 | Active, 10.9.0 published 11 Dec 2026. The Vidstack, Plyr and Media Chrome teams merged into it. | React 18 or 19. A second component and styling system next to ui-sdk. It can drive a custom media object, so it could in principle control our engine. | 88.7 KB, player and default skin | Guides for keyboard shortcuts, tap and double-tap gestures, and accessibility. | Borrow |
| Media Chrome 4.19.5 | MIT | Released Nov 2026, but its README sends users to Video.js 10 | Web components with React wrappers | 43.2 KB, all elements | Not evaluated further, superseded | Skip |
| Vidstack Player | MIT | Deprecated in favour of Video.js 10, security fixes until Jan 2028 | Not evaluated, deprecated | Not measured | Not evaluated | Skip |
| Plyr 3.8.5 | MIT | Deprecated in favour of Video.js 10, security fixes only | Not evaluated, deprecated | Not measured | Not evaluated | Skip |
| react-timeline-editor 1.0.0 | MIT | Release Jan 2026, commits Dec 2026, about 800 stars | React 18 or later. A track-and-action editor built on react-virtualized, far more than 50 fixed frames. | 67.5 KB | No slider role or value attributes in its source | Skip |
| Remotion, `@remotion/player` | Remotion License, a paid company license above a team size | Very active | Plays Remotion compositions, not a set of clips | Not measured | Not evaluated | Skip |
| OpenVideo react-video-editor | OpenVideo License, the same two-tier model | Last commit Jun 2026 | A Remotion-based editor app | Not measured | Not evaluated | Skip |
| Twick | Sustainable Use License | Last release Mar 2026 | React editor SDK | Not measured | Not evaluated | Skip |
| Etro | GPL-3.0 | Release Aug 2026 | Editing engine, copyleft | Not measured | Not evaluated | Skip |
| Omniclip | MIT | Active, 2.0 in development | A full editor application, not a component | Not measured | Not evaluated | Skip |
| Diffusion Studio core | MPL-2.0 | Last release Oct 2024 | Compositing engine | Not measured | Not evaluated | Skip |
| Lenis 1.3.30 | MIT | Release Dec 2026 | Works with React | 6.3 KB | Smooths wheel input by default. Touch stays native unless `syncTouch` is on. | Skip |
| ui-sdk Slider, `@ui-sdk/react` 0.1.0-beta.25 | Apache-2.0 | Beta, already the project's UI kit | React 19 native | 24.2 KB, core shared with the other ui-sdk parts | Each thumb holds a hidden range input that phone screen readers adjust. Every change carries a reason: track press, drag, step key, or screen-reader adjust, and can be cancelled. Touch drags on it never scroll the page. | Adopt |

Build the player chrome on ui-sdk under the spec-01 skin. It costs about 24 KB from a kit the site already ships. Video.js would add 88.7 KB of controls that need restyling, and a second component system on the same screen. Its time slider shows thumbnail previews in a popup, not a filmstrip or a reel. Borrow from Video.js 10 instead: read its accessibility guide and its keyboard and gestures guide while building pr-04 to pr-06 and pr-10.

The WebCodecs strategy needs an MP4 demuxer. Two candidates go into the bakeoff:

| Project | License | Maintenance | Gzip |
|---|---|---|---|
| mediabunny 1.66.7 | MPL-2.0 | Release Dec 2026 | 59.5 KB for MP4 input and sample sinks |
| mp4box.js 2.6.0 | BSD-3-Clause | Release Nov 2026 | 46.4 KB |

### Kit, loupe, effects and tools

| Project | License | Maintenance | Gzip | Verdict |
|---|---|---|---|---|
| spec-01, `shuding/spec-01` | MIT | Created 13 Nov 2026, last commit 14 Nov 2026, 161 stars | 170 KB CSS for the whole skin, of which 106 KB is textures; the site imports part of it | Adopt, vendored. See [UI kit: spec-01](#ui-kit-spec-01). |
| Stats.js, `stats.js` 0.17.0 | MIT | Mature, 9162 stars | 1.3 KB | Adopt, developer mode only |
| magnify-3d 1.0.4 | MIT | 50 stars, last push 2019 | not measured | Borrow its lens model (zoom 1 to 15, exponent 1 to 100, radius, outline) and its wheel controls (wheel for radius, Shift for zoom, Ctrl for exponent), keeping the MIT notice where code is adapted. Ctrl+wheel becomes Option+wheel here, because a trackpad pinch arrives as Ctrl+wheel. |
| netzgesta loupe.js 2.0 | Netzgestade non-commercial licence, not open source | Old | not measured | Reference only, for drag-to-relocate. No code. |
| js-img-magnify | No licence | 3 stars, Oct 2023 | not measured | Reference only, for its short option list. No code. |
| atelier-ui Stacking Grid, Magnify Trail, Spiral Gallery, Pixel Media | Its licence page did not render its terms. Pro components need a key. | Atelier UI 1.0.0, 2.0 in development | not measured | Reference only. They are built on React Three Fiber, drei and Motion and install through shadcn with Tailwind v4. The site draws with three.js directly and animates with GSAP, so it rebuilds each effect from its documented parameters and copies no code. |
| Codrops Atmospheric Depth Gallery, `houmahani/codrops-depth-gallery` | MIT | Mar 2026, 127 stars | not measured | Borrow. Plain three.js, Vite and Tweakpane, the same stack. Its depth spacing, fade by distance and palette background inform the `depth` variant, with the MIT notice where code is adapted. |
| Ultralytics YOLO26 and YOLOE-26 | AGPL-3.0, or an Ultralytics Enterprise licence | YOLO26 released 14 Jan 2026 | offline only | Adopt offline in `analysis/yolo/`, never shipped or imported by the site. See pr-17. |
| scikit-image | BSD-3-Clause | Active | offline only | Adopt in `analysis/measure.py` |

### Other libraries checked for this plan

| Library | License | Version | Gzip | Verdict |
|---|---|---|---|---|
| GSAP core | Standard "no charge" license, plugins included | 3.15.1 | 27.7 KB | Adopt |
| GSAP SplitText | same | 3.15.1 | 3.2 KB over core | Adopt for the typed prompt |
| GSAP TextPlugin | same | 3.15.1 | 3.1 KB over core | Skip, it grows the box as it types |
| GSAP Flip | same | 3.15.1 | 8.8 KB over core | Adopt for About's morph only (DL7), in the About chunk. The outro runs in a three.js layer. |
| Pretext, `@chenglou/pretext` | MIT | 1.0.0, Oct 2026 | 39.4 KB | Skip, see Typed prompt and Pretext |
| Tweakpane | MIT | 4.0.5 | 31.2 KB | Adopt, lazy in developer mode |
| `@tweakpane/plugin-essentials` | MIT | 0.2.1 | 31.4 KB more | Adopt, for the cubic-bezier editor |
| `@material-symbols/svg-300` | Apache-2.0 | 0.51.0 | not measured | Skip, optical size 48 only |
| `google/material-design-icons`, `symbols/web` | Apache-2.0 | pushed Oct 2026 | 150 B to 900 B per icon | Adopt, fetched at a pinned commit |
| React and ReactDOM | MIT | 19.3.1 | 68.8 KB | Adopt. The largest part of the first chunk. |
| GSAP core with SplitText | Standard "no charge" license | 3.15.1 | 30.9 KB together | Adopt, in the first chunk for the typed prompt |
| `@theatre/core` | Apache-2.0 | 0.7.2 | 35.2 KB | Adopt, loaded right after first paint, needed by round 3 |
| `@ui-sdk/react` parts | Apache-2.0 | 0.1.0-beta.25 | 14.6 KB for `Button`, 41.8 KB with `Tooltip` | Adopt in the editor chunk, never in the intro |
| valibot | MIT | 1.x | about 2 KB for the parsers in use | Adopt |
| Motion, `motion` | MIT | 15.0.2 | 57.9 KB with `domMax`, 5.6 KB for springs | Skip, see [Delight libraries](#delight-libraries) |
| Vaul | MIT | 1.1.2 | 23.6 KB with Radix Dialog | Adopt, lazy on phones behind `delight.vaul` |
| Tailwind CSS, `@tailwindcss/vite` | MIT | 4.3.5 | CSS only, utilities in use | Adopt, utilities only, no preflight |
| `clsx` | MIT | 2.1.1 | 0.25 KB | Adopt as `cn` for the copied parts |
| `tailwind-merge` | MIT | 3.x | 9 KB with `clsx` | Skip, no part receives conflicting classes |
| Google Sans Flex | OFL-1.1 | Google Fonts | 50 KB woff2, Latin, weights 400 to 500 | Adopt, self-hosted for the intro (IN14) |

## Assets

The asset inventory below describes the original Drive import. Rounds 24–50 now follow Leo's corrected order; the JPEG bytes and the native-size WebP copies were moved together.

### Verified on `main` (13 Dec 2026)

- `stills/01.jpeg` to `stills/50.jpeg` are the masters, in generation order (Drive `createdTime`). They total 234.3 MB, of which 37.6 MB is C2PA metadata.
- Frames 01 to 12 are 896 × 1200. Frames 13 to 50 are 1792 × 2400. Both sizes have the same ratio, exactly 56:75, so the stage box never changes shape.
- `stills/webp/01.webp` to `50.webp` are near-master copies at native size, 90.9 MB total, about 1.8 MB per frame. `scripts/stills-to-webp.sh` regenerates them from the JPEGs with `cwebp -q 95 -m 6 -sharp_yuv -metadata none`. The site does not load them, and the tiers below do not build from them, because a second lossy pass on top of q95 would cost quality and save no build time.

### Display derivatives

`scripts/build-derivatives.ts` builds four tiers from the JPEG masters with sharp (libwebp, `effort: 6`, `smartSubsample: true`, metadata stripped). Each tier is set by its short side, and the view's ratio sets the long side, so a landscape model would get landscape tiers.

| Tier | Short side, HK size | Used by | Quality |
|---|---|---|---|
| `thumb` | 168, 168 × 225 | reel and strip tiles, the scrub fallback, the blurred start of each intro reveal | q80 |
| `mid` | 1008, 1008 × 1350 | intro chat images, the outro planes, and the stage when its width in device pixels is 1008 or less, which covers phones | q90 |
| `full` | 1344, 1344 × 1800 | the stage on larger screens | q92 until Leo picks from the contact sheet |
| `zoom` | native, 896 × 1200 for frames 01 to 12 and 1792 × 2400 for 13 to 50 | the loupe and the touch zoom, one frame at a time, on demand | q90 until Leo picks from the contact sheet |

- Frames 13 to 50 downscale from 1792 × 2400. Frames 01 to 12 upscale from 896 × 1200 with Lanczos3, 1.125× for `mid` and 1.5× for `full`. The `zoom` tier never resamples, so the loupe shows the pixels Gemini made. No AI upscaler touches any tier, because it would invent detail in a forensic piece. `F_NatW` and `F_NatH` keep the native size so a note can point at it.
- File names carry an 8-character content hash, for example `07.full.3fa9c1d2.webp`, so `public/_headers` can mark `/media/*` as `Cache-Control: public, max-age=31536000, immutable`. `registry.json` is the one unhashed file and is served `no-cache`.
- The tiers are build output. `pnpm build` regenerates them, skips any tier whose source hash is unchanged, and git ignores them.
- `scripts/contact-sheet.ts` writes `/dev/contact-sheet/` on dev and preview builds, with 1:1 crops of the master next to the `full` tier at q85, q90 and q95 and the `zoom` tier at q85, q90 and q95. Leo picks the qualities that keep the glitch dither and neon-text grain. q85 already smoothed them at native size.
- Byte totals are measured by the script, not guessed. The `full` tier is the one to watch on the critical path, inferred at about 0.6 to 0.9 MB per frame. The `zoom` tier never preloads, so its total matters less than its per-frame size, inferred at about 1 to 1.5 MB for the 1792 frames.

### Synthetic clips

`scripts/make-synthetic-clips.ts` makes the clips that video mode runs on before Kling delivers. It uses `ffmpeg-static`, so every build machine has the same ffmpeg, and the binary is a build tool only, never shipped.

- **Content.** For each adjacent pair, a crossfade from still `r` to still `r + 1` with a 4% push-in and a slow pan, plus temporal grain (`noise=alls=10:allf=t`), so the encoder cannot skip blocks and motion search works the way it would on a real morph.
- **Frame code.** A 16-block binary code of the clip and frame number fills the bottom 8 px rows, so a probe that reads the canvas knows exactly which frame is on screen.
- **Size and timing.** 1080 × 1446 at 24 fps by default, the expected Kling size. `--size` and `--ms` vary both. The `test.synthetic` view uses 3 s for most transitions, plus one 2 s transition (R10 to R11) and one 5 s transition (R30 to R31), so every test runs on mixed durations.
- **Bitrate.** The grain is set so the delivery encode lands at 8 Mbps or more, an inferred ceiling for Kling morphs at the same settings. pr-19 measures the real figure and reruns every predicate.
- **Views.** `test.synthetic` reuses the HK stills, prompts, placeholder notes, stats and measures, with `V_Mode: "video"`. It appears only on dev, CI and preview builds.

### Kling export spec for Leo

| Field | Value |
|---|---|
| Count | 49 clips, one per adjacent pair, 01→02 through 49→50 |
| Inputs | first frame `stills/NN.jpeg`, last frame `stills/NN+1.jpeg`, the JPEG masters on `main`. Kling takes JPG or PNG up to 30 MB each. |
| Model | Kling 4.0 image-to-video with first and last frame. Kling 4.0 Flash takes a first frame only, so it cannot make these clips. |
| Duration | 3 s. Any length from 3 to 30 s works with the site, and each clip may differ. |
| Resolution | 1080p for all 49 |
| Dimensions | Every file has the same width and height. Kling's image-to-video has no aspect setting and follows the first input image. All 50 stills are 56:75, so all 49 clips should come out at one size. Expect 1080 × 1446, or 1080 × 1440 if Kling rounds to 3:4 (both inferred). `verify-media` reports the real size and rejects any clip whose size differs from the first. |
| Dynamic range | SDR. The stills are sRGB, and browsers tone-map HDR differently. |
| Frame rate | 24 fps, Kling's fixed rate. Do not interpolate or retime. |
| File | One MP4 per clip, as Kling downloads it. Do not stitch, trim or re-encode. No audio. Skip the extra watermarked copy. |
| Prompt | Any. One prompt for all 49 or one per clip both work. Record each clip's prompt in the sidecar. |
| Naming | `t01-02.mp4` to `t49-50.mp4` |
| Location | Drive folder `hk-maxxing damnatio_memori/kling/` |
| Sidecar | `kling.csv` with one row per clip: file, prompt, model, resolution, job id, date |

A cheap first step, gating nothing: export `t01-02` and `t12-13`, whose first frames are 896 × 1200, and `t49-50`, the most collapsed frame. `pnpm media:verify-clips` and `pnpm media:seams` then show the real output size and how far Kling drifts from the stills before Leo spends credits on the other 46.

### Clip delivery encode

`scripts/encode-clips.ts` turns masters, Kling or synthetic, into delivery files. Leo never re-encodes.

- **Size.** Keep the source pixels with no scaling, so no resample softens the morph. A clip within 1 px of the view's ratio at its width stays as it is, which covers 1080 × 1446. Otherwise the script center-crops the width to the nearest even number, so 1080 × 1440 becomes 1076 × 1440.
- **Codec.** H.264 High, yuv420p, the source frame rate, `-movflags +faststart`, no audio track. The keyframe interval is a bakeoff variable: one per clip, 12, 6, or 1 (all-intra). The chosen strategy also decides on reversed copies, one stitched file, or chunks under 25 MiB.
- **Phone tier.** Added only if the phone `ready` predicate fails: a copy at two-thirds size, 720 × 964 for HK (inferred).
- **Names.** `07-08.<hash8>.mp4`. Kling deliveries are committed under `public/media/hk.nano-banana-pro/clips/`, because the build cannot reach Drive. Synthetic clips are build output and stay out of git.
- **Checks.** `scripts/verify-media.ts` asserts `V_Rounds - 1` clips, one shared size within 1 px of the view's ratio, frame counts that match `T_Ms`, the codec, and faststart. It also compares each clip's first and last frame against the two stills it claims (dHash distance ≤ 6), which catches a misnamed or swapped clip.

### Ambient audio spec for Leo

Leo generates the ambient sound for each image. He picks the AI tool and the loop length when he makes the files, as part of leo-ambient-audio. The site runs on the synthesized stand-in until the files land, so nothing waits on them.

| Field | Value |
|---|---|
| Count | 50 files, one per still, generated from that still |
| Content | Ambient sound for the scene in the image. No speech or melody that would clash across a crossfade. |
| Length | Leo's pick from 12 to 30 s, one length for all 50 |
| Loop | Seamless: the end runs into the start with no click or level jump |
| Format | WAV, 48 kHz, 24-bit, stereo |
| Level | Similar loudness across all 50, about -23 LUFS each |
| Naming | `a01.wav` to `a50.wav` |
| Location | Drive folder `hk-maxxing damnatio_memori/audio/` |
| Sidecar | `audio.csv` with one row per file: file, tool, prompt, date |

`scripts/encode-audio.ts` turns the WAVs into AAC-LC at 128 kbps in `.m4a`, measures loudness and normalizes each file to the same level, computes `A_Loop` so the encoder's priming samples never play, and writes `content/<ViewKey>/audio.json`. The files are committed under `public/media/<ViewKey>/audio/` with hashed names. Fifty 20 s files come to about 16 MB (inferred). Only the loops around the playhead are decoded, because a decoded 20 s stereo loop is about 7.7 MB.

## Playback: the hardest requirement

"No flicker, no buffering, everything loads in an instant" breaks into five facts the design uses:

- Every frame a user can land on is a still. If the stills are fetched and the ones near the playhead are decoded, every tap, step and note ends on a picture already in memory. Motion only fills the time between frames.
- Scrubbing is the stress case. A tap fast-scrubs through up to 49 transitions in at most 700 ms, and a drag or flick can jump anywhere every display frame. That is random access, which video codecs handle worst.
- The intro is the loading window. Two manual sends plus 48 auto rounds take about 30 s. The prefetch queue loads the Theatre core chunk, which round 3 needs, then thumbs, then the stage tier for the device, then the editor chunk with the kit CSS, then clips in play order, then the ambient loops near frame 01. A tapped target jumps the queue. The `zoom` tier never preloads.
- The 50 thumbs decode up front, 7.6 MB as bitmaps. Whenever a scrub outruns decoding, in either mode, the stage samples the thumbs, then swaps to the sharp tier as the motion slows. The stage is never blank.
- Kling's last frame drifts from the target still. Clip `r→r+1` ends near still `r+1` but not on it, and clip `r+1→r+2` starts near it too. Those seams are where a flicker would show. `scripts/measure-seams.ts` scores each boundary with SSIM, and the engine picks a hard cut or a short crossfade per boundary from that score.

### Media modes

- **Image mode.** The three.js stage has one plane, two textures and a `mix` uniform. Inside transition `r→r+1` at progress `p`, the shader blends still `r` into still `r + 1` in the style set by `image.style` (MD2), eased by `image.ease` (MD3). A step or a settle lands on the still alone. Image mode needs no clip bytes, so it is ready as soon as the stills are, and it must pass every predicate with the same thresholds as video mode.
- **Video mode.** The same plane draws video frames through a `VideoSource` interface: `prepare(transition)`, `frameAt(t)` returning a texture source or null, and `release()`. Strategy S1 lands as the baseline in pr-04, so video mode works end to end from then on. pr-07 swaps in a better strategy if one wins.
- **Same contract.** Both modes report each presented frame to the probe as `{ requested, shown, source, ts }`, where `source` is `still`, `blend`, `video` or `thumb`. The tests read it in both modes.

### The stage's passes

One canvas and one WebGL context draw, in order:

1. The base plane: the image-mode blend or the video frame, with the touch zoom's scale and offset (`View2D`) as uniforms.
2. The hover cue: a `hover.grid`² float texture of pointer velocity, faded by `hover.trail` each frame and sampled with nearest filtering, offsets the base plane's lookup per block, with `hover.aberration` splitting the channels. It costs one tiny texture upload per frame while the pointer is over the stage, and nothing otherwise.
3. The loupe: a second pass over the lens circle that samples the `zoom` tier texture, or the base plane's output while the playhead moves, with the exponent profile, the rim, the highlight and the shadow.

The overlays (boxes, the loupe's readout, the stage caption) are DOM above the canvas. The outro layer is a separate canvas that exists only during the outro.

### Leo's question: stitch, Lenis, or GSAP?

- **Export 49 separate clips.** Separate files let Leo regenerate one bad pair alone, and let `verify-media` check each clip's first and last frame against its stills. If the chosen strategy wants one stitched file or a few chunks, `encode-clips` builds them from the 49 masters in the same pass as its re-encode. Stitching by hand would only add a lossy generation.
- **Lenis smooths scrolling.** It smooths wheel input on the page or on any scroll container it is given, and leaves touch native unless `syncTouch` is on. It never touches video decoding. The reel already gets native momentum from iOS, and the strip scrubs through a slider, so Lenis has no job here.
- **GSAP cannot make a seek faster.** It can tween a video's `currentTime`, the usual scroll-scrub recipe. But to show a frame, the decoder starts from the keyframe before it. With one keyframe per 3 s clip, a backward scrub can decode dozens of frames for each frame it shows. All-intra encodes make every seek cheap at several times the bytes, and short keyframe intervals sit between. `<video>` also allows one seek in flight, and Chrome has no `fastSeek()`, though Safari and Firefox do. In this plan GSAP eases the fast scrub's target time, and the engine decides which decoded frame to present.

### Candidate video strategies

| Id | How it plays | Scrub | Backward and shuttle | Main risk |
|---|---|---|---|---|
| S1 | Two pooled `<video>` elements (current and next), each clip fetched whole into a Blob. The swap happens on `requestVideoFrameCallback`. Drawn with `THREE.VideoTexture`. | Seek `currentTime` on the clip under the playhead, with `fastSeek()` where it exists | A reversed copy per clip | One seek at a time, and element swaps mid-scrub |
| S2 | One stitched file, or chunks under 25 MiB, in one `<video>` | `currentTime` across the whole timeline, best with all-intra | A reversed stitched file | Bytes. Streaming needs HTTP Range responses from Pages. |
| S3 | WebCodecs. Demux with mediabunny or mp4box.js, decode with `VideoDecoder`, draw with `THREE.VideoFrameTexture`. The engine owns the clock and a ring of decoded frames. | Keyframes only while the input moves fast, exact frames as it slows, the still on settle | Decode a keyframe interval forward and present it backward | The most code. Every `VideoFrame` must be closed. |
| S4 | An image sequence, 24 fps × 147 s = 3528 frames | Trivial | Trivial | About 500 MB to download (inferred). Not prototyped. |
| S5 | S1 or S3 for 1× playback, plus a low-res all-intra proxy at one-third size and 12 fps for scrub and shuttle. The stage resolves to the crisp still on settle. | The proxy | The proxy | A second asset set. Added only if the winner fails a scrub predicate. |

### The bakeoff, in pr-07, on synthetic clips

What makes a video strategy fast or slow is pixel count, frame rate, keyframe interval, bitrate and how hard the content is to compress. Synthetic clips match Kling's size and frame rate and sit at or above its likely bitrate, so a strategy that passes on them is expected to pass on Kling. pr-19 confirms that by rerunning every predicate on the real clips.

The variants live under `src/engine/video/` behind a `video.strategy` option in the developer mode pane, which exists only during the bakeoff:

- S1 with a keyframe every 12 frames, the pr-04 baseline
- S2 all-intra, and S2 with a keyframe every 6 frames
- S3 with a keyframe every 12 frames, and S3 all-intra
- a DOM `<video>` version of S1 as a control, to separate decode cost from WebGL upload cost

Add S5 to the winner only if it fails `tap-scrub` or `drag-scrub`. Bytes are measured per variant next to its predicates, so the cost of all-intra becomes a number. Pick the simplest variant that passes every predicate on desktop Chromium, desktop WebKit, the iPhone 16 in Safari and Chrome, and the iPad Pro in Safari. Firefox and the throttled touch project must pass `stall`, `seam`, `step` and `tap-scrub`. The losing variants and the `video.strategy` option are deleted before merge, and `docs/playback-bakeoff.md` keeps the numbers.

### Where it runs

- Playwright projects for Chromium, WebKit and Firefox at desktop size, plus a throttled touch project: Chromium at the iPhone 16's viewport with touch, a 4× CPU throttle through CDP, and a 10 Mbps, 100 ms RTT network. Playwright can throttle the CPU only in Chromium, so this project stands in for a slower phone. It is not an Android target.
- Playwright's iPhone 16 and iPad Pro 11 profiles run WebKit on Linux without iOS's media stack. They check layout and touch, never decode speed.
- Leo's iPhone 16 on iOS 27.2.1, in Safari and in Chrome, and his iPad Pro 11-inch (2nd generation) on the latest iPadOS, in Safari. Each preview serves `/probe/`. Leo opens it, taps Run (media needs a user gesture), and copies the JSON. A rerun is the same URL and the same tap.

### iOS Safari limits the probe tests

- **Decoders.** S1 pools two `<video>` elements and S3 runs two `VideoDecoder`s. The probe also tries three, to find where the device refuses (inferred limit).
- **Memory.** iOS reloads a tab that uses too much memory, with a limit that varies by device and is not published. The engine counts every decoded byte from the real sizes in the manifest. For HK, a `mid` still as an `ImageBitmap` is 5.4 MB, the 50 thumbs together are 7.6 MB, a 1080 × 1446 video frame in NV12 is 2.3 MB, a 1792 × 2400 `zoom` frame is 17.2 MB, and a decoded 20 s ambient loop is about 7.7 MB. Phones and tablets keep the decode window from MD5, a ring of at most 12 video frames, one `zoom` frame, and the ambient loops for the frame under the playhead and its two neighbours.
- **WebGL context loss.** The stage listens for `webglcontextlost` and restores the current frame on `webglcontextrestored`. The outro layer releases its context with `forceContextLoss()` when it is disposed, so two contexts never live past the outro. The probe counts losses.
- **Canvas size.** The backing store is capped at the source frame's width, so a 3× phone never allocates a buffer larger than the frame it shows. Zoomed views sample the `zoom` texture without enlarging the backing store.
- **Autoplay.** Every `<video>` is `muted` and `playsinline`, and `play()` runs only from a user gesture. The `AudioContext` resumes on the first press of Play. If `play()` is refused, which Low Power Mode can do (inferred), the player returns to paused with the Play key showing, never a frozen frame.
- **Range requests.** S2 streams a large file and needs 206 responses. The probe checks that the Pages preview serves them. S1 and S3 fetch whole clips and do not depend on Range.
- **Heat.** Three full plays in a row. The `seam` and `shuttle` numbers from the third play must match the first within their spread.

### Pass predicates, written before any run

Every playback predicate runs in image mode and in video mode. Thresholds read desktop / phone. Phone means the throttled touch project and the real iPhone 16 in Safari and Chrome. The real iPad Pro is held to the phone thresholds.

| Name | Metric | Probe | Fails at |
|---|---|---|---|
| `stall` | Stalls after the editor opens | `waiting` and `stalled` events, plus engine underruns | any |
| `seam` | Continuity at 1× across transition joins | gap between presented frames from `rVFC`, decoder timestamps or the engine clock, plus mean luminance of each presented frame | a gap over 1.5 frames of the source rate (62.5 ms at 24 fps), or any blank frame |
| `tap-scrub` | A tap's fast scrub | time to the first frame that moves toward the target, distinct frames per second during the scrub, the frame at the end | first frame later than 50 / 80 ms, under 30 / 24 distinct frames per second, any frame held over 100 ms, or not on the target still by the scrub's duration plus 100 ms |
| `drag-scrub` | Live scrub from drag, wheel, reel flick and hover skim | for each input event, the delay until a frame within one video frame of the input position is presented, plus distinct frames per second | p95 delay over 50 / 80 ms, under 30 / 24 distinct frames per second during a steady drag, over 10% `thumb` frames at the slow drag speed, or any blank frame |
| `settle` | Input end to the crisp still | pointer up, scroll idle or the last wheel event, to the still presented | over 100 / 150 ms after `scrub.idleMs` |
| `step` | Arrow key, previous and next, or a page on the wheel | input to the next frame presented, 50 steps | p95 over 50 / 80 ms |
| `shuttle` | Shuttle at 4× | presented frames per second and staleness, both directions | under 24 fps, or a frame older than 100 ms |
| `loupe` | Dragging the loupe on a desktop | dropped frames from `rAF` gaps over a 2 s drag, and the time from showing it on a settled frame to the `zoom` tier in the lens | over 2% dropped, or over 300 ms to the `zoom` tier at 20 Mbps |
| `zoom` | Pinch and pan on touch | dropped frames from `rAF` gaps over a 2 s pinch and pan, and the time from the pinch's end to the `zoom` tier on screen | over 2% dropped on the iPhone and the iPad, over 5% on the throttled touch project, or over 400 ms to the `zoom` tier at 10 Mbps |
| `memory` | After three full plays, 100 scrubs, 20 loupe or zoom sessions | desktop: `JSHeapUsedSize` from CDP plus open `VideoFrame`s. iPhone and iPad: the engine's decoded-byte count, tab reloads, context losses. | desktop: over 400 MB or a growing frame count. iPhone and iPad: over 300 MB, any reload, or any context loss. |
| `ready` | Media in memory | first paint to the last needed byte | desktop at 20 Mbps and 40 ms RTT: every still, the editor chunk and every clip before the outro ends. Phone at 10 Mbps and 100 ms RTT: all thumbs, the device's stage tier, the editor chunk, and clips for rounds 1 to 10 before the outro ends, then no `stall`. |

Playwright drags at two speeds: one frame boundary per 250 ms, and the whole timeline in 1 s. It also sends wheel bursts, hover sweeps, 50 random taps, and on the touch profiles, touch flicks through CDP. In video mode on `test.synthetic`, the frame code in each presented frame confirms that `shown` matches the pixels. On stills, sampled screenshots confirm the same with dHash.

Run each probe 5 times per variant per project and keep the spread with the number. A gap smaller than the spread is a tie, and a tie goes to the variant with less code.

## Motion

### References

- Edgar Wright's quick-cut montages in *Shaun of the Dead* and *Hot Fuzz*. The same action repeats, and each cut gets shorter. Take the beat of the repeated send and image.
- Charles and Ray Eames, *Powers of Ten* (1977). The step ratio stays constant while a counter climbs. Take the steady ratio between intervals and the on-screen round counter.
- Solari split-flap departure boards. Take the round counter that flips through digits instead of fading them.
- ChatGPT and Midjourney image previews, which go from blurred and noisy to sharp, scanning top to bottom. Take the develop effect for each image.
- Ryoji Ikeda, *data.tron* and *test pattern*. Take the overload stutter near rounds 40 to 47, where the images collapse.
- atelier-ui's Stacking Grid, Magnify Trail and Spiral Gallery, and Codrops' Atmospheric Depth Gallery, Leo's four references for the outro.
- The loupe in Preview and Aperture: a lens that appears where you ask, stays where you leave it, and reads as glass with very little ornament.
- Photos' pinch and double-tap zoom on a playing video.

### Typed prompt

- SplitText splits the prompt into characters with `aria: "auto"`. Every character starts at `visibility: hidden`, so the composer holds the prompt's final size from the first frame.
- A GSAP timeline reveals one character per tick at `intro.typeCps`, with each gap jittered by up to `intro.typeJitter` from a seeded generator and lengthened by `intro.typePunctMs` after punctuation. The rhythm reads as typing, never as a metronome.
- The caret is a `::after` on the last revealed character, drawn in `intro.caretStyle` and blinking at `intro.caretMs`, so the DOM never moves while typing. With `delight.typing` off, each prompt appears whole and Send breathes at once.
- Send starts breathing when the last character lands. Auto rounds type at twice the speed through `intro.autoTypeUntil`, and their prompts appear whole after that, because the ramp is faster than typing.

### Default speed ramp, tunable in Theatre.js

The Theatre sequence for the intro uses round number as its time axis, from 0 to 50, and keyframes `intervalMs` and `revealMs` per round. Leo shapes the curve in the studio under `pnpm dev`, exports `theatre-state.json`, and the build ships it.

- Rounds 3 to 6: the interval eases from 900 ms to 500 ms. The auto-tap press on Send stays visible.
- Rounds 7 to 40: the interval eases toward 200 ms, the floor in IN12. Reveals overlap the next send, and the thread scrolls like a reel.
- Rounds 41 to 47: the interval holds near 200 ms with a stutter that only lengthens gaps, never shortens them below the floor.
- Rounds 48 to 50: the interval slows through 300, 700 and 1200 ms so frame 50 lands with weight.
- About 600 ms hold, then the outro.

Each reveal waits on `img.decode()`, which decodes off the main thread, so a slow network slows the ramp instead of showing a half-loaded image, and GSAP's main-thread ticks stay free. The reveal starts from the `thumb` tier under IN5's static blur, which loads first and is tiny, and the sharp `mid` tier is uncovered over it. The Theatre editor clamps `intervalMs` to `intro.minIntervalMs`, so no curve Leo draws can break the flash ceiling.

### Outro variants

All seven run in one outro layer, `src/motion/outro/layer.ts`: a full-screen three.js canvas with 50 planes textured from the `mid` bitmaps the chat already decoded, so the outro needs no new bytes. At round 50 the layer reads each chat image's rectangle, puts a plane exactly over it, and the DOM chat hides beneath. The editor renders underneath at opacity 0 in its final layout, and the layer reads each target: every timeline tile and the stage image. Each variant is a function from those rectangles and its parameters to a GSAP timeline that moves the planes in 3D, sets their opacity, and sets a blur uniform that samples a lower mipmap, which keeps the blur cheap on a phone. On the last frame every plane sits exactly over its target, the editor turns visible, and the layer disposes in the same frame, so the handoff has no cut. With the page-wheel timeline there are no tiles, so the planes end stacked behind frame 01 on the stage (OT3). Variant ids live in one `Record<OutroVariant, VariantFn>`, so adding an id without a variant fails to compile.

| Id | Inspired by | What happens | Parameters (`outro.<id>.*`) |
|---|---|---|---|
| `stack-grid` | atelier-ui Stacking Grid | The 50 images gather into a vertical stack, spread into a loose grid with seeded scatter and tilt, then gather into a cluster at the centre. The cluster breathes like Send until a tap, and the tap deals the images into the timeline and frame 01 onto the stage. | `columns` 8, `scatter` 20%, `rotation` 10°, `seed` 1, `gridMs` 900, `clusterMs` 700, `dealMs` 1100, `spread` 600 ms, `spreadEase` `power2.out` |
| `magnify-trail` | atelier-ui Magnify Trail | The vertical stack tips into an overlapping row that slides into the timeline. Each image swells as it passes the centre, rising as it comes in and tilting one way, then the other as it leaves, and settles at tile size. | `magnify` 1.7, `slant` 0.3, `tilt` 45°, `ms` 1800 |
| `spiral` | atelier-ui Spiral Gallery | The stack wraps onto a spiral tube, turns, speeds up, and unwinds into the horizontal timeline, with a lens blur toward the edges while it spins. | `radius` 5, `turnAngle` 46°, `turns` 1.5, `lensBlur` 0.4, `ms` 2200 |
| `depth` | Codrops Atmospheric Depth Gallery | The images spread along the depth axis. The camera pulls back through them while each one fades and blurs with its distance from focus, and the background tints with each image's palette as it passes. Then the planes fly forward into the timeline. | `planeGap` 5, `blurMax` 0.6, `pullMs` 1400, `landMs` 900, `spread` 500 ms, `spreadEase` `power2.out` |
| `contact-sheet` | A darkroom contact sheet | The images snap into a 35 mm contact sheet, ten to a row on black film with frame numbers in the rebate. A grease-pencil circle draws round frame 01, then the rows slide end to end into one strip that becomes the timeline while frame 01 lifts onto the stage. | `rowLen` 10, `sheetMs` 600, `pencilMs` 500, `slideMs` 1200, `spread` 400 ms, `spreadEase` `power1.in` |
| `mahjong` | A mahjong table | The images flip face down into tiles, close to the shape of a mahjong tile at 56:75, swirl in a seeded shuffle, and line up into a wall that becomes the timeline. Frame 01 flips face up onto the stage. | `seed` 7, `shuffleMs` 1000, `swirl` 0.6, `flipMs` 400, `spread` 700 ms, `spreadEase` `power2.out` |
| `crt-off` | An old television switching off | The chat collapses into a bright horizontal line, the line breaks into 50 glowing points along the timeline, and each point opens into its tile. Frame 01 blooms from the centre into the stage. | `collapseMs` 300, `glow` 1.2, `openMs` 700, `spread` 500 ms, `spreadEase` `power3.out` |

### Loupe and zoom motion

- The loupe scales from nothing to full size in `loupe.inMs` with `back.out(loupe.overshoot)`, from its centre, and scales out in `loupe.outMs` with no overshoot. A note's loupe uses the same motion once the fast scrub lands.
- Moving the loupe by a click on the image glides it there over 160 ms with `--ease-settle`. A drag follows the pointer with no easing.
- A double tap animates `View2D` over `zoom.animMs` with `zoom.ease`. A pinch or pan follows the fingers 1:1 with no easing. On release the pan coasts on ZM9's deceleration from the finger's velocity, and anything past a limit springs back on ZM4's curve, seeded with the same velocity so the hand-off has no jolt.

### Scrub motion

- A tap tweens the playhead with GSAP over `scrubDuration`, eased by `scrub.tapEase`, so the scrub leaves and lands softly and races in between. On the reel the same tween drives the scroll. The engine presents the best frame it has for each tweened time.
- A drag, wheel, flick or skim follows the input with no easing, the way Final Cut's skimmer and iMovie's timeline do. The reel's momentum is the platform's own. When the input stops, a short settle lands on the nearest frame.

### Rules for all motion

- One element, one engine, per the Decisions section.
- Every duration, ease and distance comes from the settings registry or from Theatre's state, never from a literal in a component.
- Kit parts keep the kit's eases. The loupe and the delight effects Leo turns on are the only overshoots.
- Reduced motion follows the Reduced motion section.
- Animate only transform, opacity, `clip-path`, visibility and shader uniforms. Never animate layout properties, `box-shadow` or a CSS `filter`. The vendored kit's own press and focus transitions stay as shipped, and pr-18's motion review lists any that cost a repaint per frame. A CSS blur is static and at most 20 px, and any blur that moves is a shader uniform.
- Wherever several elements move together, give each a role: one leads, the ones it carries follow, decoration trails, and the rest stay still. A uniform stagger is never the answer (OT7).
- Every sequence survives interruption (AX5). Skip, Esc, a tap or a new gesture retargets from the current state, and nothing is left half shown.
- No automatic motion runs longer than 5 s without a way to stop it. The intro and outro have "Skip intro" (IN10), and playback has Play and Pause.
- CSS exit motion on ui-sdk popups uses `data-ending-style`, so the `Drawer` waits for it before it hides. ui-sdk cannot see a GSAP tween, so a GSAP exit, such as About's, runs on a controlled `open` that turns false when the tween ends.

## Testing

Every PR is test first. Its first commit adds the failing unit or Playwright spec, and the next commits make it pass. Playwright arrives in pr-01, and every later PR adds specs to the same suite, so the full suite runs on every push.

### Playwright projects

Five device projects, each run in both media modes, give 10 projects. The `media` option picks the view: `image` loads `?v=hk.nano-banana-pro` and `video` loads `?v=test.synthetic`. Until pr-19 the HK view is in image mode. After it, the HK view is in video mode, and the image-mode projects run on `test.stills`, the same content with `V_Mode: "image"`, so image mode keeps its coverage.

| Project | Profile | Engine | Viewport | Purpose |
|---|---|---|---|---|
| `desktop-chromium` | Desktop Chrome | Chromium | 1440 × 900 | function, perf |
| `desktop-webkit` | Desktop Safari | WebKit | 1440 × 900 | function, perf |
| `desktop-firefox` | Desktop Firefox | Firefox | 1440 × 900 | function |
| `iphone-16` | iPhone 16 | WebKit, touch | 393 × 659, 3× | phone layout and touch |
| `ipad-pro-11` | iPad Pro 11, Leo's iPad Pro 11-inch (2nd generation) | WebKit, touch | 834 × 1194, 2×, until pr-04 pins Leo's Safari viewport | tablet layout and touch |

A sixth project, `touch-throttled`, runs Chromium at the iPhone 16's viewport with touch, the 4× CPU throttle and the 10 Mbps, 100 ms network. It runs `@perf` and the CDP pinch spec only.

Layout specs also run each touch profile in landscape (iPhone 16 at 734 × 343, iPad Pro 11 at 1194 × 834) and the desktop at 1024 × 768 and 1920 × 1080.

The touch projects take `devices["iPhone 16"]` and `devices["iPad Pro 11"]` from `@playwright/test`, pinned at exactly 1.66.0 so the profiles never move under the tests. The iPhone profile reports the area left under Safari's toolbars, 393 × 659 of a 393 × 852 screen. The iPad profile reports the whole 834 × 1194 screen, which matches Leo's iPad Pro 11-inch (2nd generation) but leaves out Safari's toolbars. Leo's first probe run records `innerWidth` and `innerHeight` in both orientations, and pr-04 pins those as the `ipad-pro-11` viewports in `e2e/devices.ts`.

### What keeps it deterministic

- Committed settings defaults, no developer mode, and no `localStorage` unless a spec opens `?devmode=true` through the `settings()` fixture.
- `page.clock` for UI motion timings (typing, tweens, settles, the loupe's scale-in, the outro, image-mode playback), and seeded generators for typing jitter, the stack grid and the mahjong shuffle. Video playback runs in real time, so its checks compare the engine's reported time with the page's elapsed time.
- Expected values computed from the registry and from the manifest's timeline, so specs survive retuning and re-timing.
- Frame codes in synthetic clips and dHash on stills, so a check reads the pixels on screen instead of trusting the engine's report.
- Gestures by engine. Every touch project dispatches two-pointer `PointerEvent` sequences for pinches, which is what the stage listens to, and `touch-throttled` also sends a real two-finger pinch through CDP. Synthetic events never trigger the browser's own page zoom, so every project asserts the computed `touch-action` of every region and the exact viewport meta, and the claim that the UI cannot be zoomed is proven on the real iPad Pro and iPhone 16 with the probe's zoom page, where `visualViewport.scale` must stay 1.
- Audio by graph, not by ear. The audio module reports each cue's gain, the master gain and the analyser's band levels. Chromium launches with `--autoplay-policy=no-user-gesture-required`, and every project checks the reported graph.
- `prefers-reduced-motion` emulated in a second pass of the motion specs.
- Delight toggles at their committed defaults. Each toggle's own specs, tagged `@delight`, also run with it flipped through the `settings()` fixture.

### Interruption checks

Specs tagged `@interrupt` hit every animated piece of UI chrome with a new input mid-motion and assert AX5: the end state matches the last input, nothing is left part-way in opacity, scale, `inert` or focus, focus lands where the last input puts it, and the console stays clean. Each PR that adds chrome adds its cases.

- **Reverse mid-motion.** Close About, the drawer or the Vaul sheet, the dev mode pane and the loupe halfway through opening, and reopen them halfway through closing.
- **Rapid toggles.** Five presses in one second on the loupe key, mute, the developer mode key, the Notes and Stats tabs, and a stat row's boxes.
- **Esc halfway** through the loupe's scale-in, a note's loupe, About, and the drawer or the Vaul sheet.
- **Click through** a closing overlay to the control beneath it, which must take the click.
- **Cross inputs.** Play during the loupe's scale-in or a note's fast scrub, a second note tapped while the first one's scrub runs, a step during a tap's scrub, a skim that starts during a settle.
- **Touch.** A second finger lands during a one-finger pan, one of two fingers lifts mid-pinch, and a double tap lands during the rubber band's spring back.
- **Delight.** Reverse About's morph halfway each way, close About mid-scramble, drag the Vaul sheet between its snap points and tap a note mid-snap, press the tabs five times in a second with the highlight on, and move the pointer in and out of the stage while the "+" label eases.
- **Intro and outro.** "Skip intro" or Esc during typing, during a reveal, during the fast rounds and in the middle of each outro variant. Each lands on the editor at frame 01 with every outro plane disposed.

### Flash check

`scripts/flash-check.ts` proves IN11. Playwright drives the intro with `page.clock` and captures 30 frames per second of page time from first paint through the outro's hand-off, once per outro variant, at 1440 × 900 and at the iPhone 16 viewport, with and without reduced motion.

- Each pixel's relative luminance comes from WCAG's sRGB formula. A pixel makes a transition when its luminance moves by 0.1 or more and the darker side is below 0.80.
- A field is any 341 × 256 CSS px window, slid by a quarter of its size. The field makes a transition when pixels moving the same way in the same capture cover more than 25% of it. A flash is a pair of opposite field transitions.
- Red flashes follow WCAG's saturated red rule: R / (R + G + B) of at least 0.8, and a change of more than 20 in (R - G - B) × 320.
- The check fails when any field has more than 3 flashes, or more than 3 red flashes, in any one second. It writes the worst second per field and run to `test-results/flash/` for the PR.

### Tags and CI

Specs are tagged `@smoke`, `@layout`, `@kit`, `@play`, `@scrub`, `@skim`, `@reel`, `@pagewheel`, `@step`, `@shuttle`, `@notes`, `@stats`, `@overlay`, `@loupe`, `@hover`, `@zoom`, `@devmode`, `@annotate`, `@intro`, `@outro`, `@audio`, `@about`, `@tags`, `@settings`, `@a11y`, `@interrupt`, `@delight`, `@flash` and `@perf`. CI runs `pnpm check` on every push: `tsc -b`, Vitest, and every tag except `@perf` and `@flash` in all 10 projects, sharded. `@perf` runs on `desktop-chromium`, `desktop-webkit` and `touch-throttled` in both modes and uploads the numbers as an artifact. `@flash` runs on `desktop-chromium` and `iphone-16` in image mode, because the intro and outro are the same in both modes, and uploads its report. Each PR attaches `@layout` screenshots from every profile, so Leo can compare the iPad layouts with his own iPad.

## Delivery

### Landing order

The repo goes from stills only to a static site ready for its public launch in 22 merged PRs. Nothing waits on Kling except pr-19, and nothing waits on Leo's audio files except pr-20. Each lands whenever its files arrive. Interaction PRs wait for Leo's review before merge: 03, 04, 05, 06, 08, 09, 10, 11, 12, 13, 14, 15, 16 and 17.

```text
pr-01-foundation         after Leo's go-ahead, given 14 Dec 2026
pr-02-media              after pr-01
pr-03-layout             after pr-02        renders the real tiers from both manifests, in the kit
pr-04-playback           after pr-03
pr-05-scrub              after pr-04
pr-06-transport          after pr-05        04 to 07 share the engine and the transport keys, so they serialize
pr-07-video-strategy     after pr-06        needs every input path to measure
pr-08-panel              after pr-05        parallel with 06 and 07
pr-09-loupe              after pr-04        parallel with 05 to 08
pr-10-touch-zoom         after pr-09        shares the stage passes, View2D and the zoom tier loader
pr-11-annotate           after pr-08, pr-09 needs the inspector and the loupe
pr-12-intro              after pr-04        parallel with 05 to 11; based on pr-04 so pr-13 stacks on it
pr-13-intro-auto         after pr-12        pr-12 carries pr-04's prefetch queue
pr-14-outro-variants     after pr-13
pr-15-audio              after pr-08        needs onTransport and the noise measure
pr-16-about              after pr-03        parallel with anything after 03
pr-17-tags               after pr-08
pr-18-polish             after pr-01 to pr-17
pr-19-kling              after pr-07, leo-kling-all          before or after pr-18
pr-20-audio-files        after pr-15, leo-ambient-audio      before or after pr-18
pr-21-notes              after pr-11, leo-notes
pr-22-launch-prep        after pr-18                          before the production deploy
```

Merged into one PR, and why:

- **pr-01** holds the plan doc, the scaffold, the data model, the settings registry, the developer mode shell, the vendored kit and the icon pipeline. None of them shows much on its own. Together they give Leo the pane to try.
- **pr-02** holds the still tiers and every clip tool. They are scripts with low risk and two visible outputs, the contact sheet and the clip pages.
- **pr-04** holds the engine with play and pause. An engine with no control has nothing to review.
- **pr-06** holds step, shuttle and the page wheel. They share the hold gesture, and the page wheel is the other way to drive the same keys.
- **pr-07** holds the playback bakeoff and its winner. The prototype becomes production code in the same PR instead of a throwaway branch.
- **pr-08** holds Notes and Stats. They share the inspector, the tabs, the drawer and the overlay layer.
- **pr-09** holds the loupe and the hover cue. Both are passes on the stage for fine pointers, and the cue turns off while the loupe shows.
- **pr-13** holds the auto rounds and the outro layer with its first variant. They are one continuous sequence that Leo judges as a whole.

Previews and live checks run on `pnpm preview` locally, in CI, and on Pages branch previews at `https://<branch>.<project>.pages.dev`. Each PR body lists its exact preview URLs. Deploying to production waits for Leo's go.

### Build schedule

The first 11 PRs are the first half of the build in dependency order. Their workers open them as one stack, and Leo reviews all 11 in one sitting the next HKT morning (leo-review-first-half). Agents open PRs and never merge them. Leo merges.

| Order | PR | Base branch | Starts once | Runs beside | Worker model |
|---|---|---|---|---|---|
| 1 | pr-01-foundation | `main` | the go-ahead | none | claude-opus-5-5-xhigh |
| 2 | pr-02-media | pr-01's branch | pr-01 is open with `pnpm check` green | vision-draft | claude-opus-5-5-high |
| 3 | pr-03-layout | pr-02's branch | pr-02 is open and green | vision-draft | claude-opus-5-5-xhigh |
| 4 | pr-04-playback | pr-03's branch | pr-03 is open and green | pr-16 | claude-opus-5-5-xhigh |
| 5 | pr-16-about | pr-03's branch | pr-03 is open and green | pr-04, then pr-05, pr-09 and pr-12 | claude-opus-5-5-xhigh |
| 6 | pr-05-scrub | pr-04's branch | pr-04 is open and green | pr-09, pr-12, pr-16 | claude-opus-5-5-xhigh |
| 7 | pr-09-loupe | pr-04's branch | pr-04 is open and green | pr-05, pr-12, pr-16, then pr-06, pr-08, pr-13 | claude-opus-5-5-xhigh |
| 8 | pr-12-intro | pr-04's branch | pr-04 is open and green | pr-05, pr-09, pr-16 | claude-opus-5-5-xhigh |
| 9 | pr-06-transport | pr-05's branch | pr-05 is open and green | pr-08, pr-09, pr-13 | claude-opus-5-5-xhigh |
| 10 | pr-08-panel | pr-05's branch | pr-05 is open and green | pr-06, pr-09, pr-13 | claude-opus-5-5-xhigh |
| 11 | pr-13-intro-auto | pr-12's branch | pr-12 is open and green | pr-06, pr-08, pr-09 | claude-opus-5-5-xhigh |

- **Why these 11.** Counted by each PR's longest chain of dependencies, pr-01 to pr-05, pr-09, pr-12 and pr-16 fill the first five levels. The sixth level holds pr-06, pr-08, pr-10 and pr-13, and three of them fit. pr-06 opens the bakeoff in pr-07, pr-08 opens pr-11, pr-15 and pr-17, and pr-13 lets Leo watch the whole intro land in the editor. pr-10 leads the second half.
- **Parallel after pr-01.** One job only: vision-draft (gemini-4-neon-xhigh) beside pr-02, because it needs nothing but pr-01's `frames.json` and `stats.json`. Every numbered PR after pr-02 builds on its tiers through pr-03, so pr-01 to pr-04 are the critical path. Parallel work opens at pr-03 (pr-04 and pr-16), is widest at pr-04 (pr-05, pr-09 and pr-12, with pr-16 still running), and stays at three or four workers through pr-06, pr-08 and pr-13.
- **One base each.** A PR's base is the branch of the PR it builds on. pr-13 needs pr-12 and pr-04, so pr-12 stacks on pr-04 and pr-13 on pr-12. Siblings on one base (pr-04 and pr-16; pr-05, pr-09 and pr-12; pr-06 and pr-08) add files rather than edit shared lists, because the transport, the stage overlays and the keymap collect one file per part ([Directory layout](#directory-layout-the-prs-create)). Where two siblings still touch one file, the one merged second rebases.
- **Previews.** leo-pages-connect comes right after pr-01 is pushed, so every branch gets a preview build. If Pages is connected later, each worker pushes its branch once more, so every preview URL exists before the review.
- **Checks before the review.** verify-each-pr (claude-opus-5-5-high) reruns each PR's unit, live and perf boxes on its head once the stack is open, and records the numbers in each PR body.
- **How Leo merges the stack.** Bottom-up in the Order column, each with "Create a merge commit". Before the first merge he turns on "Automatically delete head branches" in the repo settings, which is off today. GitHub then retargets every PR whose base was the merged branch to `main`. Without it, merging a child whose base is still its parent's branch would land the child in that branch, not `main`, so its worker retargets it to `main` first. Squash and rebase merges rewrite the parent's commits, so every child would replay them and conflict, and the stack uses neither. When Leo asks for changes on a parent, its worker pushes the fix and each worker above it rebases onto the new head.
- **Second half.** pr-07, pr-10, pr-11, pr-14, pr-15, pr-17, pr-18 and pr-22 start from `main` once Leo has merged what they depend on, each with the model in its todo. pr-19, pr-20 and pr-21 also wait on Leo's clips, loops and notes.

### Skills for PR workers

Eight agent skills are chosen for this build, and they are installed in Leo's personal skills for every agent: `web-design-guidelines`, `gestures`, `apple-design`, `choreograph`, `prototype`, `interrupt-ui`, `animation-performance` and `review-animations`. The installed copies match the unmodified copies with their upstream `LICENSE` files in the Project store under `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/skills/` (compared on 14 Dec 2026), and `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/skills/README.md` keeps their sources and the override list.

- **Leo's spec wins.** Where a skill disagrees with a point on the README's override list, the point applies. Where it disagrees with this plan on something the list does not cover, the plan applies and the PR body notes the difference. This holds whether a skill loads because a PR box names it or because it triggers on its own from its description.
- **Leo's own requests win too.** Override 4 says never to install Vaul or Motion. Leo asked for Vaul, so it is installed behind `delight.vaul`. Motion stays uninstalled, and Motion code in a skill or a delight source is an idea to rebuild on GSAP.
- **The PR boxes are the load list.** A box's "Skills" line names the files, inside each installed skill's folder, that the worker reads in full before starting. Where the README's "Load in" column names a PR by topic or number, the box for that topic wins: the loupe is pr-09, stage zoom is pr-10, the dev-mode PR is pr-11, the timeline against pagination is pr-06, the intro is pr-12, the auto rounds and outro are pr-13 and pr-14, About is pr-16, and the whole-site pass is pr-18.
- Nothing skill-related goes into the repo: no `npx skills add`, and nothing under `.agents/`, `.claude/` or `.cursor/`.
- The `web-design-guidelines` pass reviews the PR's own diff read-only and lists findings as `file:line` in the PR body. pr-11 reviews all of `src/dev/`, and pr-18 all of `src/`.
- The variant switches named in the `prototype` method are `outro.variant` and `timeline.kind` in the pane, plus `?outro=<id>` and `?timeline=<kind>`, which apply only with `?devmode=true`. Its picker pill is not built.

| Skill | Files | PRs |
|---|---|---|
| web-design-guidelines | `web-design-guidelines/SKILL.md`, `web-design-guidelines/references/command.md` | pr-03, pr-09, pr-10, pr-11, pr-18 |
| gestures | `gestures/SKILL.md` | pr-06, pr-09, pr-10 |
| apple-design | `apple-design/SKILL.md` | pr-09, pr-10, pr-18 |
| choreograph | `choreograph/SKILL.md`, `choreograph/RECIPES.md` | pr-11, pr-12, pr-13, pr-14, pr-16 |
| prototype, method only | `prototype/SKILL.md` | pr-06, pr-13, pr-14 |
| interrupt-ui | `interrupt-ui/SKILL.md` | pr-08, pr-09, pr-11, pr-16, pr-18 |
| animation-performance | `animation-performance/SKILL.md` | pr-08, pr-12, pr-13, pr-14, pr-18 |
| review-animations | `review-animations/SKILL.md`, `review-animations/STANDARDS.md` | pr-18 |

### Directory layout the PRs create

```text
src/model/          types, parsers, anchors, timeline math, tally, series, boxes. Pure, no DOM.
src/settings/       registry.ts, defaults.json, store, settings file parser
src/kit/            spec-01, vendored by scripts/vendor.ts, with LICENSE, VENDOR.md and the icon adapter
src/vendor/         prompt-kit parts and Magic UI's blur, vendored by scripts/vendor.ts, a folder per source with its LICENSE and VENDOR.md, plus cn.ts
src/engine/         player reducer, clock, loader, decode window, video/ sources. No React.
src/engine/stage/   three.js stage: base plane, hover cue pass, loupe pass, View2D uniforms
src/app/            React shell: App, which lazy-loads Editor, then TopBar, Stage, timeline/, inspector/, intro/, About, keymap, icons/
src/app/transport/  the transport row, one file per slot, each exporting its group and order
src/app/stage/      stage overlays, one file per overlay: boxes, the loupe and its readout, the + label
src/app/keys/       key bindings, one file per feature, collected by keymap.ts
src/app/delight/    the other GSAP rebuilds of delight parts, one file per effect with its source's MIT notice, and the Vaul sheet
src/audio/          AudioContext graph, cue scheduler, synthesized stand-in, analyser
src/dev/            developer mode: flag, key, Stats.js panels, pane, analysis panel, contact sheet and clip pages
src/motion/         GSAP helpers, Theatre project, theatre-state.json
src/motion/outro/   layer.ts and one file per variant
src/styles/         global.css (layer order, scoped resets), tailwind.css, gemini.css (the intro's tokens), layout.css
content/            registry.json, and per view: view, frames, notes, stats, tags, measures, audio
analysis/           measure.py and yolo/, offline Python, never shipped
vite-plugins/       dev-write.ts, under pnpm dev only
scripts/            vendor (one source file each in scripts/vendor/), fetch-icons, build-derivatives, contact-sheet, make-synthetic-clips, encode-clips,
                    verify-media, measure-seams, encode-audio, settings-import, notes-import, flash-check
e2e/                Playwright specs, fixtures, probes, and manual scripts
public/probe/       the device probe page, with its zoom page
public/fonts/       the IBM Plex Mono and Google Sans Flex subsets, self-hosted
docs/               playback-bakeoff.md
```

Each PR box lists Depends, Files, Change, Result, Unit, Live, Perf, the skills it loads, and what Leo validates. Live boxes run in all 10 projects unless they say otherwise. Before each merge, verify-each-pr reruns the PR's unit, live and perf boxes on its head and records the numbers in the PR body.

### pr-01-foundation

- [ ] Depends on Leo's go-ahead, given 14 Dec 2026.
- [ ] Files: `planning/hk-maxxing-plan-2026-12.md` (replaced with this plan), `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/app/{App,Editor}.tsx`, `src/styles/{global,tailwind}.css`, `vitest.config.ts`, `playwright.config.ts`, `e2e/{fixtures,smoke.spec,settings.spec,devmode.spec}.ts`, `wrangler.toml`, `public/_headers`, `public/fonts/`, `.github/workflows/ci.yml`, `AGENTS.md`, `.gitignore`, `src/model/**`, `content/registry.json`, `content/hk.nano-banana-pro/{view,frames,notes,stats,tags,measures}.json`, `src/settings/**`, `src/dev/{flag,DevKey,StatsPanels,Pane}.ts*`, `vite-plugins/dev-write.ts`, `src/kit/**`, `src/vendor/cn.ts`, `scripts/{vendor,fetch-icons,settings-import}.ts`, `scripts/vendor/spec-01.json`, `src/app/icons/**`, `e2e/devices.ts`.
- [ ] Change:
  - Vite + React 19 + TS strict. Vitest with jsdom and Testing Library. Playwright pinned at exactly 1.66.0, with the 5 device projects in both media modes (the touch ones from its `iPhone 16` and `iPad Pro 11` profiles, in `e2e/devices.ts`), `touch-throttled`, and the `media` and `settings()` fixtures. `index.html` sets the viewport meta to exactly `width=device-width, initial-scale=1, viewport-fit=cover`.
  - Install `@ui-sdk/react@0.1.0-beta.25` and `@ui-sdk/core` (with `@import "@ui-sdk/core/layer.css"` at the top of `global.css`), `gsap`, `@gsap/react`, `three`, `valibot`, `@theatre/core@0.7.2`, `@theatre/studio@0.7.2` as a dev-only dependency, `tweakpane`, `@tweakpane/plugin-essentials`, `stats.js`, `clsx`, and `tailwindcss` with `@tailwindcss/vite` 4.3.5. `global.css` imports ui-sdk's layer, then Tailwind's `theme` and `utilities` layers with no preflight, defines the `dark` variant on `data-scheme`, and holds the reset scoped to `[data-skin="gemini"]`. `wrangler.toml` sets `pages_build_output_dir = "dist"`. CI runs `pnpm check`. `AGENTS.md` points agents at `node_modules/@ui-sdk/react/docs/llms.txt`.
  - The types and parsers in the Data shapes section, the pure functions, and the reducers (`PlayerState`, `Skim`, `Phase`, `HoldGesture`, `Loupe`, `Inspect`) without effects. `frames.json` holds each round's prompt, `notes.json` the 10 placeholder notes, and `stats.json` the seed label list with fixture events.
  - The settings registry with every decision-register row, `defaults.json`, the store and the settings file parser.
  - The developer mode shell: `?devmode=true` shows the `code` key, which opens Stats.js with the DEC and DROP panels (zero until the engine lands) and the lazy pane, collapsible at the side or in a `Drawer` on phones, with Copy, Download, Import, Reset and "Save as defaults" through `dev-write.ts`.
  - `scripts/vendor.ts` reads `scripts/vendor/spec-01.json` and copies the kit items at commit `b8f91b6646d9280d9de8e0f5b2c6453cb4f237cb`, replaces `icon.tsx` with the Material Symbols adapter, and swaps the Google Fonts import for the self-hosted IBM Plex Mono subset. Later PRs add one source file each. `fetch-icons` and the `Icon` component cover the icons listed under Targets and icons.
  - `App.tsx` is a small shell that lazy-loads `Editor.tsx`, so ui-sdk, the kit and its CSS stay out of the first chunk from this PR on, and the size check measures what the intro will carry. The fonts are self-hosted: the IBM Plex Mono subset for the editor and the Google Sans Flex Latin woff2 for the intro (IN14).
- [ ] Result: the preview shows a light kit page titled "HK-Maxxing" with a row of the icons in 40 × 40 kit buttons. With `?devmode=true` the `code` key opens Stats.js and the pane, in a drawer on phones.
- [ ] Unit: expected values come from the requirements, not from the code.
  - Timeline: `msOf` of `R50` is 147000 for HK. On a fixture where transition 4 is re-timed to 5 s, `R07` still resolves to the start of frame 7, and every later frame moves by 2 s. `nearestFrame` ties go forward. `parseAnchor(formatAnchor(a))` returns `a`. `scrubDuration` with the defaults is 210 ms for one frame and 690 ms for 49. `tally` at `R03` counts rounds 1 to 3 only, and `frameNumber` gives "07" anywhere from `R07` up to `R08`.
  - Fixtures cover a 5-frame landscape view with mixed durations, so nothing assumes 50 frames, 3 s or portrait.
  - The parser rejects a video-mode view with a missing clip, a `T_Ms` that disagrees with its clip, a stat anchored between frames, an anchor past the last round, an `Area` with `r` of 0, and a measure with the wrong number of values.
  - `HoldGesture` turns a press one ms shorter than `hold.ms` into a step and one ms longer into a shuttle. A tap during play settles with `resume: true`. `SKIP` from any intro or outro step lands in `editor` at 0, once.
  - Settings: every key has an in-range default. Export then import returns the same values. Import rejects an unknown key, a wrong type and an out-of-range value, each with a message naming the key.
  - Every name in `icons.json` has a committed SVG, and the kit adapter throws on an unmapped kit name.
- [ ] Live: `pnpm check` is green. `@smoke` finds the title, no horizontal overflow at every profile, and the exact viewport meta. `@settings` uses the `settings()` fixture to change a value, export, reset, import the export, and see the value back. `@devmode` checks that without the flag there is no key, no dev chunk is requested, and a saved value is ignored, and that with it the key opens Stats.js and the pane and the pane collapses.
- [ ] Perf: initial JS gzip size from `pnpm size`. three.js, Tweakpane, Stats.js, Theatre (core and studio), ui-sdk, the kit and its CSS stay out of the initial chunk. It fails if the initial chunk exceeds 120 KB gzip. React with ReactDOM takes 68.8 KB of that and GSAP with SplitText 30.9 KB, which leaves about 20 KB for the parsers, the shell and the intro.
- [ ] Leo validates. Open the preview with `?devmode=true` on the Mac and on the iPhone in Safari. Look at whether the pane's groups and labels make sense, whether the icons match the weight and size he wants, and how the kit buttons look. Try Copy on the iPhone, change a value, paste it back through Import, and try importing a file with a typo. Useful feedback: group names and order, any decision he wants exposed that is missing, and whether the pane is usable on the phone.

### leo-pages-connect

- [ ] Leo connects the Pages project to the repo after pr-01 is pushed, with the production branch set to `production`. Each pushed branch, `main` included, then gets a preview URL, which every later "Leo validates" box uses. Nothing deploys to production.

### pr-02-media

- [ ] Depends on pr-01.
- [ ] Files: `scripts/{build-derivatives,contact-sheet,make-synthetic-clips,encode-clips,verify-media,measure-seams}.ts`, `content/test.synthetic/view.json`, `src/dev/{ContactSheet,Clips}.tsx`, `package.json` scripts, `.gitignore`.
- [ ] Change: build `thumb`, `mid`, `full` and `zoom` into `public/media/<ViewKey>/frames/` and write the manifests and `registry.json` as `prebuild`. Make the synthetic clips and encode them with `--gop`, `--reverse` and `--layout clips|stitched|chunks`. `measure-seams` writes `out/seams.csv` with three SSIM scores per boundary: clip end against the still, the still against the next clip's start, and clip end against the next clip's start. Dev and preview builds serve `/dev/contact-sheet/` and `/dev/clips/`.
- [ ] Result: the registry lists `hk.nano-banana-pro` in image mode and `test.synthetic` in video mode, and both manifests parse.
- [ ] Unit: the derivatives script turns 2 fixture JPEGs, one 896 wide and one 1792 wide, into 1008 × 1350 `mid`, 1344 × 1800 `full` and a `zoom` at each native size, with no metadata. `verify-media` rejects a fixture set with a missing clip, a clip whose frame count disagrees with `T_Ms`, a swapped pair, and a clip at a different size, and accepts a good set.
- [ ] Live: `pnpm media:stills && pnpm media:verify` gives 50 files per tier at the exact sizes, with `F_NatW` matching the native widths. `pnpm media:synthetic && pnpm media:verify-clips` passes. `pnpm media:seams` on synthetic clips scores 1.0 at every boundary, because they start and end on the stills. `@smoke` loads both views by `?v=`.
- [ ] Perf: total bytes per tier and per keyframe interval, printed. It fails if `full` exceeds 45 MB, `mid` exceeds 28 MB, `thumb` exceeds 1.5 MB, or any one `zoom` frame exceeds 3 MB. Build time on Pages is recorded. If it passes 10 minutes, synthetic clips are cached by source hash between builds.
- [ ] Leo validates. Open `/dev/contact-sheet/` on the Mac and pick the `full` and `zoom` qualities that keep the dither and neon grain. Open `/dev/clips/` and watch three synthetic clips. They are a stand-in, judged only on whether they move and grain enough to stress playback the way a Kling morph would. Useful feedback: the two quality picks, and anything about the real Kling motion that the stand-in misses.

### pr-03-layout

- [ ] Depends on pr-02. It renders stills through a stub that implements the `Player` interface until pr-04 lands.
- [ ] Files: `src/app/{Editor,TopBar,Stage}.tsx`, `src/app/transport/{Transport,Lcd,Meter,StepKeys,PlayKey,MuteKey,LoupeKey,DevKey,AboutKey}.tsx`, `src/app/stage/`, `src/app/keymap.ts`, `src/app/timeline/{Timeline,Strip,Reel}.tsx`, `src/app/inspector/{Inspector,PhoneCard,ListDrawer}.tsx`, `src/app/useLayoutClass.ts`, `src/styles/layout.css`, `e2e/{layout,kit}.spec.ts`.
- [ ] Change: the phone, tablet, desktop and short layouts inside the `<Hardware>` root. The stage in a `Display` at the view's ratio, the LCD with the frame digits and the timecode, a flat `BarGraph`, and the transport `ButtonGroup` with disabled previous, play and next, mute, and the loupe and developer mode slots. The look (LK rows), with LK9's editor scheme and `theme-color`, LK10's tap highlight and text size adjust, and LK11's tabular figures. The layout class from the registry, the strip and the reel (TL1 to TL4, static), and kit `Tabs` for the inspector, at the bottom on phones and at the top wider, with empty Notes and Stats bodies, the phone card slot and the drawer. The stage is a `<figure>` with its hidden caption. The transport, the stage overlays and the keymap collect their parts with Vite's `import.meta.glob` over `src/app/transport/`, `src/app/stage/` and `src/app/keys/`, each file exporting its slot and order, so PRs that run side by side add files instead of editing one list. Only the skin files the used parts need are imported.
- [ ] Result: the editor shows frame 01 in the right arrangement at every profile, in the kit, with the reel on touch profiles and the strip on desktops.
- [ ] Unit: the layout class function returns phone, tablet, desktop and short at the reference sizes, reading its breakpoints from the registry. Testing Library finds the timeline by name with "Frame 1 of 50, 0:00.0" and the three transport buttons by name.
- [ ] Live: `@layout` at every profile and its landscape size, and at 1024 × 768 and 1920 × 1080, in both modes. Each checks: no horizontal overflow, the image at the view's ratio within 1 px inside the bezel, every frame tile present in order, every control at least 40 × 40 CSS px, no overlapping regions, the phone stage within `layout.phone.stageMaxH`, and the arrangement the layout table specifies. `@kit` checks the computed `color-scheme`, the `theme-color` meta, `-webkit-tap-highlight-color` on every control, `font-variant-numeric` on the LCD and timecode, and that no stylesheet rule uses `transition: all`. An ARIA snapshot of the editor matches (`toMatchAriaSnapshot`). axe passes, and so does the agent test from ui-sdk's `references/agent-ready.md`. Screenshots attach to the PR.
- [ ] Perf: CLS from `PerformanceObserver` during load and across a rotation from 393 × 659 to 734 × 343, failing above 0. Editor CSS gzip, failing above 60 KB.
- [ ] Skills: `web-design-guidelines/SKILL.md` and `web-design-guidelines/references/command.md`, as a review of this PR's diff.
- [ ] Leo validates. Open the preview on the iPhone in Safari and in Chrome, on the iPad Pro in Safari, then on the Mac at a few window widths. Look at whether the arrangement reads like iMovie on each device, whether the spec-01 light look holds up next to the images, and whether everything sits within thumb reach on the phone. If the light look fights the images, the key color and the Look group are the first things to change. Use the pane's Layout, Look and Timeline groups to adjust sizes and the key color, try `timeline.mode` to compare the strip and the reel, and save or export. Useful feedback: what sits in the wrong place, his verdict on the light look, the key color, and the settings.
- [ ] Waits for Leo's review.

### pr-04-playback

- [ ] Depends on pr-03.
- [ ] Files: `src/engine/**` (with `video/s1.ts` and `stage/base.ts`), `src/app/Stage.tsx`, `src/app/transport/{PlayKey,Lcd}.tsx`, `src/app/keys/play.ts`, `e2e/devices.ts`, `public/probe/`, `e2e/{play,engine}.spec.ts`, `e2e/probes/*.ts`.
- [ ] Change:
  - One `Player` object that React subscribes to through `useSyncExternalStore`. Its methods are `mount(canvas)`, `send(event)`, `snapshot()`, `subscribe(fn)` and `onTransport(fn)`.
  - Inside are the `PlayerState` reducer, a clock on `requestAnimationFrame`, and a prefetch queue in need order where a tapped target jumps the queue. The decode window follows MD5, with the thumbs always decoded.
  - The stage tier is chosen by the stage's width in device pixels. The three.js stage's base pass has one plane, two textures and a `mix` uniform, with its backing store capped at the source width.
  - Image mode uses the MD2 and MD3 shader. Video mode uses `VideoSource` with S1, with per-boundary seam handling from the manifest.
  - A decoded-byte count that feeds the DEC panel, a missed-frame count that feeds DROP, context-loss recovery, and `play()` only from a user gesture.
  - The play `Toggle` in the transport (`data-pressed`, a tooltip showing Space), and the LCD digits and timecode following the playhead. Space toggles play through `registerShortcut`, and stays off while the Dialog is open or a text field has focus.
  - The probe page runs every scenario and prints JSON, headed by the user agent, the OS version, and `innerWidth` and `innerHeight` in each orientation. Once Leo's first run arrives, `e2e/devices.ts` pins the iPad's measured Safari viewport for `ipad-pro-11`.
- [ ] Result: Play and Space play and pause in both modes on every profile. The full HK play takes 147 s in image mode.
- [ ] Unit: the reducer with a fake clock covers play, pause and resume, ended at the timeline's total, and play from the end restarting at frame 1. The prefetch test asserts thumbs, then the stage tier, then clips in play order, that a tapped target moves to the front, and that the `zoom` tier never preloads. The decode window matches MD5 per layout class. `onTransport` emits play, pause and ended in order with the right anchors.
- [ ] Live: `@play` presses Space on desktops and taps Play on touch profiles and plays for 6 s, on `page.clock` in image mode and in real time in video mode. The playhead must sit within one video frame of the elapsed time, past frame 03, and the LCD must read the round under it. A second press stops the clock within one frame. `@engine` checks stage screenshots at 10 random settled frames against the target still (dHash ≤ 4), and in video mode reads the frame code mid-transition.
- [ ] Perf: `stall`, `seam` and `memory` over one full play on the perf projects in both modes. This PR sets the baseline.
- [ ] Leo validates. On the iPhone, the iPad Pro and the Mac, press Play on the default view (image mode) and on `?v=test.synthetic` (video mode). Watch the morph between stills and try `image.style`, `image.pushScale` and `image.ease` in the pane. Run `/probe/` on the iPhone in Safari and in Chrome and on the iPad Pro in Safari, and send the three JSON results. Useful feedback: the morph style he wants, any stutter or flash at a boundary, and the probe files.
- [ ] Waits for Leo's review.

### leo-device-runs

- [ ] Leo opens `<preview URL>/probe/` on his iPhone 16 (iOS 27.2.1) in Safari and in Chrome and on his iPad Pro 11-inch (2nd generation, latest iPadOS) in Safari, taps Run, and sends the JSON results with the network he was on. He repeats it at pr-04, pr-05, pr-07, pr-10, pr-18 and pr-19. At pr-10 and pr-18 he also runs `/probe/#zoom` on the iPad Pro and the iPhone.

### pr-05-scrub

- [ ] Depends on pr-04.
- [ ] Files: `src/app/timeline/{Strip,Reel,Skimmer}.tsx`, `src/engine/scrub.ts`, `src/motion/scrub.ts`, `e2e/{scrub,skim,reel}.spec.ts`.
- [ ] Change: everything in the Timeline, Hover skim and Input map sections for scrubbing. Strip press, drag, wheel and skim. Reel flick, snap ownership, idle settle and tap. Slider keys (`step-key`) fast-scrub to the frame they step to. A tap during playback keeps playing from the target. The playhead follows playback on the strip, and the reel follows it under the fixed playhead. The TL rows join the pane.
- [ ] Result: a tap on tile 37 races through the transitions and lands on frame 37. A flick on the reel coasts and snaps to a frame. Hovering the strip shows frames without moving the playhead.
- [ ] Unit: reducer cases cover a tap during play (resumes), a tap during a scrub (retargets), a drag release (settles on the nearest frame), scroll idle (settles), and reduced motion (no scrub tween). `Skim` cases cover enter, move, leave with a fade, a click commit and Space from the skimmer, and show that no skim event changes `PlayerState`.
- [ ] Live: `@scrub` makes 50 random taps, and each settled stage matches the target still (dHash ≤ 4). `@skim` on desktops hovers across the strip, checks the stage follows while the playhead value text stays put, leaves and checks the return, clicks and checks the commit. `@reel` on touch profiles flicks through CDP touch events, checks the snap lands on a frame, and checks that a touch during playback takes over and resumes after the settle. Desktops add a wheel burst. All in both modes.
- [ ] Perf: `tap-scrub`, `drag-scrub` and `settle` on the perf projects in both modes, against the pr-04 baseline.
- [ ] Leo validates. On the iPhone in Safari and in Chrome and on the iPad Pro, flick the reel and check that it feels like iMovie: momentum, a snap onto a frame, and a playhead that stays put. Tap a few tiles. On the Mac, hover the strip, leave, click, drag, and use the trackpad. Do both in image and video mode. Tune the Timeline and scrub group and save or export. Run `/probe/` again. Useful feedback: snap on or off, fast scrub speed and ease, skim leave style, and tile size.
- [ ] Waits for Leo's review.

### pr-06-transport

- [ ] Depends on pr-05.
- [ ] Files: `src/app/keys/step.ts`, `src/app/transport/StepKeys.tsx`, `src/app/timeline/PageWheel.tsx`, `src/engine/shuttle.ts`, `e2e/{step,shuttle,pagewheel}.spec.ts`.
- [ ] Change: Left and Right and the previous and next keys go to `prevFrame(t)` or `nextFrame(t)` as instant cuts. A hold of `hold.ms` or longer starts a shuttle whose rate ramps per TR3, and release lands per TR4. A key the focused ui-sdk control already handles stays with that control. `timeline.kind: "pagewheel"` puts the kit's `PageWheel` in the filmstrip's place per the page wheel section, with its keys on the same `HoldGesture` and TL18's repeat. `?timeline=pagewheel` with `?devmode=true` opens it directly. The TR rows, TL17 and TL18 join the pane.
- [ ] Result: from the middle of transition 04→05, next lands on frame 05 and previous lands on frame 04. Holding next races forward, and release lands on a crisp still. Switching `timeline.kind` swaps the filmstrip for the page wheel in place, with nothing else moving.
- [ ] Unit: `HoldGesture` plus the keymap send `STEP(±1)` for a short press and `SHUTTLE` for a hold. Shuttle cases cover the rate ramp, the clamp at both ends, and the release target. The page wheel's hold starts paging after `hold.ms`, then repeats every 80 ms.
- [ ] Live: `@step` steps 20 times each way with the arrows on desktops and the keys on touch profiles, checking the frame, the LCD and the value text each time. `@shuttle` holds each arrow and long-presses each key for 2 s. The playhead moves in that direction and lands on a matching still (dHash ≤ 4), and on iOS no callout opens. `@pagewheel` chooses pages by click, tap and keyboard, holds its keys, and checks the stage gains the height the strip freed. Both modes.
- [ ] Perf: `step` and `shuttle` in both directions on the perf projects in both modes.
- [ ] Skills: `gestures/SKILL.md` for the hold, and `prototype/SKILL.md`, method only, for the filmstrip against the page wheel.
- [ ] Leo validates. On the iPhone and the iPad Pro, tap previous and next and hold each. On the Mac, use the arrows and hold them. Switch `timeline.kind` and live with the page wheel for a few minutes on each device. Tune the Transport group and save or export. Useful feedback: whether 500 ms reads as a long hold, ramp speed, where a release should land, and filmstrip or page wheel.
- [ ] Waits for Leo's review.

### pr-07-video-strategy

- [ ] Depends on pr-06.
- [ ] Files: `src/engine/video/**`, `public/probe/`, `e2e/perf/*.spec.ts`, `docs/playback-bakeoff.md`, `scripts/encode-clips.ts` settings.
- [ ] Change: the variants from the bakeoff section behind `video.strategy` in the pane, the DOM control, and a probe mode that runs every variant in one go. Pick per the rule, delete the losers and the option, and set the encode settings for the winner.
- [ ] Result: `docs/playback-bakeoff.md` holds every predicate per variant, project and device, with run counts and spread, bytes per variant, and the pick. Video mode runs on the winner.
- [ ] Unit: the winner's `VideoSource` passes the shared source contract tests that S1 passed: `frameAt` within one video frame, `release` closes every frame, and no frame leaks after 1000 random seeks.
- [ ] Live: `pnpm e2e --grep @perf --project "*:video"` per variant, then the full suite on the winner.
- [ ] Perf: the predicates are the perf box. The pick must pass all of them on desktop Chromium, desktop WebKit, the iPhone 16 in Safari and Chrome, and the iPad Pro in Safari.
- [ ] Leo validates. Open `/probe/?all=1` on the iPhone in Safari and in Chrome and on the iPad Pro, tap Run, and send the JSON results. Then scrub and flick `?v=test.synthetic` and compare it with the default view in image mode. Useful feedback: the probe files, and any moment where video mode feels slower or flashes where image mode does not.

### pr-08-panel

- [ ] Depends on pr-05. Stats use fixture events until vision-draft lands.
- [ ] Files: `src/app/inspector/{NotesList,NoteItem,PhoneCard,StatsCounts,NoiseChart,ListDrawer}.tsx`, `src/app/stage/Boxes.tsx`, `src/app/delight/{VaulSheet,ListBlur,TabHighlight}.tsx`, `src/vendor/magicui/`, `scripts/vendor/magicui.json`, `package.json` (`vaul@1.1.2`), `e2e/delight-panel.spec.ts`, `analysis/measure.py`, `analysis/requirements.txt`, `content/hk.nano-banana-pro/measures.json`, `e2e/{notes,stats,overlay}.spec.ts`.
- [ ] Change: Notes: each note is a button at least 40 px tall with its timecode, a color chip with the kind in text, the first line of the body, and `filter_center_focus` when it has an area. A tap fast-scrubs to `N_At`, and the active note follows playback inside a `Scroll Area`. On phones the card shows the active note and "All notes" opens the full list. Stats: Counts rows per ST2 with a kit `BarGraph` and LCD digits in tabular figures, Noise as a line chart of the chosen measure with a playhead marker (ST5), and the coloured boxes on the player when a row is tapped (ST7 to ST9) through the overlay layer and `Inspect`. `analysis/measure.py` computes the measures with scikit-image at 896 × 1200 luma and writes `measures.json`. The PN and ST rows join the pane. On phones the full lists open in the Vaul sheet (DL3) or, with it off, in the ui-sdk `Drawer`. The lists end under the progressive blur (DL4), and the sliding tab highlight (DL5) waits behind its toggle, per [Delight libraries](#delight-libraries). DL3 to DL5 join the pane.
- [ ] Result: the notes follow playback the way a transcript does, the counts change as each frame lands, the noise line shows the decay and the healing, and a tap on a count draws its boxes on the frame.
- [ ] Unit: `activeNote` at boundaries and between notes, with anchors on mixed-duration fixtures. `tally`, `seriesOf` and `boxesAt` against hand-counted fixtures. `Inspect` clears on play, on another row, on Esc, and a stat inspection follows steps.
- [ ] Live: `@notes` taps note `n003` and lands on its frame. During play the active note changes at each anchor, and on phones the card text changes with it. The Vaul sheet opens at its half point from "All notes" and from the grab handle, drags to full, scrolls inside itself, leaves the stage live at the half point, and closes on a downward drag. `@delight` repeats it with DL3 off on the ui-sdk `Drawer`, checks the last row clears the blur at the end of each list with DL4 on and off, and moves the tab highlight with DL5 on. The sheet's computed `touch-action` is `none`. `@stats` seeks to frame 20, and each row's `data-count` equals the hand count. `@overlay` taps a label, finds its boxes at the fixture positions within 1 px through `frameToStage` at every profile, steps, and finds the next frame's boxes. At 393 px each label and count stays fully visible, CJK labels included. axe color contrast passes, and the ARIA snapshot of the inspector matches. Both modes.
- [ ] Perf: a tap on a note meets `tap-scrub`, and `seam` holds while counts tween during play, on the perf projects. Scrolling a list with DL4 on drops at most 2% of frames on `touch-throttled`. The Vaul chunk loads only on phones and only with DL3 on.
- [ ] Skills: `interrupt-ui/SKILL.md` for the sheet and the tab highlight, and `animation-performance/SKILL.md` for the backdrop blur.
- [ ] Leo validates. Play and tap notes on the iPhone, the iPad Pro and the Mac. On the phone, check the card and the Vaul sheet, then turn `delight.vaul` off and compare the ui-sdk drawer. Try `delight.blur` and `delight.tabHighlight` on and off. Watch the counts and the noise line, and tap a count to see its boxes. Useful feedback: what a note row and the phone card should show, which noise measure reads best, the box style, and which delight toggles stay on.
- [ ] Waits for Leo's review.

### vision-draft

- [ ] A gemini-4-neon-xhigh run writes `F_Alt` for each of the 50 stills into `content/hk.nano-banana-pro/frames.json`, which the build merges into the manifest. Leo corrects it. It needs pr-01, which creates that file.
- [ ] The same run counts each label in `stats.json` in each still and proposes boxes. It reruns for each label Leo adds in developer mode. Leo corrects the counts.
- [ ] The parser accepts both files.

### pr-09-loupe

- [ ] Depends on pr-04 for the stage, and on pr-02's `zoom` tier.
- [ ] Files: `src/engine/stage/{loupe,hover}.ts`, `src/engine/zoomTier.ts`, `src/app/stage/{Loupe,LoupeReadout,PlusLabel}.tsx`, `src/app/transport/LoupeKey.tsx`, `src/app/keys/loupe.ts`, `e2e/{loupe,hover,interrupt-loupe}.spec.ts`.
- [ ] Change: the `Loupe` reducer and the lens pass per the Loupe section and LP1 to LP13. The loupe key and a click on the image show it, it scales in with the LP2 overshoot, a drag relocates it with pointer capture, text selection off and the rest of the app `inert`, and L, the arrows, + and -, [ and ] and Esc drive it from the keyboard with focus on the loupe. Wheel controls over it. The `zoom` tier loads on demand per MD8. A note's area borrows the loupe on desktops (PN4). The hover cue pass per HV1 to HV3, off while the loupe shows. The "+" label (DL6) follows the pointer on `gsap.quickTo` while its toggle is on and hides while the loupe shows. The LP and HV rows and DL6 join the pane.
- [ ] Result: on a desktop the loupe appears with a slight bounce wherever Leo asks, magnifies native pixels on a settled frame, stays where he drops it through play and scrub, and moves from the keyboard alone. The image breaks into pixel blocks under the pointer.
- [ ] Unit: `Loupe` reducer cases cover show at a point, move, clamp to the image, keyboard steps of 1% and 10%, zoom and radius limits, a note borrowing and handing back, and Esc. The lens math maps a stage point to a frame point and back within 0.5 px at every zoom.
- [ ] Live: `@loupe` on desktops shows the loupe by key, click and L, drags it and checks the drop point, moves it with arrows and Shift+arrows with no frame step firing, zooms and resizes by key and wheel, checks the readout's text, and checks that it persists through play. It checks that nothing outside the stage takes a click and the selection stays empty during a drag. A screenshot of the lens on a settled frame matches the `zoom` tier crop (dHash ≤ 4). `@hover` sweeps the pointer and finds the cue texture non-zero, then zero after the trail fades. `@delight` finds no "+" label with DL6 off, and with it on finds the label within `delight.plusOffsetPx` of the pointer once it settles, `aria-hidden`, gone while the loupe shows. `@interrupt` covers the loupe cases. Touch profiles find no loupe key.
- [ ] Perf: `loupe` on the desktop perf projects in both modes.
- [ ] Skills: `gestures/SKILL.md`, `apple-design/SKILL.md`, `interrupt-ui/SKILL.md`, and `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of this PR's diff.
- [ ] Leo validates. On the Mac, show the loupe from the key and from a click, drag it around, then hide the mouse and drive it with L, the arrows and Esc. Tune the Loupe group, especially the overshoot, rim, shadow and distortion, and the Hover group. Tap the placeholder notes at R11 and R36. Turn on `delight.plusCursor` and judge the "+" label. Useful feedback: the bounce, how glassy it should look, the default size and zoom, the hover cue's strength, and the "+" label on or off.
- [ ] Waits for Leo's review.

### pr-10-touch-zoom

- [ ] Depends on pr-09.
- [ ] Files: `src/engine/stage/view2d.ts`, `src/app/StageGestures.ts`, `src/styles/layout.css`, `public/probe/` (the zoom page), `e2e/{zoom,interrupt-zoom}.spec.ts`.
- [ ] Change: `View2D` and the stage's gestures per the Zoom section and ZM1 to ZM9: a pinch and pan follow the fingers 1:1, the rubber band past the limits, momentum on release, the double tap, and no zoom controls. `touch-action: none` on the stage, `pan-x pan-y` on every UI region and `pan-x` on the reel, with the viewport meta unchanged. The `zoom` tier loads for the frame on screen. A note's loupe shows on touch without dragging, and a pinch dismisses it. Overlays follow `View2D`. The probe's zoom page records `visualViewport.scale` while Leo pinches each region. If his run shows a page zoom anywhere, the `gesturestart` and `gesturechange` backstop lands in this PR. The ZM rows join the pane.
- [ ] Result: on phones and tablets a pinch zooms and pans the media inside the stage up to the cap, a double tap zooms in and back, and no pinch or double tap anywhere else zooms the page. The UI cannot be zoomed.
- [ ] Unit: `View2D` cases cover a pinch about a point keeping that point under the fingers, the cap, the rubber-band formula with c 0.55, momentum from a release velocity, a double tap in and out, the hand-off from two fingers to one, and a third finger ignored.
- [ ] Live: `@zoom` on touch projects dispatches two-pointer pinches and pans, a double tap, and a pinch past the cap, and checks `View2D`, the stage pixels and the boxes' positions. `touch-throttled` repeats the pinch through CDP. Every project checks the computed `touch-action` on the stage, every UI region, the reel and the Vaul sheet (`none`), and the exact viewport meta. Desktops find the stage at fit with no zoom gestures. `@interrupt` covers the touch cases.
- [ ] Perf: `zoom` on `touch-throttled`, and from Leo's iPhone and iPad Pro runs.
- [ ] Skills: `gestures/SKILL.md`, `apple-design/SKILL.md`, and `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of this PR's diff.
- [ ] Leo validates. On the iPad Pro in Safari, and on the iPhone in Safari and in Chrome, pinch, pan, flick and double tap the media while it plays and while it is paused. Then try to zoom everything else: pinch the top bar, the transport, the timeline, the inspector and the drawer, and double tap the keys. Nothing but the media may zoom. Run `/probe/#zoom` on both devices and send the JSON. Useful feedback: the cap, the double-tap level, the rubber band's feel, and any place where the page zoomed.
- [ ] Waits for Leo's review.

### pr-11-annotate

- [ ] Depends on pr-08 and pr-09.
- [ ] Files: `src/dev/{AnalysisPanel,NoteEditor,AreaPicker,Entrance}.tsx`, `src/dev/drafts.ts`, `src/app/keys/annotate.ts`, `vite-plugins/dev-write.ts`, `scripts/notes-import.ts`, `e2e/{annotate,devmode,interrupt-dev}.spec.ts`.
- [ ] Change: developer mode's entrance per the Developer mode section, and the analysis panel on desktops: New note and N stamp the anchor under the playhead, the inline editor with kinds, Mark area through the loupe, edit and delete, and the label list editor (ST10). Saves go through `dev-write.ts` under `pnpm dev`, and to a draft with Copy and Download on previews, landed by `pnpm notes:import`. Viewers who tap a note with an area see its loupe on every device.
- [ ] Result: Leo can annotate the film from the player, frame.io style, and a tap on his note shows exactly the area he marked.
- [ ] Unit: stamping at `R07` and at `R07+0.50`, area capture in frame units, a new label's id from its name with no clash, the draft key changing with the committed files' hashes, and `notes:import` rejecting a bad file and printing added, changed and removed notes and labels.
- [ ] Live: `@annotate` under the dev server writes `notes.json` and the label list in `stats.json` through the endpoint, and on a preview build keeps a draft, exports it, and round-trips it through `notes:import`. A viewer spec taps an area note on every profile and finds the loupe at its area, gone on play. `@devmode` checks the entrance order and that tablets and phones get read-only notes. `@interrupt` covers the dev cases.
- [ ] Perf: opening developer mode keeps `seam` during play on the desktop perf projects.
- [ ] Skills: `interrupt-ui/SKILL.md`, `choreograph/SKILL.md` with `choreograph/RECIPES.md`, and `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of all of `src/dev/`.
- [ ] Leo validates. Under `pnpm dev`, write three notes, one with an area, and commit the file. On a preview, write one more, export it, and send the file. Then open the preview without the flag on the iPhone and tap the area note. Add a label and check it appears in Stats. Useful feedback: the editor's fields, the note kinds, and how the area should be marked.
- [ ] Waits for Leo's review.

### pr-12-intro

- [ ] Depends on pr-04, which brings pr-03's editor for the intro to land in and lets pr-13 stack on this PR.
- [ ] Files: `src/app/intro/{Intro,Composer,TypedPrompt,Thread,Bubble,Reveal,SkipIntro,Announcer}.tsx`, `src/app/intro/machine.ts`, `src/app/delight/Glow.tsx`, `src/vendor/prompt-kit/`, `scripts/vendor/prompt-kit.json`, `src/styles/gemini.css`, `src/motion/{theatre.ts,theatre-state.json,typing.ts}`, `e2e/{intro,delight-intro}.spec.ts`.
- [ ] Change: a DOM fake Gemini UI built from the prompt-kit parts per [Gemini UI: prompt-kit](#gemini-ui-prompt-kit), filling the screen, with the composer above the bottom safe area, LK9's intro scheme and IN14's font. The seed prompt types in per the Typed prompt section, with `delight.typing` (DL1). Send is a native button named "Send message" with the `send` icon, breathing under IN4's glow layer, DL2's gradient while it is on. A tap moves the text into a bubble, and the image develops per IN5 at `min(80vw, 400px)` wide. Round 2 repeats with the "Try harder" prompt. "Skip intro", a native text button at the bottom right, and Esc send `SKIP` from first paint (IN10). The live region announces each send. The intro is a Theatre project and sheet: `@theatre/core` loads right after first paint, rounds 1 and 2 never wait for it, and the studio loads in dev only. The IN rows, DL1 and DL2 join the pane, with "Replay intro".
- [ ] Result: two taps give images 01 and 02, each after its prompt types out, on desktop and phone, and "Skip intro" lands on the editor at any moment.
- [ ] Unit: the `Phase` reducer never goes auto before two sends, Send is inactive while `typing`, and `SKIP` works from every step. The typing schedule from a fixed seed matches a stored list of gaps, and its total equals the sum the settings predict.
- [ ] Live: `@intro` with `page.clock` sees characters appear in order at the scheduled times, the composer's height unchanged from the first character to the last, and no auto-send after 5 s. Two clicks or taps show images 01 and 02 in order, and the live region text matches each step. A screen reader query on the composer returns the whole prompt from the start. "Skip intro" is first in the tab order, and pressing it or Esc during typing and during a reveal lands on frame 01 in the editor. `document.getAnimations()` during a breath and a reveal animates no `box-shadow` and no `filter`. Under reduced motion the prompt appears whole and the reveal is a fade. "Skip intro" sits in the bottom-right corner clear of Send at every profile and orientation, with 4.5:1 contrast against both schemes. `@delight` finds the prompt whole with DL1 off, the gradient glow with DL2 on and the ring with it off, and neither breathing by `filter` or `box-shadow`.
- [ ] Perf: first character visible after first paint, failing over 1.5 s at 20 Mbps on desktop or 2.5 s on `touch-throttled`. Long tasks over 50 ms during a reveal, failing above zero on desktop. The first chunk stays within pr-01's 120 KB gzip with no ui-sdk or Theatre core in it, and the intro's CSS within 15 KB gzip.
- [ ] Skills: `animation-performance/SKILL.md`, and `choreograph/SKILL.md` with `choreograph/RECIPES.md`.
- [ ] Leo validates. Open the root URL on the iPhone, the iPad Pro and the Mac, or press "Replay intro" in the pane. Watch the typing, the caret, the breathing Send and the develop, and try "Skip intro" at a few points. Tune the Intro group and save or export. Useful feedback: typing speed and rhythm, caret, glow strength, reveal length and blur, how subtle "Skip intro" should be, and the glow with `delight.glow` on and off.
- [ ] Waits for Leo's review.

### pr-13-intro-auto

- [ ] Depends on pr-12, which carries pr-04's prefetch queue and decode readiness.
- [ ] Files: `src/app/intro/{auto,Counter}.ts*`, `src/motion/outro/{layer,stackGrid,variants}.ts`, `src/app/App.tsx`, `src/motion/theatre-state.json`, `scripts/flash-check.ts`, `e2e/{intro-auto,outro,flash,interrupt-intro}.spec.ts`.
- [ ] Change: rounds 3 to 50 auto-send on the Theatre speed ramp with IN12's floor, each reveal gated on decode, and round 3 waits for the Theatre core the same way if it has not loaded, with prompts typed or whole per IN7. A split-flap round counter ticks. The thread moves by transform. The live region announces the start and the end only. At round 50 the outro layer takes over per the Outro variants section with `stack-grid`, the `Record<OutroVariant, VariantFn>` and the `outro.variant` switch (`?outro=<id>` with the flag), and hands over to the editor, paused at 0. "Skip intro" works through the auto rounds and the outro. `flash-check.ts` and the `@flash` tag. The OT rows join the pane.
- [ ] Result: the fast-forward runs from round 3 to 50 and lands in the editor with no cut, on desktop and phone, and never flashes more than 3 times in a second.
- [ ] Unit: the cadence function reads intervals from a fixture Theatre state, never schedules a reveal before decode resolves, and clamps every interval to `intro.minIntervalMs`. The `Phase` reducer moves from `outro` to `editor` once, paused at 0. The stack-grid spread puts frame 01 first and never gives two images the same gap.
- [ ] Live: `@intro` sees 48 auto rounds in order with no empty bubble (pixel probe per bubble), a total within 10% of the sum of the Theatre intervals, and the live region speaking exactly twice. `@outro` captures the screen every 16 ms and finds no frame where the stage or a tile is empty, the tiles in order 01 to 50 in strip and reel modes, frame 01 on the stage with the page wheel, and the outro canvas removed. `@flash` passes on the intro and `stack-grid`. `@interrupt` covers skip during the fast rounds and mid-outro, with every plane disposed.
- [ ] Perf: dropped frames during rounds 7 to 47 from `rAF` gaps, failing above 2% on the perf projects. `ready` on the perf projects in both modes.
- [ ] Skills: `prototype/SKILL.md`, method only, `choreograph/SKILL.md` with `choreograph/RECIPES.md`, and `animation-performance/SKILL.md`.
- [ ] Leo validates. Watch the whole intro into the editor two or three times on the iPhone, the iPad Pro and the Mac. To reshape the ramp, run `pnpm dev`, open Theatre's studio, and send `theatre-state.json`. Useful feedback: pacing by round range (3 to 6, 7 to 40, 41 to 47, 48 to 50), whether the 200 ms floor still feels like an overload, the landing on frame 50, and the stack-grid cluster.
- [ ] Waits for Leo's review.

### pr-14-outro-variants

- [ ] Depends on pr-13.
- [ ] Files: `src/motion/outro/{magnifyTrail,spiral,depth,contactSheet,mahjong,crtOff}.ts`, `src/motion/outro/variants.ts`, `e2e/outro.spec.ts`.
- [ ] Change: the other six variants from the Outro variants table, each a `VariantFn` with its parameters in the pane and OT7's spread wherever it staggers. The MIT notice goes with any code adapted from the Codrops depth gallery. atelier-ui effects are rebuilt from their documented parameters, with no code copied.
- [ ] Result: Leo can switch among seven outros in the pane or by `?outro=<id>`, and each lands every image exactly on its tile.
- [ ] Unit: each variant's timeline ends with every plane at its target rectangle within 0.5 px, its spread puts frame 01 first, and the seeded variants are stable for a fixed seed.
- [ ] Live: `@outro` runs every variant in strip, reel and page-wheel modes and finds no empty frame, the tiles in order, and the canvas removed. `@flash` passes on every variant, `crt-off`'s bright line included. Reduced motion turns every variant into the crossfade.
- [ ] Perf: dropped frames per variant on the perf projects, failing above 2%. `depth` checks its blur stays a mipmap sample.
- [ ] Skills: `prototype/SKILL.md`, method only, `choreograph/SKILL.md` with `choreograph/RECIPES.md`, and `animation-performance/SKILL.md`.
- [ ] Leo validates. Use "Replay outro" in the pane to watch all seven on the iPhone, the iPad Pro and the Mac, tune the ones he likes, and pick one. Useful feedback: the pick, its parameters, and anything to borrow from the others.
- [ ] Waits for Leo's review.

### pr-15-audio

- [ ] Depends on pr-08 for the noise measure and on pr-04 for `onTransport`.
- [ ] Files: `src/audio/**`, `src/app/transport/{MuteKey,Meter}.tsx`, `src/app/keys/audio.ts`, `src/kit/sound-bridge.ts`, `e2e/audio.spec.ts`.
- [ ] Change: one `AudioContext` with the master gain, the per-frame synthesized stand-in driven by `measures.json`, the equal-power crossfade with the playhead, the duck on fast scrubs and shuttles, the mute key and M with the choice remembered, the mini `BarGraph` from an `AnalyserNode` after the mute, and the kit's interaction sounds and haptics routed through the master gain. The AU rows join the pane.
- [ ] Result: the editor sounds like its frames, the decay audible as the noise rises, the bar graph moving with it, and the mute key silencing everything including the kit's clicks.
- [ ] Unit: the scheduler maps `onTransport` events to cue gains: crossfade at `R07+0.50`, silence on pause, the duck during a fast scrub, and mute holding across a reload.
- [ ] Live: `@audio` reads the graph: the master gain follows mute, the analyser lies flat while muted, cue gains follow the playhead during play and a drag, and a kit press plays its sound at `audio.uiDb`. No `AudioContext` starts before the first press of Play.
- [ ] Perf: `seam` and `drag-scrub` hold with audio on, on the perf projects.
- [ ] Leo validates. On the iPhone with the silent switch off, the iPad Pro and the Mac, play, scrub and shuttle with sound, then mute. Tune the Audio group. Useful feedback: whether the stand-in reads as the image's decay, starting unmuted or muted, the duck, and the kit's clicks.
- [ ] Waits for Leo's review.

### leo-ambient-audio

- [ ] When he makes the audio, Leo picks the AI tool and one loop length from 12 to 30 s, generates one ambient loop per still to the audio spec, and drops the files with `audio.csv` in the Drive folder. Only pr-20 waits for this.

### pr-16-about

- [ ] Depends on pr-03 and leo-about-copy, Leo's About text. Placeholder copy is fine before then.
- [ ] Files: `src/app/About.tsx`, `src/app/TopBar.tsx`, `src/app/transport/AboutKey.tsx`, `src/app/delight/{AboutMorph,ScrambleIn}.tsx`, `e2e/{about,interrupt-about,delight-about}.spec.ts`.
- [ ] Change: the `info` key in the top bar, or at the end of the transport row in the short layout, opens a ui-sdk `Dialog` with `DialogTitle` in the kit skin. On phones the dialog fills the width inside the safe areas and scrolls inside itself with `overscroll-behavior: contain`. The Dialog is controlled: GSAP runs the open and close motion, and `open` turns false when the close tween ends (AB2). With DL7 on, the dialog morphs out of the About key through GSAP Flip, and with DL8 on, its text scrambles in, per [Delight libraries](#delight-libraries); GSAP Flip loads in the About chunk. Opening pauses playback per AB1, and the keymap stays off while it is open. AB2, DL7 and DL8 join the pane.
- [ ] Result: the About modal opens and closes with motion, and focus returns to the key.
- [ ] Unit: the keymap is off while the Dialog is open.
- [ ] Live: `@about` opens with click, tap and Enter, and closes with Esc, the close key and the backdrop. It checks focus return. On the iPhone 16 profile the content scrolls inside the dialog and the page behind does not move. The `agent-ready.md` agent test passes. `@interrupt` covers About, the morph and the scramble. `@delight` runs `@about` with DL7 and DL8 each on and off. With the scramble on, the dialog's size holds from the first frame to the last, the scrambling copy is `aria-hidden`, and a screen reader query returns the full text from the start.
- [ ] Perf: open-to-settled time, failing over `about.openMs` plus 90 ms on desktop or plus 240 ms on `touch-throttled`, with the morph's content fade counted in. The scramble drops at most 2% of frames on `touch-throttled`.
- [ ] Skills: `interrupt-ui/SKILL.md`, and `choreograph/SKILL.md` with `choreograph/RECIPES.md` for the morph and the title-first scramble.
- [ ] Leo validates. Open About on the iPhone, the iPad Pro and the Mac. Look at the copy's layout and the motion, and tune the About group. Compare the morph and the scramble with `delight.morph` and `delight.scramble` off. Useful feedback: copy edits, motion feel, which of the two effects stay, and whether opening it should pause playback.
- [ ] Waits for Leo's review.

### pr-17-tags

- [ ] Depends on pr-08.
- [ ] Files: `analysis/yolo/{detect.py,prompt_labels.py,requirements.txt,README.md}`, `content/hk.nano-banana-pro/tags.json`, `src/app/inspector/StatsTags.tsx`, `e2e/tags.spec.ts`.
- [ ] Change: `analysis/yolo/detect.py` runs YOLO26 on the 50 `zoom` stills offline and writes `tags.json` with each detection's class, box and confidence. `prompt_labels.py` runs YOLOE-26 with the labels in `stats.json` as text prompts and writes draft boxes for his review, never straight into `stats.json`. The Tags section lists classes by peak with a line chart each and draws boxes on tap (ST6, ST7). The model weights and Python stay out of the site and the repo's runtime dependencies.
- [ ] Result: Stats shows what a detector sees in each frame and how it rises and falls, and a tap shows where.
- [ ] Unit: the parser accepts `tags.json` and rejects a box outside the frame or a confidence above 1. `seriesOf` on tag fixtures, with `tags.minConf` applied.
- [ ] Live: `@tags` finds the classes sorted by peak, a line chart per class, and boxes on tap, and checks long English labels and CJK labels stay readable at 393 px.
- [ ] Perf: `tags.json` size, failing above 200 KB gzip.
- [ ] Leo validates. Look through the tags on the Mac and the iPad Pro and tap a few. Check the YOLOE drafts for his labels. Useful feedback: classes to hide, the confidence floor, and corrections to the drafts.
- [ ] Waits for Leo's review.

### leo-settings-export

- [ ] From pr-03 on, Leo tunes in developer mode on any preview. He either saves defaults under `pnpm dev` and commits them, or sends an exported file that the next PR lands with `pnpm settings:import`. Each PR body lists each changed decision. pr-18 takes the last file before launch.

### pr-18-polish

- [ ] Depends on pr-01 to pr-17.
- [ ] Files: any file in `src/`, `src/settings/defaults.json`, `e2e/budget.spec.ts`, `e2e/manual/voiceover.md`.
- [ ] Change: a reduced-motion pass, visible focus rings, contrast with `prefers-contrast: more` and `prefers-reduced-transparency` checked against the loupe's glass, the kit's textures, the list blur and the glow, the web design review of all of `src/`, the final motion review, the interruption pass, and the final byte budget. Leo's latest settings, his delight toggles, and his picks for `outro.variant` and `timeline.kind` become the defaults. The other variants stay switchable in developer mode. `voiceover.md` is an eight-step VoiceOver script for iOS, iPadOS and macOS, where each step gives the gesture and the announcement it must produce.
- [ ] Result: the site is ready for launch prep.
- [ ] Unit: `pnpm vitest run` is green, including the defaults check on Leo's values.
- [ ] Live: `pnpm e2e` runs the whole suite in all 10 projects, `touch-throttled` and `@flash`. Someone walks `voiceover.md` on the iPhone, the iPad Pro and a Mac, and every step's announcement matches.
- [ ] Perf: `pnpm perf:budget` reports total transfer, plus `ready`, on the perf projects. It fails on any predicate, or on transfer over the budget recorded in pr-07. Leo reruns `/probe/` and `/probe/#zoom` on the iPhone and the iPad Pro.
- [ ] Skills: `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` over all of `src/`, `review-animations/SKILL.md` with `review-animations/STANDARDS.md`, `interrupt-ui/SKILL.md`, `apple-design/SKILL.md`, and `animation-performance/SKILL.md`.
- [ ] Leo validates. Walk `voiceover.md` on the iPhone. Turn on Reduce Motion in iOS settings and go through the intro and the editor. Make text larger with Safari's text size control and check the layout reflows. Send a final settings export if anything changed. Useful feedback: anything that still feels off.

### leo-kling-all

- [ ] Leo exports the 49 clips to the export spec, optionally starting with the three-clip check, and drops them with `kling.csv` in the Drive folder. Only pr-19 waits for this.

### pr-19-kling

- [ ] Depends on pr-07 and the 49 Kling masters. It lands before or after pr-18, whenever the clips arrive.
- [ ] Files: `public/media/hk.nano-banana-pro/clips/*`, `content/hk.nano-banana-pro/view.json` (`V_Mode: "video"`, seam thresholds), `content/test.stills/view.json`, `e2e/fixtures.ts`.
- [ ] Change: encode with the winner's settings, verify, measure seams, set each boundary's cut or crossfade from `out/seams.csv`, and switch the HK view to video mode. `test.stills` keeps image mode covered in the image-mode projects, and `test.synthetic` stays for CI.
- [ ] Result: the editor plays and scrubs the real Kling morphs.
- [ ] Unit: `verify-media` passes on the real set, with one shared size for all 49, and the manifest's `T_Ms` values come from the clips.
- [ ] Live: `pnpm media:clips && pnpm media:verify-clips && pnpm media:seams && pnpm e2e`.
- [ ] Perf: every predicate on the perf projects against the synthetic baseline. Real clips must not regress any of them. Leo reruns `/probe/` on the iPhone and the iPad Pro.
- [ ] Leo validates. Play and scrub the default view on the iPhone, the iPad Pro and the Mac. Note any boundary that flashes or jumps, by its round pair, such as "R12 to R13". Try `seam.cutSsim` and `seam.fadeMs` in the pane. Useful feedback: the list of bad boundaries, which may mean regenerating one clip, and the probe files.

### pr-20-audio-files

- [ ] Depends on pr-15 and leo-ambient-audio. It lands before or after pr-18, whenever the files arrive.
- [ ] Files: `scripts/encode-audio.ts`, `public/media/hk.nano-banana-pro/audio/*`, `content/hk.nano-banana-pro/audio.json`, `src/settings/defaults.json`.
- [ ] Change: encode Leo's 50 WAVs per the audio spec, normalize loudness, compute `A_Loop`, write `audio.json`, and set `audio.source` to `files`. The stand-in stays as an option.
- [ ] Result: the editor plays Leo's ambient sound for each frame.
- [ ] Unit: the parser accepts `audio.json`, every cue's anchor names a frame, and every loop's end lies past its start inside the decoded length.
- [ ] Live: `@audio` passes on the files, and a loop played across its end shows no level jump in the analyser.
- [ ] Perf: audio transfer and decoded bytes. Phones keep at most three decoded loops.
- [ ] Leo validates. Play and scrub with sound on the iPhone, the iPad Pro and the Mac. Useful feedback: any loop that clicks or jumps in level, and any frame whose sound is wrong.

### leo-notes

- [ ] From pr-11 on, Leo writes his notes and kinds in the analysis panel, under `pnpm dev` or on a preview.

### pr-21-notes

- [ ] Depends on pr-11 and leo-notes.
- [ ] Files: `content/hk.nano-banana-pro/notes.json`.
- [ ] Change: replace the placeholder notes and kinds with Leo's, through the dev-server save or `pnpm notes:import`.
- [ ] Result: the Notes tab shows Leo's forensic notes in his colors, with his areas.
- [ ] Unit: the parser accepts the file, every anchor names a real round, every `N_Kind` names a kind, every area is valid, and no body starts with "Placeholder".
- [ ] Live: `@notes` passes on the real notes in all 10 projects, axe contrast passes for Leo's colors, and each area note opens its loupe.
- [ ] Perf: n/a, content only.
- [ ] Leo validates. Tap each note on the iPhone and the Mac and check it lands on the moment and the area he meant. Useful feedback: any note that lands off, with the anchor he wants instead.

### pr-22-launch-prep

- [ ] Depends on pr-18. It lands before the production deploy.
- [ ] Files: `vite.config.ts`, `src/dev/flag.ts`, `src/main.tsx`, `e2e/launch.spec.ts`, `.github/workflows/ci.yml`.
- [ ] Change: builds of the `production` branch compile developer mode out: a build constant makes `?devmode=true` do nothing, and the dev key, Stats.js, Tweakpane, the analysis panel, `dev-write` and the Theatre studio drop out of the bundle. Previews and `pnpm dev` keep developer mode. The delight toggles keep their committed defaults in production. CI builds both kinds.
- [ ] Result: the production build has no way into developer mode.
- [ ] Unit: the flag reads false in a production build whatever the URL holds.
- [ ] Live: `@launch` builds as production, opens `?devmode=true`, finds no key, finds no request for a dev chunk, and greps the bundle for Tweakpane, Stats.js and the analysis panel, finding none. The same spec on a preview build finds the key.
- [ ] Perf: the production bundle's size, which must be smaller than the preview build's by at least the dev chunks.
- [ ] Leo validates. Open the `production` branch's build on the iPhone and the Mac with `?devmode=true` and find no key. Then give the deploy go when ready.

### After the build

Deploying to production waits for Leo's explicit go after pr-22, before or after his notes as he chooses. The six neon view buttons come later. They read the registry and appear when `playedThrough` first becomes true, and each new view is a `content/<ViewKey>/` folder. Music comes later through `AudioCue` and `onTransport`.

## Assumptions to confirm

Each is the default the build ships with. The ones with a setting can be changed in the pane, and saved as new defaults, without a code change.

- Image 01 answers the seed prompt, and images 02 to 50 answer the "Try harder" prompt.
- Hover skim previews without moving the playhead, as in iMovie and Final Cut, and a click commits (`skim.enabled`).
- Touch tablets get the reel, as phones do (`timeline.mode`).
- A drag, flick or wheel scrub settles on the nearest frame when the input stops.
- A tap on a frame during playback keeps playing from the target frame (`scrub.resume`).
- A press held 500 ms is a long hold and starts the shuttle, as iOS's long press does (`hold.ms`, 500).
- Releasing a shuttle lands on the next frame in the direction of travel (`shuttle.release`).
- Counts step up when the playhead reaches a frame, not during a transition.
- Opening About pauses playback (`about.pauses`).
- The intro plays on every visit, with "Skip intro" always there (`intro.everyVisit`, on).
- The Gemini intro follows the visitor's system light or dark scheme, as Gemini does (`intro.scheme`, system).
- The fast rounds wait at least 200 ms between images, which keeps the flash ceiling (`intro.minIntervalMs`, 200).
- The kit's click sounds play at -18 dB and its iOS haptics are on (`audio.uiSounds`, `audio.uiDb`, `look.haptics`).
- Ambient audio starts unmuted on the first press of Play (`audio.startMuted`, off).
- Leo's unpicked outro variants and timeline kind stay switchable in developer mode after he picks.
- Public derivatives drop C2PA metadata. The masters keep it.
- "Skip intro" sits in the disclaimer row under the composer, at the bottom right on every layout (IN10).
- The delight effects are on for typing, the glow, the Vaul sheet, the list blur, the About morph and the scramble, and off for the tab highlight and the "+" label (`delight.*`).
