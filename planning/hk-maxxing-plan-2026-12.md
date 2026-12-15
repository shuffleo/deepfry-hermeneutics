---
name: HK-Maxxing site
overview: "The HK-Maxxing / Damnatio memoriae site, served as Cloudflare Workers static assets for desktop, tablet and phone. A fake Gemini chat built from prompt-kit parts replays 50 Nano Banana Pro rounds. The images then gather into one stack with frame 01 on top, and a tap on Start Analysis pans the camera down into the analyzer. The analyzer follows Leo's Figma file in the spec-01 hardware kit: the player card with the stage in a display over the kit's page wheel, and an AI-50 HERMENEUTICS panel card. Its dark screen shows COLOR and DECAY metrics computed offline, with hover cards and a line chart, and LOGS lists the 50 prompts, above Leo's findings on an LCD and the LOUPE, BBOX and ABOUT toggles. Phones get a top bar and a peeking bottom sheet. BBOX draws boxes from RAM++ tags grounded by Grounding DINO, both run offline over all 50 stills from pinned Hugging Face revisions. Images only: each frame holds for a second and crossfades into the next. Desktop gets a draggable loupe and a pixelated hover cue, and phones and tablets pinch and double tap the media only. The URL flag ?devmode=true shows Stats.js, a collapsible Tweakpane over one settings registry, and Record for findings. React 19 + Vite + Tailwind v4 utilities, three.js stage, GSAP and Theatre.js, ui-sdk under spec-01, Material Symbols icons. Test first with Playwright. Eleven PRs are merged on main. The rest is built overnight as one stack, pr-23 to pr-29 with pr-10, pr-11, pr-22 and the vision draft, each with local verification evidence and its Workers preview URL while GitHub Actions is blocked; pr-18 and pr-21 follow Leo's merges."
todos:
  - id: pr-01-foundation
    content: "Replace planning/hk-maxxing-plan-2026-12.md with this plan. Scaffold Vite + React 19 + TS strict + Tailwind v4 utilities (no preflight), Vitest, Playwright 1.66.0 pinned (5 device projects, iPhone 16 and iPad Pro 11 from its profiles, x 2 media modes, plus a throttled touch perf project), CI. Data model and parsers, settings registry, the dev mode shell behind ?devmode=true (dev button, Stats.js, collapsible Tweakpane), one vendor script for spec-01 with the Material Symbols icon adapter and for the copied UI parts, self-hosted fonts, and an app shell that lazy-loads the editor. Test first. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: leo-workers-connect
    content: "Cloudflare Workers Builds is connected to the repo. Each push to main deploys the static build to production at https://hk-maxxing.shuffleo.workers.dev, and every other pushed branch gets a preview URL. wrangler.toml sets workers_dev, preview_urls, the build command and the ./dist assets directory with the single-page-application fallback."
    status: completed
  - id: pr-02-media
    content: "Still tiers including the native-size zoom tier, contact sheet, synthetic clips, encode-clips, verify-media, measure-seams, manifests for hk.nano-banana-pro (image mode) and test.synthetic (video mode), /dev/ pages on previews. Model: claude-opus-5-5-high."
    status: completed
  - id: pr-03-layout
    content: "Phone, tablet, desktop and short layouts after iMovie, dressed in spec-01: the stage in a Display bezel, the LCD frame counter and timecode, the transport keys with mute, loupe and dev slots, kit Tabs for the inspector, strip and reel timelines. The transport, stage overlays and keys collect one file per part. Static, on a stub player. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-04-playback
    content: "Framework-free engine, three.js stage, image-mode morph, video-mode baseline (strategy S1), play and pause, transport events, device probe page. Both modes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-05-scrub
    content: "Tap to fast-scrub, drag and wheel on the strip, hover skim, reel flick with snap and settle, keyboard paths. Both modes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-06-transport
    content: "Previous and next frame keys and arrow keys, a long hold to shuttle, release lands on a frame, and the page-wheel timeline variant on the kit's PageWheel. Both modes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-08-panel
    content: "Inspector: Notes on placeholder notes (anchored, color-coded, tap to scrub, follows playback) and Stats with hand-counted labels, the per-frame noise measure as a line chart, and coloured boxes on the player when a stat is tapped. Offline measure script. Phone inline card plus a Vaul sheet or the ui-sdk drawer. Progressive blur on the lists and the optional sliding tab highlight, each behind a pane toggle. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-09-loupe
    content: "Desktop loupe: toolbar key and click on the image, scale-in with a slight bounce, drag to relocate, magnify-3d style lens on the native-size tier, keyboard and wheel controls, settings in the pane. Plus the pixelated hover cue on the player and the optional + label beside the pointer. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-12-intro
    content: "Fake Gemini UI from prompt-kit parts in Google Sans Flex: prompts type out with GSAP SplitText, Send breathes under a glow-effect layer, images 01 and 02 develop on two taps, and a subtle Skip intro button at the bottom right from first paint. Theatre.js project, its core loaded after first paint. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-13-intro-auto
    content: "Auto rounds 3 to 50 on the Theatre speed ramp with a 200 ms floor, each reveal gated on decode, then the three.js outro layer landing in the editor with the stack-grid variant. The flash check passes. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: pr-16-about
    content: "About key and ui-sdk Dialog in the kit skin. It opens as a GSAP Flip morph from the key after motion-primitives morphing-dialog, and its text scrambles in after Fancy Components scramble-in, each behind a pane toggle. Review-gated. Model: claude-opus-5-5-xhigh."
    status: completed
  - id: leo-review-first-half
    content: "Leo reviews the first 11 PRs (pr-01 to pr-06, pr-08, pr-09, pr-12, pr-13, pr-16) in one sitting the next HKT morning and merges them bottom-up with merge commits, after turning on automatic head-branch deletion. Agents open PRs and never merge."
    status: completed
  - id: leo-open-decisions
    content: "Open decisions never block the build. Workers ship the 15 listed defaults under Defaults for Leo to confirm (third tab LOGS, Figma's metric names, no on-screen Play, SSIM with 1 = identical, no chart on phones, 40 px finding rows, Record in developer mode on desktops only, one-line Record with paragraphs on edit, Spec Mono, accent active row, split layout from 700 px and 0.9 aspect, 1000 ms hold with a 150 ms crossfade, sheet peek 64 px and up 52%, JPEG q92 and q90, BBOX on Leo's labels at 0.35). Leo confirms or changes them while reviewing the PRs."
    status: pending
  - id: pr-23-images-only
    content: "Overnight step 1, base main. Remove audio and video from main: the mute key and M, the level meter, the video source and media mode, the clip pipeline and ffmpeg-static, every audio, seam and video settings row, the kit's sounds, and their specs. Playwright drops the media axis to the 5 device projects plus touch-throttled, and ci.yml drops its media job. Split the settings rows into one file per area under src/settings/rows/ so the overnight siblings never edit one file. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-25-analysis
    content: "Overnight: the offline run starts at step 1 from main in analysis/ only, then rebases onto pr-24's branch, its base, and adds the src/ part. Figma's COLOR metrics (colorfulness, harmony, colour entropy) and DECAY metrics (LPIPS drift and SSIM similarity against frame 01, CLIP-IQA quality) with Figma's formulas, the narrative's measures stored hidden, RAM++ tags and Grounding DINO boxes from pinned Hugging Face revisions over all 50 stills on the CPU, metrics.json with the hover-card text, and a /dev/analysis/ page. The digest of Leo's Figma file is internal/figma-digest.md in the Project store. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: vision-draft
    content: "Alt text only, overnight from main: a gemini-4-neon-xhigh worker writes F_Alt for the 50 stills into frames.json, and Leo corrects it. Label counts and boxes come from pr-25's RAM++ and Grounding DINO run. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Model: gemini-4-neon-xhigh."
    status: pending
  - id: pr-24-wheel
    content: "Overnight step 2, base pr-23's branch. The kit's page wheel is the analyzer's only timeline; the strip, reel, skimmer and tiles move to src/demo/ at /demo/. The transport's previous, play and next keys go: the wheel's keys step and a long press shuttles, and Space plays. Each frame holds for play.frameMs (1000 ms, never below 500) and crossfades over image.fadeMs (150 ms), and a step or page tap crossfades to its target. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-28-intro-polish
    content: "Overnight step 2, base pr-23's branch. Intro feedback with the named kit parts: Magic UI blur-fade and number-ticker for the counter with no /50, prompt-kit thinking-bar with text-shimmer, a gray skeleton loader, the prompt's FLIP into the thread, Magic UI animated-list rows, the 問 Gemini placeholder, one 24 px radius, and the scroll-based-velocity speed blur and warp from round 5. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-26-panel
    content: "Overnight step 3, base pr-25's branch, started on pr-24's head with fixture JSON. Leo's Figma analyzer: the split arrangement (player card with the stage and wheel row beside the AI-50 HERMENEUTICS panel card) and the phone sheet arrangement (top bar, stage, wheel, peeking Vaul sheet that shrinks the stage when pulled up). The dark screen with COLOR, DECAY and LOGS tabs, three readouts with kit hover cards, MetricChart, the FRAME and FINDING list on the kit LCD, the LOUPE, BBOX and ABOUT toggle group, the dev chevron, and the BBOX overlay. Removes the LCD, the transport row and the inspector. The digest of Leo's Figma file is internal/figma-digest.md in the Project store. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-29-outro-pan
    content: "Overnight step 4, base pr-26's branch. Outro: the 50 images gather into one seeded stack with frame 01 on top, breathe under an anchored Start Analysis label, and a tap on the stack or the label pans the camera down 100dvh from the Gemini scene to the analyzer while frame 01 flies to the stage. Skip runs a short pan. The stack-grid moves to /demo/outro/. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-10-touch-zoom
    content: "Overnight step 4, base pr-26's branch. Phones and tablets: pinch zoom and pan on the media only, capped, double tap to a fixed zoom and back to fit, no zoom controls, and the LOUPE toggle showing a fixed loupe that a tap dismisses. The UI cannot be zoomed, built with touch-action only, proven on Leo's iPad Pro and iPhone 16 with the probe's zoom page. The digest of Leo's Figma file is internal/figma-digest.md in the Project store. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-11-annotate
    content: "Overnight step 4, base pr-26's branch. Record in developer mode on desktops: it pauses, stamps the anchor and opens a one-line field (Enter saves). A double tap edits a finding in place (Enter saves, Shift+Enter adds a paragraph), Mark area sets its loupe, and a Labels folder in the pane edits Leo's labels and their Grounding DINO phrases. Saves go to notes.json under pnpm dev or to an exportable draft on previews. The digest of Leo's Figma file is internal/figma-digest.md in the Project store. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Review-gated. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: pr-27-narrative
    content: "Overnight step 4, base pr-26's branch. Land docs/artistic-narrative.md from the Project store in the repo's README and the About copy, with every figure backed by measures.json and every phrase about the UI matching the shipped panel. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Model: claude-opus-5-5-high."
    status: pending
  - id: pr-22-launch-prep
    content: "Overnight step 4, base pr-26's branch, rebased onto main before it merges last on Leo's go. Compile developer mode out of the production build, the Workers Builds deploy of main: no dev chevron, no ?devmode=true, no Stats.js, Tweakpane, Record, /dev/, /demo/ or /probe/ pages. Preview builds and pnpm dev keep them. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Model: claude-opus-5-5-high."
    status: pending
  - id: verify-each-pr
    content: "Before Leo merges, rerun each PR's local evidence (tsc -b, vitest run, its targeted Playwright tags) on its head after any rebase, and update the evidence block in its body. Model: claude-opus-5-5-high."
    status: pending
  - id: leo-device-runs
    content: "Leo opens the probe page on his iPhone 16 (iOS 27.2.1) in Safari and in Chrome and on his iPad Pro 11-inch (2nd generation, latest iPadOS) in Safari, taps Run, and sends the JSON. At pr-24, pr-26, pr-10 and pr-18, with the zoom page at pr-10 and pr-18."
    status: pending
  - id: leo-about-copy
    content: "Leo signs off the README and About copy that pr-27 lands from docs/artistic-narrative.md, and names the creators."
    status: pending
  - id: leo-settings-export
    content: "From pr-24 on, Leo tunes values in dev mode and either saves them as defaults under pnpm dev or sends an exported settings file from a preview. Each lands as new defaults in the next PR."
    status: pending
  - id: pr-18-polish
    content: "After Leo merges pr-23 to pr-29, pr-10 and pr-11, base main. Reduced motion, focus, contrast, VoiceOver walkthrough, the full web design and motion review, interruption pass, flash check, byte budget, time to ready, full suite in the 5 device projects plus touch-throttled, and Leo's settings, delight toggles, answers to the defaults and JPEG quality picks as defaults. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Model: claude-opus-5-5-xhigh."
    status: pending
  - id: leo-notes
    content: "From pr-11 on, Leo writes his findings with Record in developer mode, under pnpm dev or on a preview."
    status: pending
  - id: pr-21-notes
    content: "Base main, after pr-11 merges and leo-notes. Land Leo's findings in place of the placeholders and rerun the findings checks. The PR body carries local evidence (tsc -b, vitest run, targeted Playwright) and its Workers preview URL. Model: claude-opus-5-5-high."
    status: pending
  - id: public-launch
    content: "On Leo's explicit go, merging pr-22 makes the Workers Builds deploy of main the public site without developer mode."
    status: pending
---

# HK-Maxxing site plan

## Concept

*Damnatio memoriae* is the Roman erasure of a person from public memory. In HK-Maxxing the erasure works by excess.

Leo gave Gemini's Nano Banana Pro one prompt: "A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing." Then he sent "Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong" again and again. Fifty images came back. Each round piles on more Hong Kong until the image glitches and the city turns into a caricature of itself. Fifty answers 五十年不變, the promise that Hong Kong would stay unchanged for fifty years.

The site replays the fifty rounds as a fake Gemini chat. Then a camera pan carries frame 01 down into an analyzer built on Leo's Figma file, where a visitor can step through the overwrite frame by frame, magnify any corner of it, read how its colour and its likeness to frame 01 decay, see where a tagger finds neon signs, characters and lion dancers, and read Leo's forensic findings on what each frame shows and what it has lost.

This build covers one series: Hong Kong on Nano Banana Pro.

## The experience this plan builds

1. **Intro.** The seed prompt types itself into the composer of a fake Gemini UI built from prompt-kit parts, one character at a time behind a caret, over a "問 Gemini" placeholder. A small "Skip intro" button at the bottom right goes straight to the analyzer at any point. The Send button breathes under a soft glow. A tap sends it: the prompt flies from the composer into the thread, a "Thinking" bar shimmers, a gray placeholder becomes a blurred preview, and image 01 develops top to bottom while the round counter fades in and rolls to 1. The "Try harder" prompt types in and Send breathes again. A tap produces image 02. From round 3 the UI taps Send by itself, and rounds 3 to 50 run on an accelerating fast-forward. From round 5 the thread blurs and stretches with its speed. At round 50 the images gather into one stack with frame 01 on top. The stack breathes under a "Start Analysis" label until a tap. Then the camera pans down from the chat into the analyzer while frame 01 flies onto the stage.
2. **Analyzer.** Leo's Figma layout, built from the spec-01 hardware kit. On tablets and desktops two cards sit side by side on a pale page. The player card holds the stage in the kit's display bezel above the page wheel, with previous and next beside it. The panel card, headed "• AI-50 HERMENEUTICS", holds a dark screen with COLOR, DECAY and LOGS tabs, the model's name at the right, three readouts and a line chart. Under the screen sit the FRAME | FINDING list of Leo's findings, then the LOUPE, BBOX and ABOUT toggles, with Record beside them in developer mode on desktops. On a phone, BBOX and LOUPE sit at the top left and DEV and ABOUT at the top right. The stage and the page wheel fill the screen, and a sheet peeks from the bottom. Pulled up, the sheet shrinks the image and shows the readouts, the prompts and the findings, without the chart. Each frame holds for one second and crossfades into the next. Space plays and pauses, the arrows and the wheel's keys step one frame, and a long press on either shuttles.
3. **Looking closer.** On a desktop, the LOUPE toggle or a click on the image scales a magnifier in with a slight bounce. It drags anywhere on the image and keeps its place, and a click on it hides it. Hovering the image breaks it into pixel blocks under the pointer as a cue that it responds. BBOX draws the boxes that a tagger and a detector found on the frame under the playhead, each with its label. On phones and tablets, a pinch zooms and pans the media inside the stage, and a double tap zooms to a fixed level and back, as in Photos. LOUPE shows a fixed magnifier that a tap dismisses. The controls cannot be zoomed.
4. **Metrics and findings.** COLOR shows colourfulness, colour harmony and colour entropy. DECAY shows drift and similarity against frame 01 and a visual quality score. Each readout opens a hover card that says what it measures and how. The chart draws the tab's three metrics across all 50 frames with the playhead, and on DECAY it ticks the rounds where the image breaks from the one before. LOGS lists the 50 prompts and follows playback. Findings follow playback, jump the playhead to their frame, and open the loupe on any area Leo marked.
5. **Images only.** Every transition is a crossfade between two stills. There is no video and no sound. The HK full play is 49 × 1 s = 49 s.
6. **Developer mode.** With `?devmode=true` in the URL, a DEV chevron at the right edge, or DEV in the phone's top bar, opens Stats.js and a collapsible Tweakpane. The pane holds every tunable decision, Leo's labels and the delight toggles. In developer mode Record writes findings to the repo, and a double tap edits one in place. The strip, reel and stack-grid demos stay buildable at `/demo/`. Developer mode comes out of the production build at the public launch.
7. **Later.** After the first full play, six neon view buttons fade in to switch city and image model, and a pan back up returns to the chat. This plan builds the data and the seams for them, not the features.

## Decisions

- **Framework.** React 19 + Vite. ui-sdk's React package needs React 19, GSAP ships `useGSAP` for React cleanup, and Vite emits a static `dist/` that Cloudflare Workers serves as static assets with no server code. Tailwind v4 utilities style the copied prompt-kit and delight parts ([Gemini UI: prompt-kit](#gemini-ui-prompt-kit)).
- **Player chrome.** ui-sdk parts dressed in the spec-01 hardware kit, not a player library. A timeline of 50 fixed frames is a page wheel, far less than an editor. The survey below backs this, and [UI kit: spec-01](#ui-kit-spec-01) says what the kit supplies and where it does not fit.
- **three.js** draws the stage canvas, used directly without React Three Fiber, so the frame loop never goes through React. The stage also draws the loupe lens, the pixelated hover cue and the touch zoom as passes and uniforms on the same canvas. The outro runs in its own short-lived three.js layer.
- **Motion engines.** Each animated element has one owner. Theatre.js owns authored sequences that Leo tunes by hand in its studio: the intro timing and the speed ramp. GSAP owns state-driven motion: the typed prompt, the breathing glow, the counter's roll, the prompt's flight into the thread, the thread's speed blur and warp, the outro's gather and pan, the frame crossfade, the loupe's scale-in, the double-tap zoom, tab transitions, the tab highlight, the "+" label, and About's morph and scramble. Vaul owns its own sheet on phones. Motion (`motion/react`) is not installed: the delight parts written for it are rewritten on GSAP ([Delight libraries](#delight-libraries)).
- **Theatre.js** is pinned at `@theatre/core@0.7.2`, the latest public release (May 2024). `@theatre/studio` is AGPL and loads only in dev behind `import.meta.env.DEV`. Exported keyframes live in `src/motion/theatre-state.json`.
- **ui-sdk** supplies the behavior under every kit part: `Pagination` (the page wheel), `Tabs` (the screen's tabs), `Toggle` and `ToggleGroup` (LOUPE, BBOX and ABOUT), `HoverCard` (the readouts' cards), `Listbox` (the findings and the prompts), `Button`, `Drawer` (the pane on phones, and the sheet when `delight.vaul` is off), `Dialog` (About), `Tooltip` (shortcut hints), `Scroll Area`, and `registerShortcut` for keys. No hand-rolled `role=` attributes on ui-sdk parts. Pinned at `@ui-sdk/react@0.1.0-beta.25`, which exports every one of them. The intro loads no ui-sdk: its Send and "Skip intro" are native buttons, which keeps ui-sdk's 14.6 KB gzip for a `Button` alone out of the first chunk.
- **Icons.** Material Symbols Outlined, weight 300, optical size 24, fill 0, grade 0, drawn at 24 px. `scripts/fetch-icons.ts` downloads `symbols/web/<name>/materialsymbolsoutlined/<name>_wght300_24px.svg` from `google/material-design-icons` (Apache-2.0) at a pinned commit, for the names in `src/app/icons/icons.json`. The SVGs are committed and inlined as React components with `fill="currentColor"` and `aria-hidden="true"`. There is no icon font, so nothing flashes while a font loads and no request leaves the site. The npm package `@material-symbols/svg-300` ships optical size 48 only, so it does not meet the spec. The kit's own icon component is replaced by an adapter onto these SVGs.
- **Typed prompt.** GSAP SplitText, not Pretext, Magic UI's typing animation or Fancy Components' typewriter. See [Typed prompt and Pretext](#typed-prompt-and-pretext).
- **Gemini UI.** prompt-kit parts copied as source, set in Google Sans Flex, with Gemini's light and dark surfaces. See [Gemini UI: prompt-kit](#gemini-ui-prompt-kit).
- **Delight libraries.** Effects after Vaul, Magic UI, Fancy Components, motion-primitives and prompt-kit, each behind a pane toggle. Vaul is installed. The rest are copied and animated by GSAP. See [Delight libraries](#delight-libraries).
- **Settings.** Every layout, interaction, motion and look value lives in one typed registry, `src/settings/registry.ts`, with its defaults in `src/settings/defaults.json`. The demo timelines keep their rows in `src/demo/settings.ts`. Tweakpane renders the pane from the registry inside developer mode. See [Settings registry and Tweakpane](#settings-registry-and-tweakpane).
- **Developer mode.** One way in: `?devmode=true` shows the developer mode chevron. Without the flag there is no chevron, no dev code is requested, and no saved setting applies. Every build honors the flag until pr-22, which compiles developer mode out of the production build before the public launch. See [Developer mode](#developer-mode).
- **Images only.** Leo's decision for the launch. Every transition is a crossfade between two stills on the three.js stage. There is no video mode, no clip pipeline, no ambient audio and no mute key. pr-23 removes what main carries of them.
- **Devices and browsers.** The real devices are Leo's iPhone 16 on iOS 27.2.1, in Safari and in Chrome, and his iPad Pro 11-inch (2nd generation) on the latest iPadOS, in Safari. The probe records each device's OS version with its results. Chrome on iOS uses WebKit in Hong Kong, so the two share an engine, but their toolbars leave different heights, so both are tested (inferred: Apple allows other engines only in the EU and Japan). The desktop target is the latest Chrome and Safari on a Mac. There is no Android target. The support policy is the latest two major versions of Safari (macOS, iOS and iPadOS), Chrome and Firefox. Every API the plan uses is in all of them except `scrollend`, which arrived in Safari 26.2. Settle detection therefore uses a scroll-idle timer everywhere, with one code path.
- **Hosting.** Cloudflare Workers static assets, configured in `wrangler.toml`, with Workers Builds deploying from the repo. A push to `main` deploys production at `https://hk-maxxing.shuffleo.workers.dev`, and every other branch gets a preview URL. Every asset is served same-origin, so WebGL textures need no CORS setup. `public/_headers` marks hashed media immutable. Until pr-22 merges, the production URL also answers `?devmode=true`, so it stays unshared until public-launch.
- **Timeline math.** A view's timeline is its `V_Rounds` frames at `play.frameMs` each, 1000 ms by default. Frame `r` sits at `(r - 1) × play.frameMs`, so frame 50 sits at 49 000 ms. The chart's x axis and the findings count frames, not milliseconds, so retiming `play.frameMs` moves nothing that points at a frame.
- **Analysis.** Every metric, tag and box is computed offline by Python in `analysis/`, on a CPU worker VM or Leo's Mac, and only its JSON output is committed and shipped. The Workers build and the test suites never run it; the unit tests parse its output and check it against the stills. Tags come from RAM++ and boxes from Grounding DINO grounded on those tags, both downloaded from Hugging Face at pinned revisions (Leo's decision). See [Analysis: metrics, tags and boxes](#analysis-metrics-tags-and-boxes).
- **Safety.** The intro and outro can be skipped at any point (WCAG 2.2.2), and they never flash more than 3 times in a second (WCAG 2.3.1). The auto rounds hold a 200 ms floor between images, and a flash check measures the intro through the pan.
- **Agent skills.** Eight chosen skills are installed in Leo's personal skills for every agent. Leo's spec wins wherever a skill disagrees, per the override list in the skills README. See [Skills for PR workers](#skills-for-pr-workers).

### Intro motion from the kits

Leo's intro feedback, each item mapped to the kit component it follows. Every source is MIT and was read at its source on 15 Dec 2026: `ibelick/prompt-kit` `components/prompt-kit/{thinking-bar,text-shimmer,prompt-input}.tsx`, `magicuidesign/magicui` `registry/magicui/{blur-fade,number-ticker,animated-list,scroll-based-velocity}.tsx`, and `ibelick/motion-primitives` `components/core/{sliding-number,morphing-dialog}.tsx`. As with the other delight parts, the markup, classes, props and timings are copied, and any Motion code is rebuilt on GSAP. pr-28 builds them.

| Feedback item | Kit component | What the site builds | Toggle, default |
|---|---|---|---|
| The counter appears with the first image | Magic UI `blur-fade` | Opacity and a 6 px rise on GSAP when image 01 lands. blur-fade also animates `filter: blur`, which is left out under the motion rules. | part of `delight.ticker` |
| The counter rolls up | Magic UI `number-ticker`: a Motion spring (damping 60, stiffness 100) over `tabular-nums` digits | The same spring on GSAP, rolling to each new round. It replaces the split-flap `Counter`, and "/50" is hidden. motion-primitives `sliding-number` is the second look, per digit. | `delight.ticker`, on. Off: the number changes in place. |
| Thinking before each image | prompt-kit `thinking-bar` with `text-shimmer` | The bar with the label "Thinking" and no stop key, for rounds 1 and 2 and shortened on the auto rounds. text-shimmer animates `background-position` on that one short label, the one repaint the motion rules allow (IN22). | `delight.thinking`, on. Off: a static "Thinking". |
| Image loader | None of the kits ships one: prompt-kit's `Image` renders a finished image, and its `Loader` is a spinner | A gray skeleton at the image's ratio, then the `thumb` under a static blur, then IN5's sharp band (IN16) | fixed |
| The prompt moves into the thread | motion-primitives `morphing-dialog`'s shared layout | A manual FLIP on GSAP core: the composer's text box measures, the bubble mounts, and the text travels by transform from the first box to the second | part of `delight.rows` |
| Rows enter and leave the thread | Magic UI `animated-list` item: a spring scale from the top edge with opacity | GSAP `scale` from `intro.rowScale` to 1 from the top edge, with opacity | `delight.rows`, on. Off: rows appear at once. |
| Placeholder while loading | prompt-kit `PromptInputTextarea`'s placeholder | "問 Gemini" while the composer is empty | fixed |
| One radius | prompt-kit composer's `rounded-3xl` | One 24 px token for the composer, the bubbles and the images, with `corner-shape: squircle` where the browser supports it | fixed |
| The thread speeds up | Magic UI `scroll-based-velocity` | The thread's translate follows the ramp's velocity. A static, vertically blurred SVG copy of the thread sits on top and fades in by opacity with speed, and the thread and the composer stretch by `scaleY` and lean by `skewY` from round 5 (IN21). The blur itself never animates. | `delight.speedBlur`, on. Off: the thread moves without blur or warp. |

### Typed prompt and Pretext

Checked on 13 Dec 2026: `chenglou/pretext`, npm `@chenglou/pretext` 1.0.0 (published 14 Oct 2026), MIT, about 51k stars, last push Nov 2026. Its README calls it a "Pure JavaScript/TypeScript library for multiline text measurement & layout". `prepare(text, font)` and `layout(prepared, maxWidth, lineHeight)` return a paragraph's height and line count without DOM reflow, and `layoutWithLines` and `walkLineRanges` hand back line ranges for drawing text on canvas, SVG or DOM. It does not animate. It needs the web font loaded before `prepare`, font sizes in px, and a named font, because `system-ui` measures wrong on macOS. Measured gzip is 39.4 KB.

The verdict is to skip it. A typed prompt needs no text measurement. With GSAP SplitText, the whole prompt sits in the composer from the first frame, split into characters that start hidden (`visibility: hidden`) and turn visible one by one. The composer therefore has its final height before the first character shows, with no layout shift, and nothing has to be measured. SplitText costs 3.2 KB gzip on top of the GSAP core the site already ships. Its `aria: "auto"` option labels the parent with the full text and hides the character spans, so a screen reader reads the prompt once and whole. Pretext would earn its 39.4 KB only if the prompt were drawn on the three.js canvas, or if the chat thread needed virtualizing, and 50 bubbles do not. GSAP's TextPlugin was also rejected: it rewrites the element's text, so the composer would grow line by line as the text types.

Leo also offered Magic UI's typing animation and Fancy Components' typewriter, and asked for the simplest. Both set the element's text to a growing slice of the string each tick, so the composer would grow as it does with TextPlugin, and both import Motion, which the site does not install. The SplitText typing is the simplest of the three here: it reuses GSAP and needs no layout work. It takes Magic UI's three caret styles and its blink (IN3), and `delight.typing` turns it off (DL1).

## UI kit: spec-01

Checked on 14 Dec 2026. `shuding/spec-01`, MIT ("Copyright (c) 2026 Shu Ding"), created 13 Nov 2026, last commit `b8f91b6` on 14 Nov 2026, 161 stars, one author. Its README: "A hardware theme for Vercel UI SDK… Every control here is a Vercel UI SDK component underneath." It ships as a shadcn registry at `https://spec-01.vercel.app/r/registry.json` with 122 items: the `hardware` skin, 61 components, 52 examples and 7 devices. The skin is plain CSS scoped to `[data-skin="hardware"]` with `data-kit` hooks, no Tailwind. Every item depends on `hardware`, which installs the `<Hardware keyColor={{ l, c, h }}>` root (an OKLCH key color), the skin CSS, and page-wide behaviors: haptics, synthesized interaction sounds, a block caret, keyboard-only focus rings and Safari's Tab order.

**What the site uses, against Leo's list.**

| Leo asked for | Kit part | Where |
|---|---|---|
| Display frame | `Display` with `aspect` set to the view's ratio, `"56 / 75"` for HK | the stage: the three.js canvas sits in the display screen, inside the 11 px black bezel; and the panel's dark metrics screen |
| LCD monitor | `Lcd` with the `hardware-item-list.css` rows | the findings list, FRAME and FINDING, as Figma draws it |
| Buttons | `Button`, `Toggle`, `Toolbar` | the wheel's previous and next keys, Record, Close, the dev chevron, and the LOUPE, BBOX and ABOUT toggle group; Send stays Gemini's |
| Tabs | `Tabs` | COLOR, DECAY and LOGS on the panel's screen, with motion-primitives' sliding highlight as an option (DL5) |
| Pagination | `PageWheel` over ui-sdk `Pagination` | the analyzer's only timeline, under the stage (Figma's "component: pagination") |
| Everything else | `Hover Card`, `Drawer`, `Dialog`, `Tooltip`, `Scroll Area` | the readouts' cards, the phone pane and the sheet with DL3 off, About, shortcut hints, lists |

**How it is installed.** `scripts/vendor.ts` copies the source of the items above from `shuding/spec-01` at a pinned commit into `src/kit/`, rewrites `@/registry/hardware/` imports to `@/kit/`, keeps the MIT notice in `src/kit/LICENSE`, and records the commit and item list in `src/kit/VENDOR.md`. The shadcn CLI is not used, for two reasons. The items declare `@ui-sdk/react@0.0.0-20261111125312.ga16c1d57`, a snapshot that npm does not have (404), so `shadcn add` cannot install them as published. And the CLI expects a shadcn project with `components.json`. The vendored copies run on `@ui-sdk/react@0.1.0-beta.25`: every one of the 34 ui-sdk exports they import exists in beta.25, checked by importing each one, and `tsc` checks their props. An upstream update is a rerun of the script at a newer commit. The same script copies the prompt-kit parts and Magic UI's blur into `src/vendor/`, reading one file per source in `scripts/vendor/` with its repo, commit, files and rewrites.

**Where it does not fit, and what the plan does.**

1. **Light panels.** The kit is built from light molded panels and has no dark theme. Leo's Figma file uses it as it is: light cards on a pale page, with the stage and the metrics screen in dark displays, so the images and the readouts still read against black.
2. **The kit's `Device` shell zooms a whole device down to fit a narrow page instead of reflowing it.** The site does not use `Device`. Kit parts sit in Figma's two arrangements.
3. **Icons.** The kit's `icon.tsx` imports `@carbon/icons-react`. Leo's spec is Material Symbols. The vendor script replaces `icon.tsx` with an adapter that keeps the kit's `<Icon name>` API and maps each kit name the vendored items use (`prev`, `next`, `chevron-down`, `info`, `close`, `plus`, `minus`, `more`, `check` and the rest) to a Material Symbols SVG. It fails on an unmapped name. Carbon is never installed.
4. **Font.** The skin's font is Spec Mono, the kit's own subset font, which the site self-hosts as woff2 and preloads, with no third-party request (`src/kit/VENDOR.md`). It has no CJK glyphs, so labels such as 招牌 and 舞獅 fall back to the system's CJK font, PingFang HK on Apple devices (inferred). Leo's Figma captures show Azeret Mono, and the site keeps Spec Mono at Figma's sizes and tracking (LK6, a default for Leo to confirm).
5. **Sounds and haptics.** The skin plays a synthesized click on every press and fires the iOS haptic through a hidden switch. The site has no audio, so the kit's sounds are off, and `look.haptics` keeps the haptic.
6. **Motion.** The kit's eases never overshoot ("mechanisms move rather than springs"). Leo asked for a slight bounce on the loupe, so that motion overshoots, and so do the delight effects he turns on that carry a small bounce from their libraries (DL5, DL7). Everything else uses the kit's `--ease-detent` and `--ease-settle`.
7. **Weight.** All skin CSS is 453 KB raw and 170 KB gzip, of which 106 KB gzip is base64 texture PNGs in `hardware-textures.css`. The intro imitates Gemini and does not use the kit, so the kit CSS ships in the analyzer chunk and loads during the intro's 30 s. The site imports only the skin files the used parts need, against a budget of 60 KB gzip for analyzer CSS. If the textures break it, the build moves them into hashed PNG files.
8. **Target size.** Some kit parts draw smaller than 40 px; the devices' checkboxes are 30 px tall. Every control keeps a 40 × 40 active area by padding its hit area, and the layout spec measures it.
9. **Upkeep.** The kit is a month old with one author. Vendoring means the site owns its copy and never breaks on an upstream change.
10. **Delight effects that overlap the kit.** motion-primitives' sliding highlight can replace the kit Tabs' indicator (DL5, off by default), and Vaul can replace the kit-skinned ui-sdk `Drawer` on phones (DL3). Each is a pane toggle, so Leo keeps the kit wherever an effect clashes with it. Delight parts inside the `<Hardware>` root take the kit's colors, font and eases through its CSS variables, and Tailwind supplies only layout utilities there.

The fake Gemini UI does not use the kit, because it imitates Gemini. The outro's camera pan carries frame 01 from the Gemini look down into the hardware look.

## Gemini UI: prompt-kit

Checked on 14 Dec 2026. prompt-kit (`ibelick/prompt-kit`, [prompt-kit.com](https://prompt-kit.com)) is a set of chat UI parts for AI apps, MIT, 3.2k stars, last push Sep 2026. It ships as a shadcn registry of React 19 components on shadcn/ui and Tailwind v4. Leo asked for it so the fake Gemini UI looks real. The site copies the parts it needs as source, as it does the kit, and keeps their markup, classes and proportions.

| prompt-kit part | Where | What changes |
|---|---|---|
| `PromptInput`, `PromptInputActions`, `PromptInputAction` | the composer and its action row | The textarea becomes a display element that holds the typed prompt (IN1), because nobody types into it. The shadcn `Textarea` and `Tooltip` imports are dropped. Send and "Skip intro" are native `<button>`s with Material Symbols icons. |
| `Message`, `MessageContent` | the prompt bubbles and the image replies | The Markdown renderer and the avatar are removed. A bubble holds its round's prompt as plain text, or its image. |
| `ChatContainer` | not used | It scrolls the thread with `use-stick-to-bottom`. The thread moves by transform instead (pr-13). |
| `ThinkingBar`, `TextShimmer` | the "Thinking" label before each image (IN22) | Copied. The shimmer animates `background-position` on one short label, the one repaint the motion rules allow. `Loader` is not used: the skeleton and the develop reveal (IN16, IN5) show progress. |

- **Look.** Gemini's own surfaces in light and dark (IN13), Google Sans Flex (IN14), the rounded composer, and the disclaimer row under it, where "Skip intro" sits (IN10).
- **Tokens.** shadcn's color tokens (`background`, `foreground`, `muted`, `primary`, `input` and the rest) are CSS variables scoped to `[data-skin="gemini"]`, one set per scheme. Tailwind's `dark:` variant keys off `data-scheme`, which IN13 sets, not off the system query.
- **Styling.** Tailwind 4.3.5 through `@tailwindcss/vite`, utilities only. Preflight is left out, because it would restyle the kit and ui-sdk. `global.css` orders the cascade as ui-sdk's layer, then Tailwind's `theme` and `utilities` layers, and the kit CSS stays unlayered, so it keeps its specificity inside the editor. A reset scoped to `[data-skin="gemini"]` gives the copied parts the `box-sizing`, zero margins and `border: 0 solid` their classes expect from preflight. `cn` is `clsx` alone (0.25 KB gzip) without `tailwind-merge` (9 KB), so no part is ever given two classes for the same property.
- **Cost.** The copied parts add about 2 KB gzip of JS to the first chunk (inferred), and the intro's CSS, Tailwind included, stays under 15 KB gzip (pr-12's perf box).

## Delight libraries

Checked on 14 Dec 2026, each link read at its source. Leo asked for these effects, each behind an on and off switch in the pane, because some may clash with the kit. Every source is MIT.

| Effect | Source | What the source does | What the site does | Toggle, default |
|---|---|---|---|---|
| Phone sheet for the panel | `emilkowalski/vaul` 1.1.2 (npm, Dec 2024; repo pushed Dec 2026, 8.9k stars), peers React 16.8 to 19 | Radix Dialog, CSS transforms, its own drag with snap points | Installed as shipped (DL3) | `delight.vaul`, on |
| Blur at the end of the findings list and LOGS | Magic UI `progressive-blur` (24k stars) | Eight stacked `backdrop-filter` layers under masks, up to 64 px, plain CSS | Copied, the strongest layer capped at 16 px (DL4) | `delight.blur`, on |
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

- In the sheet arrangement it holds the panel as Figma draws it: peeking with the header, pulled up over the shrinking stage, with Close in its header (L8, L9, DL3). A tap or an upward drag pulls it up, and a downward drag or Close minimises it.
- It is non-modal, so the stage and the wheel stay live and a tapped finding shows in view. It has no backdrop.
- It loads lazily, in the sheet arrangement only, while `delight.vaul` is on, and costs 23.6 KB gzip with Radix Dialog. With the toggle off, the kit-skinned ui-sdk `Drawer` holds the panel in the same two states. The developer mode pane opens in a ui-sdk `Drawer` either way.
- It sets `touch-action: none` on its sheet, which blocks page zoom as ZM7 needs. The lists inside it scroll with their own `pan-x pan-y`.
- It does not read `prefers-reduced-motion`, so a CSS override shortens its slide to `a11y.reducedFadeMs`. Its body styles are off (`noBodyStyles`), because the page never scrolls.

**Progressive blur.** The findings list and LOGS fade their bottom edge under the blur while more rows sit below. It is plain CSS: stacked `backdrop-filter` layers under masks, the strongest capped at 16 px, inside the 20 px rule for static blurs. Each list pads its end by the blur's height, so the last row always scrolls clear, and the blur hides once the list reaches its end. It is off under `prefers-reduced-transparency` and `prefers-contrast: more`. A backdrop blur repaints as rows scroll under it, so pr-26's perf box measures list scrolling with it on, and Leo can turn it off if it costs frames on his iPhone.

**Vendoring.** `scripts/vendor.ts` copies the parts that run without Motion, prompt-kit's and Magic UI's blur, at a pinned commit into `src/vendor/<source>/`, with that repo's licence file as GitHub's licence API reports it and a `VENDOR.md` of repo, commit and files. It reads one file per source in `scripts/vendor/`, rewrites `@/lib/utils` to `src/vendor/cn.ts`, and fails if a copied file imports `motion/react`. The GSAP rebuilds are one file per effect, each headed by its source's MIT notice and using Material Symbols in place of `lucide-react`. They sit in `src/app/delight/`, except the "+" label, which sits with the stage overlays in `src/app/stage/`. One file per source and per effect keeps parallel PRs from editing the same file. The shadcn CLI is not used, for the same reasons as the kit. Installing Vaul departs from the skills README's override 4, as [Skills for PR workers](#skills-for-pr-workers) records.

## Data shapes

Dataset fields use short entity-prefix names: `P_` place, `M_` model, `V_` view, `F_` frame, `N_` note (a finding), `K_` note kind, `S_` stat event, `L_` stat label, `G_` measure and metric spec, `D_` detection run, `E_` frame tags. Every JSON file stays untyped until a valibot parser checks it at the fetch boundary. Code past the parser trusts the types.

Nothing assumes 50 frames, a 1 s frame or a portrait ratio. The frame count is `V_Rounds`, the frame time is `play.frameMs`, and the stage ratio is `V_AspectW:V_AspectH`.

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
interface Model {
	M_Id: ModelId
	M_Label: string          // "Nano Banana Pro"
	M_Tag: string            // "NANO-BANANA", the right label on the panel's screen
	M_Vendor: string
	M_Order: number
}

interface RegistryView {   // one row per published view
	V_Key: ViewKey
	V_Label: string
	V_Manifest: string       // "hk.nano-banana-pro/manifest.3fa9c1d2.json"
}
interface Registry { places: Place[]; models: Model[]; views: RegistryView[] }

interface View {
	V_Key: ViewKey
	V_Place: PlaceId
	V_Model: ModelId
	V_Label: string          // "Hong Kong · Nano Banana Pro"
	V_Rounds: number         // 50 here, any count of 2 or more
	V_AspectW: number        // 56, the stage box ratio
	V_AspectH: number        // 75
}

interface Frame {          // V_Rounds rows, generated by scripts/build-derivatives.ts
	F_Round: Round
	F_Prompt: string         // text the fake composer types for this round; LOGS lists it
	F_Alt?: string           // screen-reader description; "Round 07 of 50" when absent
	F_NatW: number           // native pixels, any size within 0.5% of the view's ratio
	F_NatH: number
	F_Hash: string           // sha256 of the master
	F_Src: { thumb: string; mid: string; full: string; zoom: string }
}

type Anchor = { round: Round; pos: number }
// pos runs 0 <= pos < 1 through the slot from `round` to the next frame; 0 is on the frame.
// The crossfade fills the slot's last image.fadeMs, so R07+0.50 still shows frame 7 at the default timing.
// Written in JSON as "R07" or "R07+0.50". The FRAME column shows the same text.

interface NoteKind { K_Id: string; K_Label: string; K_Color: string }
interface Note {           // a finding in the FRAME | FINDING list
	N_Id: string             // "n001"
	N_At: Anchor             // stamped from the playhead, written "R07" or "R07+0.50"
	N_Kind: string           // a K_Id
	N_Body: string           // one or more paragraphs, separated by a blank line
	N_Area?: Area            // the loupe a viewer sees when they tap the finding
}

interface StatLabel {
	L_Id: string             // "neon-sign", or "tag:neon-light" for a RAM++ tag
	L_Name: string           // "Neon 招牌", or RAM++'s English tag name
	L_NameZh?: string        // RAM++'s Chinese tag name, tags only
	L_Kind: "count" | "tag"  // count: one of Leo's labels; tag: a RAM++ tag
	L_Src: "hand" | "ram"    // who named the label: Leo, or RAM++
	L_Prompt?: string        // Grounding DINO phrase, English, lowercase: "neon sign". Required on counts.
	L_Color: string          // its box and chip color
}
interface StatEvent {      // one row per box on a frame
	S_Label: string          // an L_Id
	S_At: Anchor             // on a frame, so pos must be 0: "R07"
	S_Box?: Box              // where it is
	S_Conf?: number          // Grounding DINO box score 0..1, absent on hand events
	S_Src: "gdino" | "hand"  // who placed it; a rerun replaces only "gdino" events
}

interface DetectRun {      // one per tags.json, written by analysis/ground/run.py
	D_Tagger: string         // "xinyu1205/recognize-anything-plus-model@84d4aee3a0265c4e0df1f714f0572011d1bf2ec3:ram_plus_swin_large_14m.pth"
	D_TagCode: string        // "xinyu1205/recognize-anything@7cb804a8609e9f4b1a50b7f31436d2df40bb9481"
	D_TagSize: number        // 384
	D_TagTok: string         // "google-bert/bert-base-uncased@86b5e0934494bd15c9632b12f734a8a67f723594"
	D_Detector: string       // "IDEA-Research/grounding-dino-base@12bdfa3120f3e7ec7b434d90674b3396eccf88eb:model.safetensors"
	D_BoxThr: number         // 0.25
	D_TextThr: number        // 0.20
	D_NmsIou: number         // 0.5
	D_Libs: Record<string, string>   // { python, torch, torchvision, transformers, timm }
	D_Device: "cpu" | "cuda" | "mps"
	D_At: string             // when the run finished, ISO 8601 with its offset
}
interface FrameTags {      // one per frame, every RAM++ tag above its threshold
	E_At: Anchor             // "R07"
	E_Hash: string           // sha256 of the master it ran on, equal to F_Hash
	E_Tags: { id: string; score: number }[]   // id is a tag L_Id; score is RAM++'s sigmoid 0..1
}

interface Measure {        // one per metric, written by analysis/measure.py, or by hand
	G_Id: string             // "colorfulness"
	G_Src: "script" | "hand"
	G_Method: string         // "Hasler-Susstrunk M on sRGB 0..255 at 896 × 1200"
	G_Values: number[]       // V_Rounds values, index = round - 1
	G_Fit?: string[]         // harmony only: the winning Matsuda template per frame, "i" to "X"
}
interface MetricSpec {     // content/metrics.json, the same for every view
	G_Id: string
	G_Name: string           // the readout label, "Colorfulness"
	G_Tab: "color" | "decay" | "contrast" | "hidden"
	G_Order: number          // position on its tab and line on its chart
	G_Unit: "" | "%" | "bits"
	G_Digits: number         // decimals on the readout
	G_Color: string          // its line on the chart
	G_What: string           // hover card: what it measures, one sentence
	G_Formula: string        // hover card: how, in plain text
	G_High: string           // hover card: what a high value means
	G_Low: string            // hover card: what a low value means
	G_Cite: string           // hover card: the source paper or library
	G_Alias?: string         // the narrative's name, "bake", for panel.names
}

interface ViewManifest {   // public/media/<ViewKey>/manifest.<hash>.json
	view: View
	frames: Frame[]
	noteKinds: NoteKind[]
	notes: Note[]
	statLabels: StatLabel[]  // Leo's labels and RAM++ tags together
	stats: StatEvent[]       // their boxes together
	measures: Measure[]
	metrics: MetricSpec[]
	frameTags: FrameTags[]
	run: DetectRun
}
```

Parse-time checks: `frames` has `V_Rounds` rows in order, and every frame matches the view's ratio within 0.5%. Every anchor names an existing round, and every stat and frame-tag anchor sits on a frame. Every `Box` lies inside 0..1, every `Area` has `0 < r <= 0.5` and `1 <= zoom <= loupe.zoomMax`, every `S_Conf` and tag score lies in 0..1, every measure has exactly `V_Rounds` finite values, and `G_Fit`, when present, has `V_Rounds` template names. Every `S_Label`, `N_Kind` and `E_Tags` id resolves, every count label has an `L_Prompt`, and every metric spec on a tab names a measure that exists. Every `D_` revision is a full 40-character commit hash. Every `E_Hash` equals its frame's `F_Hash`, so a still that changes after the analysis ran fails the build with a message naming `pnpm analysis`.

**Anchors survive retiming.** Findings, stats and frame tags point at a round plus a position through the slot after it, never at milliseconds. `buildTimeline(V_Rounds, frameMs)` resolves anchors to `Ms` at load. If Leo sets `play.frameMs` to 2000, every finding still lands on the same picture.

**Boxes and areas are in frame units.** A `Box` or an `Area` is a share of the frame, never of the stage or the screen, so it survives every tier, every layout, the touch zoom, and frames 01 to 12 being 896 wide while 13 to 50 are 1792 wide.

**Transport events.** The engine emits transport events through `player.onTransport(fn)`: `{ type: "play" | "pause" | "seek" | "scrub-start" | "scrub-end" | "rate" | "ended", at: Ms, anchor: Anchor, rate: number }`. The panel's follow behavior, the device probe and the tests read the same stream.

**Files.** `content/registry.json` lists places and models. `content/metrics.json` holds the metric specs, the same for every view. Each view lives in `content/<ViewKey>/`:

| File | Holds | Written by |
|---|---|---|
| `view.json` | ratio and round count | hand |
| `frames.json` | prompts and alt text | hand, vision-draft for `F_Alt` |
| `notes.json` | findings and kinds | Record in developer mode (pr-11), or `pnpm notes:import` |
| `stats.json` | Leo's labels with their phrases, Grounding DINO's boxes for them, and any hand boxes | the Labels folder (pr-11) for labels, `analysis/ground/run.py` for `gdino` events |
| `tags.json` | the run block, RAM++'s tag labels, their boxes and the frame tags | `analysis/ground/run.py` |
| `measures.json` | every metric's 50 values | `analysis/measure.py` |

The build merges them into the manifest. It writes `public/media/registry.json`, served `no-cache`, and hashed manifests next to the media. `?v=<ViewKey>` selects a view, and the default is the first production view. A new city or model is a new `content/<ViewKey>/` folder, a run of `pnpm analysis`, and a rebuild, and the six buttons render from the registry.

**Placeholder content.** Findings run on placeholders until Leo writes his. `content/hk.nano-banana-pro/notes.json` holds 10 placeholder findings at `R01`, `R06`, up to `R46`, using two kinds from his brief, `shown` and `absent`. Every body starts with "Placeholder". The findings at `R11` and `R36` carry an `N_Area`. `stats.json` holds the label list as data. Its seed is Leo's four labels with their phrases: `neon-sign` (Neon 招牌, "neon sign"), `chinese-chars` (Chinese characters, "chinese characters"), `delivery-worker` (Food delivery worker, "food delivery worker") and `lion-dance` (舞獅 Lion dance, "lion dance"). Its events are marked as fixtures until pr-25 commits Grounding DINO's boxes. Leo adds labels in developer mode ([Developer mode](#developer-mode)).

Pure functions in `src/model/`, written test first:

- `buildTimeline(rounds, frameMs)` returns `{ starts: Ms[]; total: Ms }`. `msOf(tl, anchor)` and `anchorAt(tl, t)` convert between the two forms.
- `prevFrame(tl, t)`, `nextFrame(tl, t)` and `nearestFrame(tl, t)`. A tie at the midpoint goes forward.
- `formatAnchor`, `parseAnchor`, `formatTime` (`m:ss.s`), and `timecode(tl, t)`, which reads "R07 · 0:06.0" on a frame and "R07+0.50 · 0:06.5" between frames. `frameNumber(tl, t)` gives the round under the playhead.
- `scrubDuration(cfg, fromRound, toRound)`: base plus a per-frame cost, capped, for the demo reel's snap. The values come from the settings registry.
- `tally(stats, round)`: per label, the count on that frame and the running total over rounds 1 to `round`. Counts change when the playhead reaches a frame.
- `seriesOf(stats, labelId)`: the per-frame count for one label, `V_Rounds` values.
- `boxesAt(stats, round, filter)`: the boxes on one frame, filtered by `bbox.show`, `bbox.minConf` and an optional label.
- `tagsAt(frameTags, round)`: the frame's RAM++ tags by score.
- `normalize(values)`: min-max to 0..1 over all frames, 0.5 for a flat series, for the chart.
- `ruptures(stepSsim, below)`: the rounds whose SSIM to the round before falls under `below`.
- `findingsAt(notes, tl, t)`: the findings on the frame under the playhead, in anchor order.
- `axisOf(anchor)` and `anchorOfAxis(x)` for the chart's frame-unit x axis.
- `frameToStage(point, frameRect, view)` and `stageToFrame(point, frameRect, view)`: the one mapping every overlay, loupe and zoom uses between frame units and stage pixels.

State machines, each a pure reducer that takes its config from the settings registry and a fake clock in tests:

```ts
type PlayerState =
	| { tag: "loading" }
	| { tag: "paused"; at: Ms }
	| { tag: "playing"; from: Ms; startedAt: number }
	| { tag: "scrubbing"; at: Ms; via: "drag" | "wheel" | "reel"; resume: boolean }   // the demo timelines only
	| { tag: "settling"; from: Ms; to: Ms; startedAt: number; durationMs: number; resume: boolean }   // the demo reel's snap only
	| { tag: "shuttling"; at: Ms; dir: 1 | -1; rate: number; resume: boolean }
	| { tag: "ended" }

type Skim =               // the demo strip only; never changes PlayerState
	| { tag: "off" }
	| { tag: "on"; at: Ms }
	| { tag: "leaving"; from: Ms; startedAt: number }

type Phase =
	| { tag: "intro"; round: Round; step: "typing" | "ready" | "sending" | "thinking" | "developing"; auto: boolean }
	| { tag: "outro"; step: "gathering" | "resting" | "panning" }
	| { tag: "analyzer"; tab: "color" | "decay" | "logs" | "contrast" | "counts"; sheet: "peek" | "up"; aboutOpen: boolean; playedThrough: boolean }

type HoldGesture =        // turns key and pointer presses on previous and next into STEP or SHUTTLE
	| { tag: "idle" }
	| { tag: "pressed"; dir: 1 | -1; since: number; via: "key" | "pointer" }   // a shuttle after hold.ms
	| { tag: "shuttling"; dir: 1 | -1; via: "key" | "pointer" }

type Loupe =              // the one loupe, driven by the user or by a finding
	| { tag: "hidden" }
	| { tag: "shown"; area: Area; exp: number; by: "user" | { note: string }; dragging: boolean; fixed: boolean }   // fixed on touch

type Toggles = { loupe: boolean; bbox: boolean }   // ABOUT opens the Dialog and holds no state of its own

type Inspect =            // at most one inspection on the stage
	| { tag: "none" }
	| { tag: "note"; id: string }       // its area shows through the loupe
	| { tag: "stat"; label: string }    // BBOX narrows to one label's boxes

type View2D = { scale: number; x: number; y: number }   // touch zoom: 1 is fit; x, y pan in frame units
```

A tap on a finding, a prompt in LOGS, or a page on the wheel shows that frame immediately, as Leo's Figma asks: a `seek` to the frame, which the stage draws as one `image.fadeMs` crossfade from the frame on screen. Playback that was running continues from the new frame. `settling` and `scrubDuration` serve the demo reel's snap only. `playedThrough` flips on the first entry into `ended` and is the hook for the six buttons. `SKIP` moves any `intro` or `outro` phase to `analyzer` through the short pan (OT5), paused at 0, and is ignored after that.

`Inspect` clears on play, on a tap on another finding, and on Esc. A finding's inspection also clears when the playhead leaves its anchor. When it clears, the loupe returns to what the user had before: hidden, or shown where they left it. Turning BBOX off clears a `stat` inspection.

## Analysis: metrics, tags and boxes

Everything the panel's screen and the BBOX overlay show is computed offline over the 50 masters in `stills/` and committed as JSON. The site never runs a model, never ships weights, and reads only the stored output. pr-25 builds all of it.

### Where the analysis runs

- **Machine.** A Cursor cloud worker VM: Linux x86-64, 4 CPUs, 15 GB RAM, Python 3.12, the same environment the PR workers run in. pr-25's worker runs it there and commits the output. Leo's Mac runs the same commands, and so does any later worker that reruns it after a label change.
- **No GPU.** Everything runs on the CPU at batch size 1, which is the committed configuration. `--device cuda` and `--device mps` are accepted for speed, and the run records its device in `D_Device`. The output pr-25 commits comes from a CPU run.
- **Not in the tests, not in the Workers build.** The first run downloads about 3.95 GB of weights, and the run takes minutes, so neither the test suites nor Workers Builds runs it. The unit tests check the committed output instead: the parsers, the `E_Hash` match against every still, and that every `D_` revision in `tags.json` equals the one in `analysis/ground/models.lock.json`.
- **Cost.** Downloads: the RAM++ checkpoint 3.01 GB, Grounding DINO's safetensors 0.93 GB, the BERT tokenizer files under 1 MB, into the Hugging Face cache at `~/.cache/huggingface/hub`. Peak memory about 8 GB (inferred: RAM++'s checkpoint and its model are both in memory while it loads). About 10 to 20 minutes for the 50 stills on 4 CPUs (inferred), and pr-25 records the measured time in `analysis/ground/README.md`. The metric script takes a few minutes and downloads LPIPS's AlexNet and CLIP-IQA's weights, under 300 MB together.
- **Environments.** uv builds two virtual environments, both git-ignored. `analysis/.venv` comes from `analysis/requirements.txt` (scikit-image, PyWavelets, Pillow, NumPy and SciPy as on main, plus `torch==2.5.1+cpu`, `torchvision==0.20.1+cpu`, `lpips`, `torchmetrics` and `piq` at pinned versions) and runs `measure.py`. `analysis/ground/.venv` comes from `analysis/ground/requirements.txt` and runs the tagger and detector, separate because RAM++ pins old libraries. `pnpm analysis:setup` builds both with `uv venv` and `uv pip install`.
- **Commands.**

| Command | Runs | Writes |
|---|---|---|
| `pnpm analysis:setup` | `uv` builds `analysis/.venv` and `analysis/ground/.venv` | the two git-ignored environments |
| `pnpm analysis:measure` | `analysis/.venv/bin/python analysis/measure.py --view hk.nano-banana-pro` | `content/hk.nano-banana-pro/measures.json` |
| `pnpm analysis:ground` | `analysis/ground/.venv/bin/python analysis/ground/run.py --view hk.nano-banana-pro` | `content/hk.nano-banana-pro/tags.json`, and the `gdino` events in `stats.json` |
| `pnpm analysis` | both, then `pnpm media:verify` | all three |
| `pytest analysis` | the Python unit tests, in each environment, on the worker VM | nothing |

`content/metrics.json`, the metric specs, is written by hand in pr-25 and edited like any content file.

### Metrics on the panel

Leo's Figma file names six metrics on two tabs and annotates each with its method. They feed the readouts, the hover cards and the chart. `analysis/measure.py` reads every master as sRGB at 896 × 1200, the native size of frames 01 to 12. Frames 13 to 50 are 1792 × 2400 and are box-averaged down by exactly 2, so every frame is measured at one scale. Colors are Figma's: the screen's text `#f2f2ee`, its labels `#f2f2ee` at 45% (`#f2f2ee73`), and the accent `#ff2d00` with a static glow of `0 0 3px #ff2d00cc, 0 0 10px #ff2d0073`.

| Tab | Readout | `G_Id` | Method | Formula | Scale | Chart line |
|---|---|---|---|---|---|---|
| COLOR | Colorfulness | `colorfulness` | Hasler and Süsstrunk 2003, "Measuring colourfulness in natural images" | rg = R - G and yb = (R + G) / 2 - B per pixel, on 0..255. M = sqrt(σ_rg² + σ_yb²) + 0.3 × sqrt(μ_rg² + μ_yb²). | 0 is gray. The paper's bands: 15 slightly, 33 moderately, 45 averagely, 59 quite, 82 highly, 109 extremely colourful. 1 decimal. | `#ff2d00` with the glow |
| COLOR | Color Harmony | `harmony` | Cohen-Or, Sorkine, Gal, Leyvand and Xu 2006, "Color Harmonization", on Matsuda's hue templates | Templates as hue sectors: i 18°; V 93.6°; L 18° and 79.2° with centres 90° apart; I two 18° sectors opposite; T 180°; Y 93.6° and 18° opposite; X two 93.6° sectors opposite. For template m turned by α: F(m, α) = Σ_p arcdist(H(p), nearest border of m at α) × S(p), zero for hues inside a sector. harmony = 1 - min over m and α of F / (90° × Σ_p S(p)). Computed on a saturation-weighted 360-bin HSV hue histogram, α in 1° steps. The winning template per frame goes to `G_Fit`. | 0..1, where 1 means every saturated pixel sits inside the best template. T bounds every arc distance at 90°, so the value never leaves 0..1. 3 decimals. | `#f2f2ee73` |
| COLOR | COLOR Entropy | `colorEntropy` | Shannon entropy of the color histogram | H = -Σ p_i × log2(p_i) over an 8 × 8 × 8 RGB histogram of 512 bins | 0 bits for one color, 9 bits when all 512 bins are equal. 3 decimals. | `#f2f2ee` |
| DECAY | Drift | `drift` | LPIPS (Zhang et al. 2018), AlexNet, v0.1 weights, against frame 01 | `lpips.LPIPS(net="alex", version="0.1")` on both frames scaled to -1..1 | 0 is identical to frame 01, rising with perceptual distance. 3 decimals. | `#ff2d00` with the glow |
| DECAY | Similarity | `similarity` | SSIM (Wang et al. 2004) against frame 01 | `skimage.metrics.structural_similarity` on luma from `skimage.color.rgb2gray`, `gaussian_weights=True`, σ 1.5, K1 0.01, K2 0.03, `data_range=1`, `use_sample_covariance=False` | 1 is identical to frame 01, falling toward 0 as edges and textures go (decision 4). 3 decimals. | `#f2f2ee` |
| DECAY | Visual Quality | `quality` | CLIP-IQA (Wang, Chan and Loy 2023), no-reference | `torchmetrics.multimodal.CLIPImageQualityAssessment` with its default "Good photo." and "Bad photo." prompt pair, through piq's CLIP-IQA weights | 0..1, shown as a percent with no decimals | `#f2f2ee73` |

- **Readouts.** Each tab shows its three metrics as a definition list in Figma's on-screen order, the table's order, Figma's 7 px label over a 17 px light value, set at the kit's smallest legible size in Spec Mono. The value is the frame under the playhead, with `G_Digits` decimals in tabular figures, and changes when the playhead reaches a frame.
- **Hover cards.** The kit's `hover-card` on each readout opens on hover or focus on fine pointers and on a tap on coarse ones. It shows `G_What`, `G_Formula`, `G_High`, `G_Low` and `G_Cite`. The same text is a visually hidden description on the readout, so a screen reader hears it without opening the card. Visual Quality's card adds that a no-reference score can rate a decayed image higher, as the narrative notes from Banana100.
- **MetricChart.** The screen's chart draws the tab's three metrics as lines across all 50 frames, each normalized to its own min and max (`normalize`), in its `G_Color`, with the white playhead. It restyles main's `NoiseChart` as `MetricChart` in the screen's look. On DECAY it adds a short tick at each rupture: a round whose SSIM to the round before falls under `chart.ruptureBelow` (`stepSsim`, below). The chart shows only in the split arrangement at an app height of at least `layout.chartMinH`, and never in the phone sheet, as Figma's mobile frames say. The chart is `aria-hidden`. A visually hidden line per metric gives its first value, last value, and peak round.
- **LOGS.** The third tab lists the 50 prompts from `frames.json` as a numbered kit `item-list` that follows playback, and a tap shows that round immediately with the crossfade.

### Hidden extras from the narrative

`docs/artistic-narrative.md` in the Project store measures the drift with six more numbers. pr-25 stores each in `measures.json` with `G_Tab: "hidden"`, so pr-27's copy can cite them and a CONTRAST tab (decision 1) can show them without a rerun. Main's `edges` and luma `entropy` measures are dropped from `measures.json`.

| `G_Id` | Measure | Narrative's name | R01 → R50 in the narrative, at 448 × 600 |
|---|---|---|---|
| `chroma` | mean CIELAB C*ab = sqrt(a*² + b*²), D65, through `skimage.color.rgb2lab` | bake, its chroma option | 13.5 → 21.6, about 60% up |
| `redCast` | mean CIELAB a* | cast | 3.2 → 9.7, peak 11.7, drifting red |
| `nearBlack` | share of pixels with luma under 0.08 | void | 17.5% → 3.5%, 2.2% by R13 |
| `rmsContrast` | standard deviation of luma on 0..1 | mean | 0.224 → 0.160 |
| `noise` | wavelet noise σ of luma (`estimate_sigma`), as on main | poor | 3.1 → 5.5 |
| `stepSsim` | SSIM to the round before, same settings as Similarity, 1 at R01 | whisper is 1 - stepSsim | ruptures at R13, R32, R40 and R45, where it falls to 0.89, 0.65, 0.16 and 0.44 |

**Cross-check.** `measure.py --check-narrative` recomputes at the narrative's 448 × 600 and asserts its table: near-black share, mean chroma, mean a*, RMS contrast, SSIM to R01 and noise at R01, R13, R30 and R50 within 5% or 0.01, whichever is larger, SSIM to R01 at R50 near 0.06, and the four lowest `stepSsim` rounds being 13, 32, 40 and 45. pr-25 fails if it does not reproduce them, and pr-27 cites only figures that pass.

### Narrative and Figma, reconciled

Section (e) of the narrative proposes seven analyzer metrics. Where they conflict with Figma, Figma wins, and the narrative's version is stored or offered as an option.

| Narrative's metric | Its method | Figma's counterpart | What ships |
|---|---|---|---|
| bake | mean chroma, or Hasler and Süsstrunk | Colorfulness | Figma's Colorfulness (Hasler and Süsstrunk) on COLOR. Mean chroma is stored as `chroma` for the "about 60% up" figure. |
| cast | signed a* | none | stored as `redCast`, hidden |
| void | near-black share | none | stored as `nearBlack`, hidden |
| mean | RMS contrast | none, CONTRAST appears only in Figma's first frame | stored as `rmsContrast`, hidden |
| poor | noise | none | stored as `noise`, hidden |
| whisper | 1 - SSIM to the round before | none | stored as `stepSsim` and drawn only as the rupture ticks on the DECAY chart (`chart.ruptures`) |
| simulacrum | 1 - SSIM to R01, or LPIPS | Drift and Similarity | Figma's Drift (LPIPS) and Similarity (SSIM, 1 = identical). The narrative's 0.94 at R50 is 1 minus Similarity's 0.06. |

The conflicts, each resolved for Figma:

- **Labels.** The screen shows Figma's labels. Using the narrative's names is decision 2, and `G_Alias` carries them for either option.
- **Similarity's direction.** Similarity stores SSIM, 1 = identical, as Figma's scale text says, not the narrative's 1 - SSIM. Decision 4 can flip it.
- **No-reference quality.** The narrative advises against no-reference scores such as BRISQUE and NIQE. Figma keeps CLIP-IQA as Visual Quality, and its hover card states the caveat.
- **Tabs.** Figma's later frames show COLOR, DECAY and LOGS, so cast, void, mean and poor stay hidden unless decision 1 adds CONTRAST.

### Tags and boxes: RAM++ and Grounding DINO

Leo's decision, settled: RAM++ (Recognize Anything Plus Model) tags each still, and Grounding DINO draws boxes grounded on those tags and on Leo's labels. Both download from Hugging Face at pinned revisions, both are Apache-2.0, and both run offline over all 50 stills. Their stored output is what the UI reads.

| Part | Hugging Face repo | Revision | Files | Size and sha256 |
|---|---|---|---|---|
| RAM++ weights | `xinyu1205/recognize-anything-plus-model` | `84d4aee3a0265c4e0df1f714f0572011d1bf2ec3` | `ram_plus_swin_large_14m.pth` | 3 010 210 801 bytes, `497c178836ba66698ca226c7895317e6e800034be986452dbd2593298d50e87d` |
| RAM++ tokenizer | `google-bert/bert-base-uncased` | `86b5e0934494bd15c9632b12f734a8a67f723594` | `vocab.txt`, `tokenizer_config.json`, `config.json` | under 1 MB |
| Grounding DINO | `IDEA-Research/grounding-dino-base` | `12bdfa3120f3e7ec7b434d90674b3396eccf88eb` | `model.safetensors`, `config.json`, `preprocessor_config.json`, `tokenizer.json`, `tokenizer_config.json`, `special_tokens_map.json`, `vocab.txt` | 933 400 872 bytes for the weights, `5548f844c928c4b6f411fa8cbcc2bfa8dbbba437cb1d513975519f93c2a9ed21` |

RAM++'s code is the `ram` package from `xinyu1205/recognize-anything` (Apache-2.0) at commit `7cb804a8609e9f4b1a50b7f31436d2df40bb9481`, installed with `--no-deps`. The weights repo's `ram_plus_tag_embedding_class_4585_des_51.pth` is used only for training and is not downloaded: the checkpoint carries the tag embeddings. `analysis/ground/models.lock.json` holds every repo id, revision, filename, size and sha256 above. `run.py` downloads each with `huggingface_hub.hf_hub_download(repo_id, filename, revision=...)`, checks the size and sha256 of both weight files before loading them, and stops on a mismatch.

`analysis/ground/requirements.txt` pins: `torch==2.5.1+cpu` and `torchvision==0.20.1+cpu` from the PyTorch CPU index, `transformers==4.55.4`, `huggingface_hub==0.34.4`, `timm==0.4.12`, `fairscale==0.4.4`, `numpy<2`, `scipy` and `Pillow`. transformers stays at 4.55.4 because RAM++'s BERT code imports `apply_chunking_to_forward` and `find_pruneable_heads_and_indices` from `transformers.modeling_utils`, which later releases removed (recognize-anything issues #219, #220 and #225). Grounding DINO is in transformers from 4.38, so one environment runs both. torch stays at 2.5.1 because RAM's checkpoint loader calls `torch.load` without `weights_only`, which torch 2.6 and later default to `True`; the checkpoint's sha256 check stands in for that safety. This stack was import-checked on the worker VM on 15 Dec 2026, Python 3.12 through uv, without the weights.

`run.py`, per still, in round order:

1. **Input.** `stills/NN.jpeg`, the committed master, decoded to RGB, with its sha256 as `E_Hash`.
2. **Tags.** `ram.models.ram_plus(pretrained=<checkpoint>, image_size=384, vit="swin_l", text_encoder_type=<tokenizer folder>)` in eval mode, on `ram.get_transform(384)`, which squashes the frame to 384 × 384 as RAM++ was trained. `tagger.py` repeats `generate_tag`'s forward pass to the sigmoid, so each tag keeps its score, and keeps the tags above RAM++'s per-class thresholds from `ram/data/ram_tag_list_threshold.txt` (0.68 where unset). A unit test checks the kept set equals `generate_tag`'s output on a fixture still. English names come from `ram_tag_list.txt` and Chinese names from `ram_tag_list_chinese.txt`. Tag ids are `tag:` plus the English name with spaces as hyphens.
3. **Prompt.** The still's tags in English plus every count label's `L_Prompt`, lowercase, each ending in a period, in Grounding DINO's format: "neon light. sign. street. neon sign. chinese characters. ...". Chunks stay under Grounding DINO's 256-token text limit, one forward pass per chunk.
4. **Boxes.** `AutoModelForZeroShotObjectDetection.from_pretrained("IDEA-Research/grounding-dino-base", revision=..., use_safetensors=True)` and its `AutoProcessor`, which resizes the frame to a shortest edge of 800 and a longest of 1333. `processor.post_process_grounded_object_detection(outputs, input_ids, threshold=0.25, text_threshold=0.20, target_sizes=[(h, w)])` gives boxes and scores. `grounder.py` assigns each box to the prompt phrase whose token span holds its highest token score, instead of trusting the decoded label text, so a box never carries a partial or merged phrase. Class-wise non-maximum suppression at IoU 0.5 (`torchvision.ops.batched_nms`) removes duplicates.
5. **Store.** Boxes become `Box` in frame units, 3 decimals, with `S_Conf` the box score, 3 decimals. A box on a tag phrase goes to `tags.json` with `S_Src: "gdino"`; a box on a count label's phrase goes to `stats.json`. A tag that RAM++ found and Grounding DINO did not box keeps its frame tag with no event.

`analysis/ground/config.json` holds the thresholds, a hide list of tag ids Leo asks to drop, and the palette that colors RAM++ tags by a hash of their id. Leo's labels keep his colors.

### Stored output the UI reads

- **`tags.json`**: `{ run: DetectRun, statLabels: StatLabel[], stats: StatEvent[], frameTags: FrameTags[] }`, where the labels are RAM++ tags (`L_Kind: "tag"`, `L_Src: "ram"`, with `L_NameZh`) and the events are their boxes. Budget: 200 KB gzip.
- **`stats.json`**: Leo's labels and their `gdino` events, plus any `hand` events. A rerun replaces only `gdino` events and keeps the label list and hand events. The fixture flag goes.
- **`measures.json`**: the six panel metrics and the six hidden extras, with `G_Fit` on harmony. Budget: 20 KB gzip.
- **What reads them.** The manifest build merges all three with `content/metrics.json`. The BBOX overlay draws the frame's boxes above `bbox.minConf`, filtered by `bbox.show`, with each label's chip. BBOX's hover card names the run: "Tags by RAM++, boxes by Grounding DINO base", with both revisions shortened to 7 characters. `/dev/analysis/` lists every frame's tags with scores, its boxes over the `mid` tier, every metric curve and the run block. A COUNTS tab, if decision 1 adds it, counts Leo's labels from the same events with `tally` and `seriesOf`.
- **Staleness.** Every `E_Hash` must equal its frame's `F_Hash`, or the build fails and names `pnpm analysis`. A label Leo adds in developer mode shows "no boxes yet" until the next `pnpm analysis:ground`.

## Settings registry and Tweakpane

Leo asked to see every layout, interaction and motion decision and to tune it himself. One registry is the single source for those values. The pane, the CSS, the reducers, the stage and the tests all read it.

```ts
// src/settings/registry.ts
type Spec =
	| { kind: "number"; min: number; max: number; step: number; unit?: "ms" | "px" | "%" | "x" | "fps" | "°" }
	| { kind: "boolean" }
	| { kind: "option"; options: readonly string[] }
	| { kind: "color" }
	| { kind: "ease" }        // cubic-bezier, edited with @tweakpane/plugin-essentials
	| { kind: "readonly" }    // shown, not edited, for values another tool owns

export const registry = defineRegistry({
	"play.frameMs": { group: "Transport", decision: "TR7", label: "Frame hold", kind: "number", min: 500, max: 5000, step: 50, unit: "ms", default: 1000 },
	// collected from src/settings/rows/, one entry per tunable row of the decision register below
})
export type SettingKey = keyof typeof registry
export type Settings = { [K in SettingKey]: ValueOf<(typeof registry)[K]> }
```

- **Defaults.** Each row carries its default in its area file under `src/settings/rows/`. `src/settings/defaults.json` holds `{ "schema": 1, "values": { ... } }`, the values Leo saved, which override the row defaults. A unit test fails if any row's default sits outside its range, a key appears in two area files, or `defaults.json` holds a key the registry does not know or a value out of range.
- **Runtime.** A small store (`useSyncExternalStore`) holds the live values. Layout and look values are also written as CSS variables on `:root`, and the kit's key color goes to the `<Hardware>` root. CSS cannot read a variable inside a media or container query, so a `ResizeObserver` on the app root computes the layout class from the registry's breakpoints and sets `data-layout="split" | "sheet"` and `data-device="phone" | "tablet" | "desktop"`, and the CSS keys off those attributes. The engine and the reducers receive their values as a plain config object, so they stay pure.
- **The pane.** Tweakpane 4.0.5 with `@tweakpane/plugin-essentials`, about 63 KB gzip, loads lazily the first time developer mode opens. One folder per group, in the order of the decision register, each folder collapsed until opened. Each binding's label carries its decision id, such as "TR7 Frame hold". In the split arrangement the pane slides in from the right edge. In the sheet arrangement it opens in a ui-sdk `Drawer` from the bottom, as Figma's DEV annotation asks. Tweakpane handles touch input. Changes apply live.
- **Saved values.** Live values persist in `localStorage` and apply on load only when the URL carries `?devmode=true`. A visit without the flag always runs on the committed defaults.
- **Save as defaults.** Under `pnpm dev`, a "Save as defaults" button posts the values to the dev-server endpoint described under [Developer mode](#developer-mode), which validates them and rewrites `src/settings/defaults.json`. Leo commits the change.
- **Export.** "Copy" puts the file on the clipboard, which works best on the iPhone, and "Download" saves `hk-maxxing-settings-<date>.json`. The file is `{ "schema": 1, "exportedAt": "...", "values": { all values }, "changed": [keys that differ from defaults] }`.
- **Import.** "Import" takes a pasted or chosen file. `parseSettingsFile` rejects an unknown key, a wrong type, a value out of range, or a schema mismatch, and lists every error in the pane. A partial file is allowed, and missing keys keep their current value. "Reset" returns to the committed defaults.
- **New defaults from a file.** `pnpm settings:import <file>` validates the file the same way, rewrites `defaults.json`, and prints each changed decision as id, label, old value and new value. The dev-server save prints the same list. That output goes into the PR body.
- **Theatre.** The intro speed ramp is a keyframed curve that Leo shapes in Theatre's studio under `pnpm dev`. The registry lists it as a `readonly` entry (`intro.ramp`) pointing at `src/motion/theatre-state.json`, and the pane shows its per-phase intervals without editing them. Tweakpane owns scalars and Theatre owns curves.
- **Replays.** The Intro folder has "Replay intro", and the Outro folder has "Replay outro", which reruns the outro from round 50.
- **Determinism in tests.** Tests run on the committed defaults, because a fresh Playwright context has no `?devmode=true` and no `localStorage`. A spec that needs other values uses the `settings()` fixture, which writes them to `localStorage` before load and opens the page with `?devmode=true`. Specs compute expected timings from the registry, never from hard-coded numbers, so retuning a value cannot break a test that still describes correct behavior. Motion specs drive time with Playwright's `page.clock`. Typing jitter and every seeded layout (the outro stack's shuffle) use seeded random generators.

## Developer mode

Leo's rule: the developer mode key is visible only with `?devmode=true` in the URL, and it comes out before the public launch. Developer mode is the only way into the pane, Stats.js, Record and in-place editing of findings. Figma draws it in "desktop with dev mode" and in the phone's top bar ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md)).

- **The flag.** `?devmode=true` shows the developer mode key. In the split arrangement it is a round 40 px kit key with a left chevron at the right edge of the viewport, vertically centred, outside the cards. In the phone sheet arrangement it is the DEV toggle at the right of the top bar, beside ABOUT. Without the flag there is no key, the dev chunk is never requested, and `localStorage` settings are ignored. The flag only shows the key; developer mode itself is off until the key is pressed. Its on or off state persists in `localStorage` under the flag.
- **Stats.js.** `stats.js` 0.17.0 (mrdoob, MIT, 1.3 KB gzip) in the top-left corner of the viewport. Its own panels show FPS, frame time in ms, and heap MB where the browser reports it (Chromium only). Two custom `Stats.Panel`s add DEC, the engine's decoded megabytes, and DROP, frames the engine missed. A click cycles the panels.
- **Tweakpane.** The pane from [Settings registry and Tweakpane](#settings-registry-and-tweakpane). In the split arrangement the chevron slides it in from the right edge as a side pane over the page, and the chevron turns to close it. In the sheet arrangement DEV opens it in a bottom sheet, as Figma's DEV annotation says: "when user tap on this, show the tweakpane settings in bottom sheet slide up".
- **Entrance.** Pressing the key brings the pane and Stats.js in as one entrance. The pane leads with `--ease-settle`, and Stats.js appears with no motion. Pressing it again during the entrance reverses from where it is.
- **Record, desktop only.** In developer mode on a desktop (fine pointer, split arrangement), a round 48 px kit key with a red dot sits at the left of the panel's toolbar row, as Figma draws it. It is hidden on phones and tablets, per its annotation. Figma's annotation reads as if every visitor could record; the plan keeps Record inside developer mode, a default for Leo to confirm ([Defaults for Leo to confirm](#defaults-for-leo-to-confirm)).
  - **Stamp.** Record (or N) pauses playback and stamps `N_At` with the anchor under the playhead, "R07" on a frame or "R07+0.50" between frames. A one-line field opens in the findings list at that frame, in the list's own type. It takes no line breaks: Enter saves and Esc cancels. The new finding takes the view's default kind.
  - **Edit in place.** A double click, or a double tap, on a finding opens its text for editing in place. Enter saves, Shift+Enter adds a paragraph break, and Esc cancels. "A finding can be multiple paragraph", so editing keeps the paragraphs a finding already has.
  - **Area.** While a finding is open for editing, "Mark area" (`filter_center_focus`) arms the stage. The next click places the loupe there. Leo drags it into place, with text selection off and the rest of the app `inert` as in any loupe drag (LP13), and sets its size and zoom with the loupe's own keys and wheel ([Loupe, desktop](#loupe-desktop)). "Done" saves `N_Area` in frame units, and "Clear area" removes it. Viewers see no area icon; the loupe simply opens when the finding is chosen.
  - **Delete.** An open finding has `delete`. The list stays sorted by anchor.
  - **Labels.** A Labels folder in the pane lists Leo's count labels with their names, colors and Grounding DINO phrases. "New label" adds one, and each row has edit and delete. A new label has no boxes until the analysis reruns (`pnpm analysis:ground`). Deleting a label that has boxes asks for confirmation.
- **Where findings go.**
  - Under `pnpm dev`, each save posts the findings to a dev-server endpoint, which validates them with the notes parser and rewrites `content/<ViewKey>/notes.json`. The status line reads "Saved to content/hk.nano-banana-pro/notes.json". Leo commits the file and opens a PR.
  - On a Workers preview, the site cannot write the repo. Each save keeps a draft in `localStorage`, keyed by the view and by the hash of the committed notes file, and the status line reads "Draft in this browser. Export to keep it." "Copy" and "Download" export the notes file, and `pnpm notes:import <file>` validates it, rewrites `content/<ViewKey>/notes.json` sorted by anchor, and prints the added, changed and removed note ids for the PR body. When the committed file changes under a draft, the pane shows both counts and offers to keep the draft or discard it.
  - The endpoint is a Vite plugin, `vite-plugins/dev-write.ts`, with `apply: "serve"`, so it exists only under `pnpm dev` and never in a build. It accepts only the notes file, the label list in `stats.json` and the settings defaults, only for paths it computes itself, and only after the parser passes. On previews the label list travels in the same draft and export as the findings, and `pnpm notes:import` lands both. The same endpoint serves "Save as defaults".
- **What viewers see.** A tap on a finding shows its frame immediately with the crossfade. If the finding has an area, the loupe scales in on that area at its recorded size and zoom, on every device. It goes away when playback resumes, when another finding is chosen, when the playhead leaves the finding's anchor, or on Esc. On phones and tablets the finding's loupe does not drag, and a pinch dismisses it.
- **Launch prep.** pr-22 compiles developer mode out of the production build, the Workers Builds deploy of `main`, before the public launch. In it the flag does nothing, and neither the key nor Stats.js, Tweakpane, Record, the Labels folder, `dev-write` nor the `/dev/`, `/demo/` and `/probe/` pages are in the bundle. Preview builds and `pnpm dev` keep `?devmode=true`, so later work can still tune and annotate.

## Defaults for Leo to confirm

Open decisions do not block the build. Each has a default that ships, marked here and in its register row, and the pane exposes every choice that has a setting so Leo can switch it on a preview. He confirms or changes them when he reviews the PRs (leo-open-decisions). The tagger and detector are settled and not open: RAM++ for tags and Grounding DINO for boxes ([Tags and boxes: RAM++ and Grounding DINO](#tags-and-boxes-ram-and-grounding-dino)). Where Figma and Leo's written feedback disagree, the row says so; the full list is in [the Figma digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md).

| # | Question | Default that ships | Other options | Setting | PRs |
|---|---|---|---|---|---|
| 1 | The screen's third tab. Figma's desktop and mobile frames say CONTRAST; its decay and logs frames say LOGS. | LOGS, the 50 prompts | CONTRAST (RMS contrast, near-black share, red cast); COUNTS (Leo's labels per frame); four tabs | `panel.third` | pr-26; pr-25 computes the data for every option |
| 2 | Metric names on the screen | Figma's labels: Colorfulness, Color Harmony, COLOR Entropy, Drift, Similarity, Visual Quality | the narrative's names where one exists (BAKE for Colorfulness, SIMULACRUM for Drift); Figma's labels with the narrative's name in each hover card | `panel.names` | pr-25, pr-26, pr-27 |
| 3 | Play on touch. Figma has no play key anywhere, and Leo asked to rely on the wheel's keys. | No on-screen Play: Space plays on keyboards, and touch steps or long-presses the wheel's keys | a PLAY toggle in the toolbar group | `play.touchKey`, off | pr-24, pr-26 |
| 4 | Similarity's direction. Figma's annotation is titled "1- SSIM" but says "1 is identical to the original". | SSIM, 1 = identical to frame 01 | 1 - SSIM, 0 = identical | `metrics.similarity` (ssim, inverse) | pr-25, pr-26 |
| 5 | Charts on phones. Figma: "remove bar/line chart on mobile". Leo's feedback asks for line charts with no breakpoint. | No chart in the phone sheet; the chart shows in the split arrangement | the chart in the sheet too | `panel.phoneChart`, off | pr-26 |
| 6 | Finding row height. Figma draws rows at a 24 px pitch; Leo's standing rule is a 40 × 40 minimum active area. | 40 px rows with Figma's 10 px type | 24 px rows | `panel.rowH` (min 40) | pr-26 |
| 7 | Who can Record. Figma: "user tap this to start taking time-stamped notes", in a frame named "desktop with dev mode", "hidden on mobile and tablet". | Developer mode on desktops only | every desktop visitor, kept in their browser | `record.public`, off | pr-11 |
| 8 | Line breaks. Figma: Record notes "cannot do line breaks", and "a finding can be multiple paragraph". | Record makes a one-paragraph finding; editing in place adds paragraphs with Shift+Enter | paragraphs only through `pnpm notes:import` | fixed | pr-11 |
| 9 | Font. Figma's captures are set in Azeret Mono. | The kit's Spec Mono at Figma's sizes and tracking | Azeret Mono, self-hosted | `look.font` (spec, azeret) | pr-26 |
| 10 | Active finding. Figma draws it in `#ff0000` Andale Mono with a red dash at each edge. | The accent `#ff2d00` in Spec Mono, with the dashes | Figma's `#ff0000` | `look.activeRow` | pr-26 |
| 11 | Tablet arrangement. Figma has no tablet frame. | Split (two cards) when the app is at least 700 px wide and at least 0.9 times as wide as it is tall, so the iPad in landscape; the phone sheet otherwise, so the iPad in portrait | split on every tablet | `layout.splitMinW`, `layout.splitMinAspect` | pr-26 |
| 12 | Frame hold. Leo: "minimum time per frame is 500 ms". | 1000 ms a frame, crossfade 150 ms | anything from 500 ms | `play.frameMs` (min 500), `image.fadeMs` | pr-24 |
| 13 | Phone sheet heights. Figma's peek shows the header and the top of the screen; its sheet-up state covers about half the height. | Peek 64 px, up 52% of the app height | any | `delight.vaulPeek`, `delight.vaulUp` | pr-26 |
| 14 | JPEG quality of the `full` and `zoom` tiers, until Leo picks from `/dev/contact-sheet/` | q92 for `full`, q90 for `zoom` | his picks | fixed in `scripts/build-derivatives.ts` | pr-18 |
| 15 | BBOX contents | Leo's four labels, Grounding DINO boxes at confidence 0.35 or more | RAM++ tags too; all | `bbox.show` (labels, tags, all), `bbox.minConf` | pr-26 |

Where the narrative's proposals and Figma conflict, Figma wins and the narrative's version is stored or offered as an option ([Narrative and Figma, reconciled](#narrative-and-figma-reconciled)). Question 2 is the naming choice that reconciliation leaves to Leo.

## Decision register

Every decision the build makes about layout, interaction, motion and look, grouped as the pane groups them. "Fixed" rows are structure, Leo's own spec, or Figma, and the pane does not show them. Every other row is a pane binding. "Default for Leo to confirm" marks a row from the list above. Each PR registers the rows it implements with their defaults in its own area file under `src/settings/rows/`, wires them, shows them in the pane, and lists them in its body. One area file per PR keeps sibling PRs from editing the same lines.

### Layout (L)

| Id | Decision | Default | Setting |
|---|---|---|---|
| L1 | Arrangement by app size: split (Figma's desktop frame) when the app is at least this wide and at least this many times as wide as it is tall, otherwise the sheet (Figma's mobile frames). Default for Leo to confirm. | 700 px, 0.9 | `layout.splitMinW`, `layout.splitMinAspect` |
| L2 | Device class for input features, from the primary pointer: desktop for a fine pointer, tablet for a coarse pointer with a shortest side of 600 px or more, phone otherwise. `data-layout` carries the arrangement and `data-device` the class. | fixed | |
| L3 | Split: the player card and the panel card side by side, centred on the `#eeeeec` page, equal in height, filling the app height less the padding. Both cards are kit panels with radius 32. | fixed, Figma | |
| L4 | Split padding and gap: 28 px above, 16 px at the sides and below, 12 px between the cards | 28, 16, 12 px | `layout.padTop`, `layout.pad`, `layout.cardGap` |
| L5 | Player card: the stage in the kit's display (radius 28, 11 px bezel) above the page wheel row (previous 48, the wheel, next 48, gap 4); padding 16, 16, 8, 16; gap 15. The card's width follows the stage at the view's ratio, capped by the width left beside the panel. | fixed, Figma | |
| L6 | Panel card width | 336 px | `layout.panelW` |
| L7 | Panel card, top to bottom: the header, the metrics screen, the findings list filling the rest and scrolling inside itself, and the toolbar row (Record at the left in developer mode on desktops; the LOUPE, BBOX and ABOUT toggle group at the right). Padding 14, 16, 18, 16; gap 12. | fixed, Figma | |
| L8 | Sheet arrangement: the top bar (BBOX and LOUPE at the left, DEV and ABOUT at the right), the stage display at up to 82% of the width, the page wheel row, and the panel as a bottom sheet peeking with its header | fixed, Figma | |
| L9 | Sheet up: the top bar hides, the stage shrinks to fit above the sheet and centres, the wheel row stays under it, and the sheet's header shows a round 40 px Close key | fixed, Figma | |
| L10 | Bar heights in the sheet arrangement: top bar and wheel row | 64 px, 64 px | `layout.topBarH`, `layout.wheelRowH` |
| L11 | The chart shows in the split arrangement when the app is at least this tall, and never in the sheet. Default for Leo to confirm. | 600 px, sheet off | `layout.chartMinH`, `panel.phoneChart` |
| L12 | The page never scrolls. Only the findings list, LOGS, the sheet, the pane and About scroll inside themselves. | fixed | |

### Look (LK)

| Id | Decision | Default | Setting |
|---|---|---|---|
| LK1 | The analyzer wears the spec-01 hardware skin as Figma lays it out: the `#eeeeec` page, molded light cards, the stage and the metrics screen in dark displays, the findings on an LCD. The intro keeps Gemini's look, built from prompt-kit parts. | fixed, Leo's spec and Figma | |
| LK2 | Kit key color, OKLCH | the kit's default, l 0.24, c 0, h 0 | `look.keyL`, `look.keyC`, `look.keyH` |
| LK3 | Accent and chart playhead | `#ff2d00`, `#ffffff` | `look.accent`, `look.playhead` |
| LK4 | Icons: Material Symbols Outlined, weight 300, optical size 24, fill 0, grade 0, drawn at 24 px, inside kit parts too | fixed, Leo's spec | |
| LK5 | Minimum active area for every control, never below Leo's 40. Finding rows and prompt rows are 40 px tall (default for Leo to confirm; Figma draws 24 px). | 40 × 40 px | `look.minTarget` (min 40), `panel.rowH` (min 40) |
| LK6 | Type: the kit's Spec Mono, self-hosted and preloaded, at Figma's sizes: 8 px Medium uppercase with 0.14 em tracking for the header, tabs and toggle labels; 7 px uppercase with 0.14 em tracking for readout labels; 17 px Light for readout values; 10 px for findings and 9.5 px for prompts. The system CJK font sets Chinese. Default for Leo to confirm against Figma's Azeret Mono. | Spec Mono, scale 1 | `look.font` (spec, azeret), `look.typeScale` (1 to 1.5) |
| LK7 | Kit haptics on iOS presses. The kit's sounds are off: the site has no audio. | on | `look.haptics` |
| LK8 | Kit motion: `--ease-detent` for anything that snaps, `--ease-settle` for screens and pop-ups, no overshoot except the loupe and the delight effects Leo turns on (DL5, DL7) | fixed | |
| LK9 | Browser chrome follows the phase. The intro uses IN13's scheme, with `color-scheme` to match and Gemini's surface color as `theme-color`. The analyzer sets `color-scheme: light` and `#eeeeec`. The body background switches with them, because Safari 26 and later tint the toolbars from the page's own background (inferred). | fixed | |
| LK10 | Tap feedback comes from the kit's pressed states and haptics, so controls set `-webkit-tap-highlight-color: transparent`. The root sets `-webkit-text-size-adjust: 100%`. | fixed | |
| LK11 | Every number that changes in place uses `font-variant-numeric: tabular-nums`: the readouts, the FRAME column, the wheel's numbers, the prompt numbers, the loupe's zoom readout and the dev panels | fixed | |
| LK12 | The active finding is drawn in the accent with a 12 × 2 px dash at each edge, as Figma's red row. Default for Leo to confirm against Figma's `#ff0000`. | `#ff2d00` | `look.activeRow` |

### Timeline (TL)

| Id | Decision | Default | Setting |
|---|---|---|---|
| TL1 | The analyzer's timeline is the kit's page wheel under the stage, Figma's "component: pagination", with `pageCount = V_Rounds` on every device. The strip, the reel, the skimmer and the tiles live in `src/demo/` at `/demo/` and are not part of the analyzer. | fixed, Leo's feedback and Figma | |
| TL2 | The chart's x axis counts frames, so every transition gets the same width whatever its duration | fixed | |
| TL3 | The wheel shows the round under the playhead and turns with playback. A tap on a page shows that frame immediately with the crossfade. | fixed | |
| TL4 | The wheel's previous and next keys step one frame on a press and shuttle on a long press (TR2 to TR4), through the same `HoldGesture` as the arrow keys. The kit's own hold-to-page repeat is off. | fixed, Leo's feedback | |
| TL5 | Thumbs stand in while frames change faster than decoding can follow | above 12 frames per second | `scrub.thumbAboveFps` |
| TL6 | Pinch zooms only the media on the stage (ZM1). The wheel, like every other UI region, cannot be zoomed. | fixed, Leo's spec | |
| TL7 | The demo timelines keep their own rows in `src/demo/settings.ts`, shown in the pane only on `/demo/` | fixed | |

### Transport (TR)

| Id | Decision | Default | Setting |
|---|---|---|---|
| TR1 | No transport row and no three-key stack. The wheel's keys and the arrows step, Space plays and pauses, and there is no on-screen Play. Default for Leo to confirm. | no Play key | `play.touchKey` (adds a PLAY toggle to the toolbar group) |
| TR2 | Hold time before a press becomes a shuttle, iOS's long press | 500 ms | `hold.ms` |
| TR3 | Shuttle rate ramp | 2× to 8× over 1500 ms | `shuttle.minRate`, `shuttle.maxRate`, `shuttle.rampMs` |
| TR4 | Releasing a shuttle lands on the next frame in the direction of travel | next | `shuttle.release` (next, nearest) |
| TR5 | Anchor text reads "R07" on a frame and "R07+0.50" between frames, in the findings data and the dev pane. No timecode shows on screen. | fixed | |
| TR6 | Playback stops on the last frame. Play from the end restarts at frame 1. | no loop | `play.loop` |
| TR7 | Each frame holds during playback, never below Leo's 500 ms minimum, then crossfades into the next. Default for Leo to confirm. | 1000 ms, crossfade 150 ms | `play.frameMs` (min 500), `image.fadeMs` |
| TR8 | The frame number shows on the wheel and in the FRAME column, two digits, three for views past 99 rounds | fixed | |

### Media (MD)

| Id | Decision | Default | Setting |
|---|---|---|---|
| MD1 | Images only: every view is a run of stills, and every transition is a crossfade on the three.js stage | fixed, Leo's decision | |
| MD2 | Crossfade ease | `cubic-bezier(0.42, 0, 0.58, 1)` | `image.ease` |
| MD3 | Decode window: ±1 frame plus the last 2 chosen on phones and tablets, ±3 plus the last 4 on desktops | as stated | `decode.radius.touch`, `decode.radius.desktop`, `decode.recent.touch`, `decode.recent.desktop` |
| MD4 | Stage tier: `mid` when the stage is 1008 device px wide or less at load, otherwise `full`. A stage that grows past 1008 device px moves up to `full`; one that shrinks keeps its tier, so raising the sheet never swaps stills while the stage glides | fixed | |
| MD5 | The `zoom` tier loads for the frame under the loupe or the touch zoom once the magnified view needs more pixels than the stage tier holds. One zoom frame stays decoded on phones and tablets, two on desktops. | fixed | |

### Loupe, desktop (LP)

| Id | Decision | Default | Setting |
|---|---|---|---|
| LP1 | Fine pointers only. The LOUPE toggle in the toolbar row shows and hides it ("show or hide loupe when user tap this"). A click on the image shows it at that spot, or moves it there when it already shows. | fixed, Leo's spec and Figma | |
| LP2 | It scales in from nothing with a slight overshoot and scales out without one | in 320 ms with `back.out(1.4)`, out 160 ms | `loupe.inMs`, `loupe.overshoot`, `loupe.outMs` |
| LP3 | Radius, as a share of the frame width | 0.16 | `loupe.radius` (0.06 to 0.4) |
| LP4 | Zoom | 2.5×, at most 8× | `loupe.zoom`, `loupe.zoomMax` |
| LP5 | Glass distortion, magnify-3d's exponent, where higher is flatter | 35 | `loupe.exp` (1 to 100) |
| LP6 | Minimal skeuomorphism after Preview and Aperture: a thin metal rim, a faint glass highlight, a soft drop shadow, and the zoom printed small on the rim | rim 5 px, shadow 0.35, highlight 0.2, readout on | `loupe.rimPx`, `loupe.rimColor`, `loupe.shadow`, `loupe.highlight`, `loupe.readout` |
| LP7 | A drag relocates it. It never follows the cursor and its centre stays on the image. | fixed, Leo's spec | |
| LP8 | It magnifies the `zoom` tier on a settled frame and whatever the stage draws while the playhead moves | fixed | |
| LP9 | Keys and wheel, after magnify-3d: L shows the loupe and moves focus to it, or hides it when it shows. While it has focus, the arrows move it, + and - zoom, [ and ] resize, and Esc hides it and returns focus to the LOUPE toggle. Over the loupe the wheel zooms, Shift+wheel resizes, and Option+wheel changes the distortion. | fixed | |
| LP10 | Crosshair at the centre | off | `loupe.crosshair` |
| LP11 | The user's loupe stays up through play, step and shuttle, magnifying what the stage shows | on | `loupe.persist` |
| LP12 | Keyboard move step, as a share of the frame width | 1%, 10% with Shift | `loupe.keyStep`, `loupe.keyStepShift` |
| LP13 | While the loupe is dragged, the document turns off text selection and everything outside the stage is `inert` until release | fixed | |
| LP14 | A click on the loupe (a press and release that moves under 4 px) dismisses it, and the LOUPE toggle turns off | fixed, Leo's feedback | |

### Zoom on phones and tablets (ZM)

| Id | Decision | Default | Setting |
|---|---|---|---|
| ZM1 | Coarse pointers only. A pinch zooms and pans the media inside the stage. Nothing else zooms, and there are no zoom controls. | fixed, Leo's spec | |
| ZM2 | Maximum zoom over fit | 4× | `zoom.max` (2 to 8) |
| ZM3 | Double tap: at fit, zoom to a fixed level centred on the tap; when zoomed, return to fit, as Photos does | 2.5×, 260 ms, `--ease-settle` | `zoom.doubleTap`, `zoom.animMs`, `zoom.ease` |
| ZM4 | Past either zoom limit or a pan edge, the media gives on Apple's rubber-band curve, offset = (1 - 1 / (x × c / d + 1)) × d, and springs back on release | c 0.55 | `zoom.rubber` |
| ZM5 | Zoom and pan persist through play, step and shuttle. A double tap returns to fit. | fixed | |
| ZM6 | One finger pans only while zoomed. At fit, a one-finger drag on the stage does nothing. | fixed | |
| ZM7 | The UI cannot be zoomed. `touch-action: none` on the stage and the sheet, `touch-action: pan-x pan-y` on every UI region. The viewport meta never carries `user-scalable` or `maximum-scale`. | fixed, Leo's spec | |
| ZM8 | Double tap timing and slop | 300 ms, 24 px | `zoom.doubleTapMs`, `zoom.doubleTapSlopPx` |
| ZM9 | A pan released with speed coasts and slows on Apple's deceleration, seeded with the finger's velocity, then rubber-bands at an edge | rate 0.998 per ms | `zoom.decel` |
| ZM10 | The LOUPE toggle on phones and tablets (in the top bar or the toolbar row) shows a fixed loupe at the centre of the image with the desktop loupe's look. A tap on it, or a pinch, dismisses it. It does not drag. | fixed, Figma's top bar | |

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
| IN10 | A subtle "Skip intro" text button sits at the bottom right from first paint until the analyzer takes input, through the manual rounds, the auto rounds and the outro (WCAG 2.2.2). It shares the row under the composer where Gemini prints its disclaimer, clear of Send, on every layout. Subtle means small, unfilled and quiet in tone, never below 4.5:1 text contrast, with a 40 × 40 px active area. It and Esc stop the intro and run the short pan (OT5) to the analyzer on frame 01. Loading continues in the background, and thumbs stand in until the stage tier arrives. | fixed, Leo's spec | |
| IN11 | Flash ceiling (WCAG 2.3.1): no more than 3 flashes, general or red, in any one second, in any area larger than a quarter of a 10° field, which WCAG puts at 341 × 256 px for a 1024 × 768 screen. `scripts/flash-check.ts` measures the intro, the outro and the pan ([Flash check](#flash-check)). | fixed | |
| IN12 | Floor on the auto interval. WCAG counts a flash as a pair of opposite changes, so one image change per 200 ms makes at most 2.5 flashes per second whatever the images hold. The stutter of rounds 41 to 47 only lengthens gaps. | 200 ms (min 167) | `intro.minIntervalMs` |
| IN13 | Color scheme of the Gemini intro | system | `intro.scheme` (system, light, dark) |
| IN14 | The intro sets Gemini's type in Google Sans Flex (OFL-1.1), the 50 KB Latin woff2 for weights 400 to 500, self-hosted and preloaded with `font-display: optional`, so a late font never reflows the composer. Chinese falls back to the system CJK font. | fixed | |
| IN15 | The round counter fades and rises in with image 01 (Magic UI blur-fade, without the blur) and rolls to each new round on number-ticker's spring. It shows the round alone, with no "/50". | damping 60, stiffness 100, rise 6 px | `intro.tickerDamping`, `intro.tickerStiffness`, `intro.tickerRisePx` |
| IN16 | Image loader: a gray skeleton at the image's ratio, then the `thumb` under IN5's static blur, then IN5's sharp band | fixed | |
| IN17 | The sent prompt travels from the composer into its bubble as a FLIP on GSAP core, after motion-primitives' morphing-dialog | 420 ms, `--ease-settle` | `intro.flipMs` |
| IN18 | Thread rows enter on Magic UI animated-list's motion: scale from the top edge with opacity | from 0.96 over 300 ms | `intro.rowScale`, `intro.rowMs` |
| IN19 | The empty composer shows the placeholder "問 Gemini" | fixed, Leo's feedback | |
| IN20 | One radius for the composer, the bubbles and the images, prompt-kit's `rounded-3xl`, with `corner-shape: squircle` where supported | 24 px | `intro.radius` |
| IN21 | From this round the thread moves with the ramp's velocity: a static, vertically blurred copy fades in by opacity with speed, and the thread and composer stretch by `scaleY` and lean by `skewY`, after Magic UI's scroll-based-velocity. The blur itself never animates. | round 5, stretch 1.06, lean 2° | `intro.speedFrom`, `intro.stretchMax`, `intro.leanMax` |
| IN22 | "Thinking" shows before each image on prompt-kit's thinking-bar with text-shimmer, which animates `background-position` on that one short label, the one repaint the motion rules allow | 900 ms on rounds 1 and 2, 200 ms on auto rounds | `intro.thinkMs`, `intro.thinkAutoMs` |

### Outro (OT)

| Id | Decision | Default | Setting |
|---|---|---|---|
| OT1 | At round 50 the 50 images gather from the thread into one stack in a seeded shuffle, with frame 01 always on top | seed 1 | `outro.seed` |
| OT2 | The stack breathes at rest like Send, under a "Start Analysis" label anchored below it. A tap on the stack or on the label starts the pan. | 2400 ms per breath | `outro.breathMs` |
| OT3 | The pan: the camera moves down 100dvh from the Gemini scene to the analyzer as one move, while frame 01 flies from the stack onto the stage and the rest of the stack sinks behind it and fades | 1200 ms, `power2.inOut` | `outro.panMs`, `outro.panEase` |
| OT4 | The gather: frame 01 leads, its neighbours follow, and the rest trail on an eased spread outward from frame 01 (OT7) | 900 ms, spread 600 ms, `power2.out` | `outro.gatherMs`, `outro.spread`, `outro.spreadEase` |
| OT5 | "Skip intro" and Esc run a short pan straight to the analyzer, paused at frame 01 | 400 ms | `outro.skipPanMs` |
| OT6 | The gather and the stack run in one short-lived three.js layer of 50 planes textured from the bitmaps the chat already decoded. The pan moves the camera and the DOM together, frame 01's plane lands exactly over the stage image, and the layer hands over to the DOM in one frame and is disposed. | fixed | |
| OT7 | No uniform stagger. Wherever the outro staggers, frame 01 leads, its neighbours follow as support, and the rest trail through GSAP's `stagger: { amount, from: 0, ease }`. | fixed | |
| OT8 | The stack-grid outro lives in `src/demo/` at `/demo/outro/` | fixed, Leo's feedback | |

### Panel (PN)

| Id | Decision | Default | Setting |
|---|---|---|---|
| PN1 | The panel header: a 5 px dot, "AI-50" in `#1d1d1c` and "HERMENEUTICS" in `#8f8d87`, 8 px Medium uppercase | fixed, Figma | |
| PN2 | The metrics screen: a kit display with radius 22 and 8 px padding. Its tab row holds COLOR, DECAY and the third tab as kit `Tabs` on ui-sdk, the active one in the accent, with the view's `M_Tag` ("NANO-BANANA") at the right, over a dotted rule. | fixed, Figma | |
| PN3 | The third tab. Default for Leo to confirm. | LOGS | `panel.third` (logs, contrast, counts, four) |
| PN4 | Readouts: three per tab as a definition list, in Figma's on-screen order. COLOR shows Colorfulness, Color Harmony and COLOR Entropy; DECAY shows Drift, Similarity and Visual Quality. Each value is the frame under the playhead. | fixed, Figma | |
| PN5 | Each readout's label and value open a kit hover card (ui-sdk `HoverCard`) on hover or focus, and on a tap on touch, saying what it measures, its formula, and what higher and lower mean, from `content/metrics.json` | fixed, Figma | |
| PN6 | Metric names. Default for Leo to confirm. | Figma's labels | `panel.names` (figma, narrative, both) |
| PN7 | The chart: the tab's metrics as one line each in its `G_Color` across all 50 frames, each normalized to its own range, with the white vertical playhead line and, on DECAY, the rupture ticks, restyled to spec-01. It sits under the readouts. | 72 px tall, ruptures on | `chart.h`, `chart.ruptures`, `chart.ruptureBelow` |
| PN8 | LOGS: the 50 prompts as a numbered list, following playback. A tap shows that frame immediately. | fixed, Figma | |
| PN9 | The findings list: the kit's LCD with the column heads FRAME and FINDING. Each finding is one row button with its two-digit frame and its full text, every paragraph. Several findings can share a frame. No kind color and no area icon. | fixed, Figma | |
| PN10 | The active finding follows playback in the LK12 style, and the list scrolls to keep it in view | on | `panel.follow` |
| PN11 | A tap on a finding shows its frame immediately with the crossfade. A finding with an area opens the loupe on it and clears per the `Inspect` rules. | fixed, Figma and Leo's spec | |
| PN12 | The toggle group: LOUPE, BBOX and ABOUT as kit toggles, 62 × 48 with an LED dot at the top left and an 8 px label, on ui-sdk `ToggleGroup` and `Toggle`. ABOUT opens the Dialog and holds no pressed state. | fixed, Figma | |

### Boxes (ST)

| Id | Decision | Default | Setting |
|---|---|---|---|
| ST1 | BBOX draws boxes on the frame under the playhead ("show or hide bounding boxes when user tap this"), each with its label chip | fixed, Figma | |
| ST2 | Which boxes, and the confidence floor. Default for Leo to confirm. | Leo's labels, 0.35 | `bbox.show` (labels, tags, all), `bbox.minConf` |
| ST3 | Boxes belong to the frame the stage shows whole. Playing, a frame's boxes show once the crossfade into it has run (`image.fadeMs`, or `a11y.reducedFadeMs` under reduced motion). Paused or ended, they show for the frame at the playhead, wherever it stopped. While a scrub, settle or shuttle carries the playhead, they show only on a frame it stands exactly on | fixed | |
| ST4 | Box style | 2 px stroke, 12% fill, label chip on | `overlay.strokePx`, `overlay.fill`, `overlay.chips` |
| ST5 | The count labels are data in `stats.json`, seeded with neon 招牌, Chinese characters, food delivery worker and 舞獅, each with its Grounding DINO phrase. Leo edits them in developer mode's Labels folder. | fixed, Leo's spec | |
| ST6 | A polite status line names what BBOX shows, such as "6 boxes on frame 7: 3 neon signs, 2 Chinese characters, 1 food delivery worker" | fixed | |

### Developer mode (DV)

| Id | Decision | Default | Setting |
|---|---|---|---|
| DV1 | `?devmode=true` shows the developer mode key. Without it there is no key, no dev code and no saved setting. | fixed, Leo's decision | |
| DV2 | The key: a round 40 px chevron key at the right edge of the viewport, vertically centred, in the split arrangement; DEV in the top bar in the sheet arrangement | fixed, Figma | |
| DV3 | Stats.js corner | top-left | `dev.statsCorner` (top-left, top-right, bottom-left, bottom-right) |
| DV4 | The pane: a side pane sliding in from the right in the split arrangement, a bottom sheet in the sheet arrangement | starts closed | `dev.paneOpen` |
| DV5 | Record shows in developer mode on desktops only, at the left of the toolbar row. Default for Leo to confirm. | dev only | `record.public` |
| DV6 | Record pauses playback, stamps the anchor under the playhead and opens a one-line field. Enter saves and Esc cancels. | fixed, Figma | |
| DV7 | A double click or double tap on a finding edits it in place. Enter saves, Shift+Enter adds a paragraph, Esc cancels. | fixed, Figma | |
| DV8 | Findings save to the repo under `pnpm dev`, and to a browser draft with export on previews | fixed | |
| DV9 | pr-22 compiles developer mode out of the production build before the public launch. Previews and `pnpm dev` keep it. | fixed, Leo's decision | |

### About (AB)

| Id | Decision | Default | Setting |
|---|---|---|---|
| AB1 | Opening About pauses playback | on | `about.pauses` |
| AB2 | Open and close durations. With DL7 off the dialog fades and scales slightly. The Dialog is controlled, so a close runs its GSAP exit first and sets `open` false when the tween ends. | 360 ms, 240 ms | `about.openMs`, `about.closeMs` |
| AB3 | The ABOUT toggle, in the toolbar row or the top bar, opens About ("show about modal when user tap this"), and the morph starts from it | fixed, Figma | |

### Delight (DL)

| Id | Decision | Default | Setting |
|---|---|---|---|
| DL1 | Typed prompts (IN1 to IN3). Off, each prompt appears whole and Send breathes at once. | on | `delight.typing` |
| DL2 | Send's glow after motion-primitives' glow-effect: a static blurred gradient in Gemini's colors behind Send, breathed by opacity and scale or turned by rotation. Off, IN4's single-color ring breathes. | on, breathe, 8 px blur (at most 20) | `delight.glow`, `delight.glowMode` (breathe, rotate), `delight.glowBlurPx` |
| DL3 | Vaul sheet for the phone panel with Figma's two states: peek (the header and the top of the screen) and up. Off, the ui-sdk `Drawer` holds the panel in the same two states. Default heights for Leo to confirm. | on, 64 px and 52% of the app height | `delight.vaul`, `delight.vaulPeek`, `delight.vaulUp` |
| DL4 | Progressive blur at the end of the findings list and LOGS, after Magic UI | on, 25% of the list height, strongest layer 16 px | `delight.blur`, `delight.blurHeight`, `delight.blurMaxPx` (at most 20) |
| DL5 | Sliding tab highlight after motion-primitives' animated-background, in place of the kit Tabs' indicator | off, 300 ms, overshoot 1.2 | `delight.tabHighlight`, `delight.tabMs`, `delight.tabOvershoot` |
| DL6 | A "+" label beside the pointer over the stage after motion-primitives' cursor, fine pointers only | off, 16 px offset, 150 ms lag | `delight.plusCursor`, `delight.plusOffsetPx`, `delight.plusLagMs` |
| DL7 | About opens as a morph from the ABOUT toggle after motion-primitives' morphing-dialog, on AB2's durations. Off, AB2's fade and scale. | on, overshoot 1.1, content fade 120 ms | `delight.morph`, `delight.morphOvershoot`, `delight.morphFadeMs` |
| DL8 | About's text scrambles in after Fancy Components' scramble-in, the title first and each paragraph after it | on, 900 ms, 4 scrambled letters, 80 ms between blocks | `delight.scramble`, `delight.scrambleMs`, `delight.scrambleLetters`, `delight.scrambleOffsetMs` |
| DL9 | The intro counter's blur-fade and number-ticker (IN15). Off, the number changes in place. | on | `delight.ticker` |
| DL10 | The thinking bar's text shimmer (IN22). Off, a static "Thinking". | on | `delight.thinking` |
| DL11 | The prompt's FLIP and the thread rows' animated-list entry (IN17, IN18). Off, rows appear at once. | on | `delight.rows` |
| DL12 | The thread's speed blur and warp (IN21). Off, the thread moves without blur or warp. | on | `delight.speedBlur` |

### Accessibility (AX)

| Id | Decision | Default | Setting |
|---|---|---|---|
| AX1 | Reduced motion swaps motion for fades, per the Reduced motion section | 150 ms fades | `a11y.reducedFadeMs` |
| AX2 | The stage caption updates only when the playhead settles on a frame | fixed | |
| AX3 | The intro's live region speaks at the two manual sends, at the start of the auto rounds, and at the end | fixed | |
| AX4 | The UI cannot be zoomed by pinch or double tap on touch devices (ZM7), so a low-vision visitor cannot pinch the controls larger. Safari's text size control still scales the page and the layout reflows (inferred, checked on the iPhone and iPad), iOS's system Zoom still works, and `look.typeScale` enlarges Figma's small type. | fixed, Leo's spec | |
| AX5 | Interruptions: every animated piece of UI chrome takes a new input at any moment, retargets from where it is, and ends in the state the last input asked for. GSAP tweens use `overwrite: "auto"`. | fixed | |

## Layout and input

The analyzer follows Leo's Figma file, maxxing-mocks. [The Figma digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md) gives every frame, measurement and annotation, with screenshots in `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/media/figma/`. Leo calls the file a sketch: spacing and layout are not polished, but it shows how things are laid out and organised and how the phone layout works. Its measurements are the starting values, and the pane tunes them.

### Arrangements per breakpoint

Two arrangements, from Figma's two widths. The split arrangement is Figma's "desktop with dev mode" frame. The sheet arrangement is its "mobile" and "mobile-sheet up" frames. Sizes at the reference viewports come from Playwright 1.66's device profiles; the iPad profile reports the whole screen, so its numbers are an upper bound until the probe pins Leo's Safari viewport. The stage's outer box is the display with its 11 px bezel, and the image sits inside.

| Arrangement | When (L1) | Top to bottom | At the reference size |
|---|---|---|---|
| Sheet | app narrower than 700 px, or less than 0.9 times as wide as it is tall | top bar (BBOX, LOUPE; DEV, ABOUT), stage, page wheel row, panel sheet peeking at 64 px | iPhone 16, 393 × 659: display about 342 × 451 with a 320 × 429 image. iPad Pro 11 portrait, 834 × 1194: display about 736 × 978 with a 714 × 956 image. |
| Sheet up | the sheet pulled up | stage shrunk and centred, wheel row, sheet at 52% of the height with Close, the screen without the chart, the findings | iPhone 16: display about 182 × 236 with a 160 × 214 image above a 343 px sheet |
| Split | otherwise | player card (stage, wheel row) beside the panel card (header, screen, findings, toolbar row) | 1440 × 900: cards 856 tall, display about 565 × 749, panel 336. iPad Pro 11 landscape, 1194 × 834: cards 790 tall, display about 516 × 683. 1024 × 768: display about 466 × 617. |
| Split, short | split with an app height under 600 px (`layout.chartMinH`) | as split, with the screen's chart hidden | iPhone 16 landscape, 734 × 343: cards 319 tall, display about 164 × 212 |

- **Split details.** The cards are centred with 12 px between them, 28 px of padding above and 16 px at the sides and below. The player card's width follows its stage, so on wide screens the pair sits in the middle of the page with the `#eeeeec` page around it. In the panel card the screen keeps Figma's 196 px height with its chart (the readouts and tabs take the top 116 px), the toolbar row is 48 px, and the findings list takes the rest. In developer mode the dev chevron sits at the viewport's right edge, and the pane slides in over the page from there.
- **Sheet details.** The top bar's toggles keep Figma's 62 × 48 size. The wheel row's keys keep 48 px and the wheel takes the width between them. The sheet peeks with the panel header and the top edge of the screen; a tap or an upward drag pulls it up ("tap or drag to slide up"), and a downward drag minimises it ("drag down to minimise"), as does Close. Pulled up, the top bar hides and the stage shrinks to the space above the sheet ("shrink when bottom sheet is slided up. also hide top bar buttons"), with the stage still live and the wheel still in reach. The screen shows the tabs and readouts without the chart ("remove bar/line chart on mobile"). Record never shows here.
- **Everywhere.** The app fills `100dvh` and pads with `env(safe-area-inset-*)` under `viewport-fit=cover`. `overscroll-behavior: none` stops the rubber band on the page, and the sheet, the dialog, the pane and the lists set `overscroll-behavior: contain`. The image keeps the view's ratio within 1 px. Everything below the app root sits inside one `<Hardware>` root, except the intro. No rule uses `transition: all`.

### Component map

Every Figma part names its kit component, as Leo's annotations do. pr-26 builds the analyzer from these parts and moves what survives of main's `src/app/inspector/` and `src/app/transport/` into `src/app/analyzer/`.

| Figma part (annotation) | Kit part | ui-sdk | File |
|---|---|---|---|
| Stage ("component: display") | `display` | | `src/app/Stage.tsx` |
| Page wheel row ("component: pagination") | `page-wheel`, `button` keys | `Pagination` | `src/app/timeline/PageWheel.tsx` |
| Player card and panel card | `hardware` panel surface | | `src/app/analyzer/{Analyzer,PlayerCard,PanelCard}.tsx` |
| Panel header | `hardware` type | | `src/app/analyzer/PanelHeader.tsx` |
| Metrics screen ("referenced from spec-01.vercel.app/dashboard") | `display` | | `src/app/analyzer/Screen.tsx` |
| Screen tabs | `tabs` | `Tabs` | `src/app/analyzer/ScreenTabs.tsx` |
| Readouts and their cards | `display` type, `hover-card` | `HoverCard` | `src/app/analyzer/{Readouts,MetricCard}.tsx` |
| Chart ("replaced with the existing line charts") | main's `NoiseChart`, restyled | | `src/app/analyzer/MetricChart.tsx` |
| LOGS ("a log of all the prompts") | `scroll-area`, `hardware-item-list.css` | `Listbox` | `src/app/analyzer/Logs.tsx` |
| Findings list ("referenced from the dashboard demo") | `lcd`, `hardware-item-list.css`, `scroll-area` | `Listbox` | `src/app/analyzer/{Findings,FindingRow}.tsx` |
| Toolbar row ("component: toggle group") | `toolbar`, `button` | `ToggleGroup`, `Toggle` | `src/app/analyzer/Toolbar.tsx` |
| Record | `button` | `Button` | `src/dev/RecordKey.tsx` |
| Dev chevron and DEV | `button` | `Toggle` | `src/dev/DevKey.tsx` |
| Phone top bar ("topbar buttons") | `toolbar` | `ToggleGroup`, `Toggle` | `src/app/analyzer/TopBar.tsx` |
| Phone sheet and Close | Vaul, or `drawer` | `Drawer` | `src/app/analyzer/PanelSheet.tsx`, `src/app/delight/VaulSheet.tsx` |
| About | `dialog` | `Dialog` | `src/app/About.tsx` |
| Tweakpane in a bottom sheet | `drawer` | `Drawer` | `src/dev/Pane.tsx` |
| BBOX overlay | | | `src/app/stage/Boxes.tsx` |

### Copy from Figma

- Panel header: "AI-50" and "HERMENEUTICS".
- Tabs: "COLOR", "DECAY", "LOGS" (decision 1). The screen's right label is the view's `M_Tag`, "NANO-BANANA" for HK.
- Readout labels, stored in `G_Name` with Figma's casing and drawn uppercase: "Colorfulness", "Color Harmony", "COLOR Entropy", "Drift", "Similarity", "Visual Quality".
- Hover cards: `G_What`, `G_Formula`, `G_High`, `G_Low` and `G_Cite` restate Figma's metric annotations in the site's voice, with Hasler and Süsstrunk's formula, Shannon entropy, Cohen-Or's templates, LPIPS, SSIM and CLIP-IQA's prompt pair ([Metrics on the panel](#metrics-on-the-panel)).
- Findings: column heads "FRAME" and "FINDING".
- Toggles: "LOUPE", "BBOX", "ABOUT", and "DEV" in the phone's top bar.
- LOGS shows `F_Prompt` from `frames.json`. Figma's sample text runs the "Try harder" sentences together without spaces; that is a paste artifact, and the data keeps the spaces.

### Page wheel

The kit's `PageWheel` under the stage, with `pageCount = V_Rounds`.

- The wheel shows the round under the playhead and turns with playback.
- A tap on a page shows that frame immediately: a seek, which the stage draws as one `image.fadeMs` crossfade from the frame on screen.
- Its previous and next keys step one frame. A long press shuttles (TR2 to TR4), through the same `HoldGesture` as the arrow keys, and release lands per TR4. Previous and next set `-webkit-touch-callout: none` and `user-select: none`, so a long press on iOS opens no callout.
- The wheel is ui-sdk `Pagination` underneath, a navigation landmark of buttons that screen readers and keyboards already handle. A visually hidden ui-sdk `Slider` beside it takes the screen reader's adjust gesture, one frame per step, with value text such as "Frame 7 of 50".

### Demo timelines

The filmstrip, the reel, the hover skimmer, the tiles and the stack-grid outro live in `src/demo/`, built on preview builds and `pnpm dev` at `/demo/`, `/demo/reel/` and `/demo/outro/`, with their rows in `src/demo/settings.ts`. They keep their pr-05 and pr-06 specs, tagged `@demo`, and pr-22 leaves them out of the production build. The analyzer never imports from `src/demo/`, which a lint rule enforces.

### Loupe (desktop)

- **Showing it.** The LOUPE toggle toggles it, scaling in at the image's centre or wherever it last stood. A click on the image (a press and release that moves under 4 px) shows it there, or moves it there when it already shows. A click on the loupe itself dismisses it and turns the toggle off (LP14). The scale-in runs from nothing to full size with the LP2 overshoot. Hiding scales it out without one.
- **Moving it.** A press on the loupe and a drag relocates it, with pointer capture, and it stays where it is dropped. It never follows the cursor. Its centre is clamped to the image. During the drag the document turns off text selection and everything outside the stage is `inert` (LP13). A second pointer during a drag is ignored.
- **The lens.** The stage canvas draws the lens as a second pass. Inside the circle, each pixel samples the source at the centre plus its offset divided by `loupe.zoom`, bent by magnify-3d's exponent profile so the edge bulges like glass (`loupe.exp`, higher is flatter). The same pass draws the rim, the highlight and the drop shadow, so nothing in the DOM covers the image. The zoom readout is a small DOM label on the rim, so its text stays crisp.
- **Its pixels.** On a settled frame the lens samples the `zoom` tier, native size, which loads on demand (MD5). Until it arrives, and while the playhead moves, the lens samples whatever the stage draws.
- **Controls.** Per LP9. The loupe is focusable as one element named, for example, "Magnifier at 42% across, 60% down, 2.5 times". L shows it and moves focus to it, so a keyboard user can move it with no pointer. While it has focus the arrows move it by `loupe.keyStep`, Shift and an arrow by `loupe.keyStepShift`, and the frame-step arrows do not fire. Esc hides it and returns focus to the LOUPE toggle.
- **With everything else.** The hover cue is off while the loupe shows. Play, step and shuttle leave the user's loupe in place (LP11). A finding's area borrows the loupe and hands it back when the finding clears.

### Zoom on phones and tablets

- **Gestures.** The stage takes pointer events with `touch-action: none` and pointer capture. Two pointers pinch: the scale follows the distance between them and the pan follows their midpoint, so the point under the fingers stays under them. One pointer pans while zoomed. While a finger is down the media follows it 1:1 with no easing. Scale runs from fit (1) to `zoom.max`. Past either end, and past a pan edge, the media gives on ZM4's rubber-band curve, where `x` is the distance past the limit and `d` the stage's size on that axis, and springs back on release. A pan released with speed coasts on ZM9's deceleration from the finger's velocity. A third finger is ignored, and lifting one of two fingers hands the gesture to a one-finger pan without a jump.
- **Double tap.** Two taps within `zoom.doubleTapMs` and `zoom.doubleTapSlopPx` zoom to `zoom.doubleTap` centred on the tap, or return to fit when zoomed. A single tap on the stage does nothing on touch, so no tap anywhere waits for a possible second one.
- **The touch loupe.** The LOUPE toggle shows a fixed loupe at the image's centre with the desktop loupe's look (ZM10). A tap on it or a pinch dismisses it, and the toggle turns off.
- **Drawing.** The zoom is a scale and an offset uniform on the stage plane, so a pinch costs no more per frame than a still. Once the scale needs more pixels than the stage tier holds, the `zoom` tier loads for the frame on screen (MD5).
- **The UI cannot be zoomed.** Leo's spec: the media zooms, the controls never do. It is built with `touch-action` alone. Every UI region sets `touch-action: pan-x pan-y`, which keeps list scrolling and turns off browser pinch and double-tap zoom on it. The stage and the sheet set `none`. The viewport meta stays `width=device-width, initial-scale=1, viewport-fit=cover` and never carries `user-scalable` or `maximum-scale`. The tradeoff is AX4.
- **Checked on the devices.** WebKit may still zoom the page on a pinch that starts on one region and spreads over another (inferred). The probe's zoom page (`/probe/#zoom`) highlights each region in turn, the top bar, the stage, the wheel row, the sheet, the panel card and the gaps between them, asks for a pinch and a double tap on each, and records `visualViewport.scale`, which must stay 1. Leo runs it on the iPad Pro and the iPhone 16 at pr-10 and pr-18. If any region lets the page zoom, pr-10 adds a `preventDefault` on WebKit's `gesturestart` and `gesturechange` at the app root as a backstop, and the viewport meta still never changes.
- **Overlays follow.** Boxes and a finding's loupe map through `frameToStage` with the current `View2D`, so they stay on their spot while the media zooms. A pinch dismisses a finding's loupe.

### Overlays

- One SVG layer sits inside the display above the canvas, sized to the image. With BBOX on it draws the frame's boxes from frame units through `frameToStage`, so the same boxes fit every tier, arrangement and zoom.
- At most one inspection shows at a time (`Inspect`): a finding's loupe, or BBOX narrowed to one label. Showing one clears the other.
- Boxes belong to the frame the stage shows whole, so they come with each frame through playback once its crossfade has run, stay while paused, and hide during a crossfade or while a scrub carries the playhead across frames (ST3). Each box carries its label chip in the label's color, and the layer is `aria-hidden`. The polite status line says what is shown (ST6).

### Input map

| Action | Keyboard | Mouse or trackpad | Touch | Screen reader |
|---|---|---|---|---|
| Play or pause | Space | not available (TR1) | not available unless `play.touchKey` is on | Space, or the PLAY toggle when it is on |
| Step one frame | Left and Right arrows | Wheel's previous and next keys | Wheel's previous and next keys | Wheel's previous and next keys, or the adjust gesture on the hidden slider |
| Shuttle | Hold an arrow | Hold previous or next | Long-press previous or next | not available |
| Go to a frame | Enter on a page, a prompt or a finding; Home and End on the hidden slider | Click a page, a prompt or a finding | Tap a page, a prompt or a finding | Activate a page, a prompt or a finding |
| Switch the screen's tab | Arrows inside the tab list | Click a tab | Tap a tab | Tabs, as ui-sdk announces them |
| Read a metric's card | Focus the readout | Hover the readout | Tap the readout | The readout's description, read without opening the card |
| Loupe | L, then + and -, [ and ], arrows while focused, Esc | LOUPE, a click on the image, a click on the loupe to dismiss, drag to move, wheel with Shift or Option | LOUPE shows the fixed loupe, a tap dismisses | LOUPE; the focused loupe announces its place and zoom |
| Zoom the media | not available | not available | Pinch, pan, double tap | not available |
| Boxes | B | BBOX | BBOX | BBOX, announced as pressed or not; the status line says what is marked |
| About | Enter on ABOUT | ABOUT | ABOUT | ABOUT |
| Panel sheet | not available | not available | Tap or drag the sheet up; drag down or Close | the sheet's handle button, "Show panel" or "Hide panel" |
| Developer mode | Enter on its key, with the flag | The chevron | DEV | Its key, with the flag |
| Record | N, in developer mode on a desktop | Record | not available | Record |
| Edit a finding | Enter on a focused finding, in developer mode | Double click a finding | Double tap a finding, in developer mode | Enter on a focused finding |
| Skip the intro | Esc, or Enter on "Skip intro" | "Skip intro" | "Skip intro" | "Skip intro" |
| Start Analysis | Enter on "Start Analysis" | Click the stack or the label | Tap the stack or the label | "Start Analysis" |

### Keyboard and screen reader paths

- Tab order in the split arrangement follows Figma's reading order: the stage, the wheel's previous key, the wheel, next, the panel's tabs, the readouts, the list (findings, or the prompts on LOGS), Record in developer mode, LOUPE, BBOX, ABOUT, then the developer mode key with the flag, then the loupe itself when shown. In the sheet arrangement the top bar comes first. During the intro, "Skip intro" comes first and Send second.
- The stage is a `<figure>` whose visually hidden caption updates when the playhead settles on a frame, with "Round 7 of 50." followed by `F_Alt`. It stays quiet during playback and shuttles.
- Each readout carries its hover card's text as a visually hidden description. The chart is `aria-hidden`, and a visually hidden line per metric gives its first value, last value and peak round.
- The intro has one polite live region. It announces the two manual sends, the start of the automatic rounds, and "Round 50. Start Analysis." It never announces each round.
- Every shortcut goes through `registerShortcut`. A key the focused control handles stays with that control, every shortcut is off while the Dialog, the sheet, the pane or a text field has focus, and the pane keeps its own keys while it has focus.
- Focus rings use `:focus-visible`, drawn by the kit's keyboard-only focus rules.

### Targets and icons

- Every control has an active area of at least 40 × 40 CSS px. An icon draws at 24 px inside it, and padding or a `::before` extends the hit area where the kit's visible part is smaller. Adjacent targets never overlap.
- Figma's sizes already meet it: the toggles are 62 × 48, the wheel keys and Record 48, Close and the dev chevron 40. Finding and prompt rows are at least 40 px tall (LK5).
- On touch devices the UI sets `touch-action: pan-x pan-y` and the stage `none` (ZM7), which also removes the double-tap delay.
- Icons in use: `chevron_left`, `chevron_right` (the wheel keys and the dev chevron), `close`, `send`, `zoom_in`, `filter_center_focus`, `edit`, `delete`, `content_copy`, `download`, `upload`, plus whatever the kit adapter maps (`expand_more`, `add`, `remove`, `more_horiz`, `check`). Record's red dot and the toggles' LEDs are the kit's own shapes. Each icon is 150 B to 900 B of SVG.

### Reduced motion

`prefers-reduced-motion: reduce` is read by GSAP `matchMedia`, by a Theatre flag from the same query, and by the stage. It changes these:

- The typed prompt appears whole. Intro reveals become fades, the thread jumps instead of scrolling, the counter changes in place, and the automatic interval is fixed at 400 ms. "Skip intro" stays.
- The outro becomes a crossfade from the chat to the analyzer on frame 01. The stack and its breathing are skipped.
- The crossfade between frames stays, because it is content, at `a11y.reducedFadeMs`.
- The loupe fades in and out without scaling. The double-tap zoom jumps without animating. The hover cue is off.
- The sheet slides in `a11y.reducedFadeMs` through a CSS override, because Vaul does not read the query. The About dialog fades.
- Delight effects: the glow holds still, the tab highlight and the "+" label move without easing, About's morph becomes AB2's fade, the text shows whole with no scramble, and the speed blur and warp are off.
- Playback is content and starts only when the user presses Space or the PLAY toggle.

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

Build the player chrome on ui-sdk under the spec-01 skin. It costs about 24 KB from a kit the site already ships. Video.js would add 88.7 KB of controls that need restyling, and a second component system on the same screen. Its time slider shows thumbnail previews in a popup, not a filmstrip or a reel. Borrow from Video.js 10 instead: read its accessibility guide and its keyboard and gestures guide while building pr-24, pr-26 and pr-10.

### Kit, loupe, effects and tools

| Project | License | Maintenance | Gzip | Verdict |
|---|---|---|---|---|
| spec-01, `shuding/spec-01` | MIT | Created 13 Nov 2026, last commit 14 Nov 2026, 161 stars | 170 KB CSS for the whole skin, of which 106 KB is textures; the site imports part of it | Adopt, vendored. See [UI kit: spec-01](#ui-kit-spec-01). |
| Stats.js, `stats.js` 0.17.0 | MIT | Mature, 9162 stars | 1.3 KB | Adopt, developer mode only |
| magnify-3d 1.0.4 | MIT | 50 stars, last push 2019 | not measured | Borrow its lens model (zoom 1 to 15, exponent 1 to 100, radius, outline) and its wheel controls (wheel for radius, Shift for zoom, Ctrl for exponent), keeping the MIT notice where code is adapted. Ctrl+wheel becomes Option+wheel here, because a trackpad pinch arrives as Ctrl+wheel. |
| netzgesta loupe.js 2.0 | Netzgestade non-commercial licence, not open source | Old | not measured | Reference only, for drag-to-relocate. No code. |
| js-img-magnify | No licence | 3 stars, Oct 2023 | not measured | Reference only, for its short option list. No code. |
| atelier-ui Stacking Grid and Pixel Media | Its licence page did not render its terms. Pro components need a key. | Atelier UI 1.0.0, 2.0 in development | not measured | Reference only. They are built on React Three Fiber, drei and Motion and install through shadcn with Tailwind v4. The site draws with three.js directly and animates with GSAP, so the outro's stack, the stack-grid demo and the hover cue rebuild each effect from its documented parameters and copy no code. |
| RAM++, `xinyu1205/recognize-anything` and its Hugging Face weights | Apache-2.0 | code at `7cb804a`, weights at `84d4aee` | offline only | Adopt in `analysis/ground/` for tags, never shipped. See [Tags and boxes: RAM++ and Grounding DINO](#tags-and-boxes-ram-and-grounding-dino). |
| Grounding DINO, `IDEA-Research/grounding-dino-base` | Apache-2.0 | weights at `12bdfa3` | offline only | Adopt in `analysis/ground/` for boxes, through transformers, never shipped |
| transformers, huggingface_hub | Apache-2.0 | 4.55.4, 0.34.4 | offline only | Adopt, pinned in `analysis/ground/requirements.txt` |
| lpips, `richzhang/PerceptualSimilarity` | BSD-2-Clause | 0.1 weights | offline only | Adopt for Drift |
| torchmetrics and piq | Apache-2.0 | pinned in `analysis/requirements.txt` | offline only | Adopt for CLIP-IQA's Visual Quality |
| scikit-image | BSD-3-Clause | Active | offline only | Adopt in `analysis/measure.py` for colour, SSIM and the hidden extras |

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
| `@ui-sdk/react` parts | Apache-2.0 | 0.1.0-beta.25 | 14.6 KB for `Button`, 41.8 KB with `Tooltip` | Adopt in the analyzer chunk, never in the intro |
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
| `thumb` | 168, 168 × 225 | the fallback while frames change faster than decoding, the demo strip and reel tiles, the blurred start of each intro reveal | q80 |
| `mid` | 1008, 1008 × 1350 | intro chat images, the outro planes, and the stage when its width in device pixels is 1008 or less at load, which covers phones (MD4) | q90 |
| `full` | 1344, 1344 × 1800 | the stage on larger screens, kept when the stage shrinks (MD4) | q92 until Leo picks from the contact sheet |
| `zoom` | native, 896 × 1200 for frames 01 to 12 and 1792 × 2400 for 13 to 50 | the loupe and the touch zoom, one frame at a time, on demand | q90 until Leo picks from the contact sheet |

- Frames 13 to 50 downscale from 1792 × 2400. Frames 01 to 12 upscale from 896 × 1200 with Lanczos3, 1.125× for `mid` and 1.5× for `full`. The `zoom` tier never resamples, so the loupe shows the pixels Gemini made. No AI upscaler touches any tier, because it would invent detail in a forensic piece. `F_NatW` and `F_NatH` keep the native size so a finding can point at it.
- File names carry an 8-character content hash, for example `07.full.3fa9c1d2.webp`, so `public/_headers` can mark `/media/*` as `Cache-Control: public, max-age=31536000, immutable`. `registry.json` is the one unhashed file and is served `no-cache`.
- The tiers are build output. `pnpm build` regenerates them, skips any tier whose source hash is unchanged, and git ignores them.
- `scripts/contact-sheet.ts` writes `/dev/contact-sheet/` on dev and preview builds, with 1:1 crops of the master next to the `full` tier at q85, q90 and q95 and the `zoom` tier at q85, q90 and q95. Leo picks the qualities that keep the glitch dither and neon-text grain. q85 already smoothed them at native size.
- Byte totals are measured by the script, not guessed. The `full` tier is the one to watch on the critical path, inferred at about 0.6 to 0.9 MB per frame. The `zoom` tier never preloads, so its total matters less than its per-frame size, inferred at about 1 to 1.5 MB for the 1792 frames.


## Playback: the hardest requirement

"No flicker, no buffering, everything loads in an instant" breaks into four facts the design uses:

- Every frame a user can land on is a still. If the stills are fetched and the ones near the playhead are decoded, every tap, step and finding ends on a picture already in memory. The crossfade only fills `image.fadeMs` between two decoded stills.
- Frames change fastest during a shuttle at 8× and during a run of page taps. That is random access across the decode window, so the engine keeps the window warm in both directions.
- The intro is the loading window. Two manual sends plus 48 auto rounds take about 30 s. The prefetch queue loads the Theatre core chunk, which round 3 needs, then thumbs, then the stage tier for the device, then the analyzer chunk with the kit CSS and the analysis JSON. A chosen target jumps the queue. The `zoom` tier never preloads.
- The 50 thumbs decode up front, 7.6 MB as bitmaps. Whenever frames change faster than decoding can follow, the stage samples the thumbs and swaps to the sharp tier as soon as it lands. The stage is never blank.

### Images only

The three.js stage has one plane, two textures and a `mix` uniform. During playback each frame holds for `play.frameMs` (1000 ms by default, never below 500), then the shader crossfades still `r` into still `r + 1` over `image.fadeMs`, eased by `image.ease`. A step, a page tap, a finding or a prompt is a seek: the stage crossfades from the frame on screen to the target over the same `image.fadeMs`. A shuttle runs the timeline at its rate with the same crossfade, so the frames blur into each other only as fast as the rate asks. There is no video, no clip and no audio anywhere in the engine, the content or the build.

Every presented frame is reported to the probe as `{ requested, shown, source, ts }`, where `source` is `still`, `blend` or `thumb`. The tests read it.

### The stage's passes

One canvas and one WebGL context draw, in order:

1. The base plane: the crossfade between two stills, with the touch zoom's scale and offset (`View2D`) as uniforms.
2. The hover cue: a `hover.grid`² float texture of pointer velocity, faded by `hover.trail` each frame and sampled with nearest filtering, offsets the base plane's lookup per block, with `hover.aberration` splitting the channels. It costs one tiny texture upload per frame while the pointer is over the stage, and nothing otherwise.
3. The loupe: a second pass over the lens circle that samples the `zoom` tier texture, or the base plane's output while the playhead moves, with the exponent profile, the rim, the highlight and the shadow.

The overlays (boxes, the loupe's readout, the stage caption) are DOM above the canvas. The outro layer is a separate canvas that exists only during the outro.

### Where playback runs

- Playwright projects for Chromium, WebKit and Firefox at desktop size, plus a throttled touch project: Chromium at the iPhone 16's viewport with touch, a 4× CPU throttle through CDP, and a 10 Mbps, 100 ms RTT network. Playwright can throttle the CPU only in Chromium, so this project stands in for a slower phone. It is not an Android target.
- Playwright's iPhone 16 and iPad Pro 11 profiles run WebKit on Linux. They check layout and touch, never decode speed.
- Leo's iPhone 16 on iOS 27.2.1, in Safari and in Chrome, and his iPad Pro 11-inch (2nd generation) on the latest iPadOS, in Safari. Each preview serves `/probe/`. Leo opens it, taps Run, and copies the JSON. A rerun is the same URL and the same tap.

### iOS Safari limits the probe tests

- **Memory.** iOS reloads a tab that uses too much memory, with a limit that varies by device and is not published. The engine counts every decoded byte from the real sizes in the manifest. For HK, a `mid` still as an `ImageBitmap` is 5.4 MB, the 50 thumbs together are 7.6 MB, and a 1792 × 2400 `zoom` frame is 17.2 MB. Phones and tablets keep the decode window from MD3 and one `zoom` frame.
- **WebGL context loss.** The stage listens for `webglcontextlost` and restores the current frame on `webglcontextrestored`. The outro layer releases its context with `forceContextLoss()` when it is disposed, so two contexts never live past the outro. The probe counts losses.
- **Canvas size.** The backing store is capped at the source frame's width, so a 3× phone never allocates a buffer larger than the frame it shows. Zoomed views sample the `zoom` texture without enlarging the backing store.
- **Heat.** Three full plays in a row. The `step` and `shuttle` numbers from the third play must match the first within their spread.

### Pass predicates, written before any run

Thresholds read desktop / phone. Phone means the throttled touch project and the real iPhone 16 in Safari and Chrome. The real iPad Pro is held to the phone thresholds.

| Name | Metric | Probe | Fails at |
|---|---|---|---|
| `stall` | Frames shown late after the analyzer opens | engine underruns: a frame's still not decoded when its hold starts | any |
| `fade` | The crossfade between frames during playback | gap between presented frames, plus mean luminance of each presented frame | a gap over 25 ms during a crossfade, or any blank frame |
| `step` | Arrow key, a wheel key, a page, a prompt or a finding | input to the first frame of the crossfade toward the target, 50 times, and the target still on screen by `image.fadeMs` plus 50 ms | p95 over 50 / 80 ms to the first frame |
| `shuttle` | Shuttle at 4× | presented frames per second and staleness, both directions | under 24 fps, or a frame older than 100 ms |
| `loupe` | Dragging the loupe on a desktop | dropped frames from `rAF` gaps over a 2 s drag, and the time from showing it on a settled frame to the `zoom` tier in the lens | over 2% dropped, or over 300 ms to the `zoom` tier at 20 Mbps |
| `zoom` | Pinch and pan on touch | dropped frames from `rAF` gaps over a 2 s pinch and pan, and the time from the pinch's end to the `zoom` tier on screen | over 2% dropped on the iPhone and the iPad, over 5% on the throttled touch project, or over 400 ms to the `zoom` tier at 10 Mbps |
| `memory` | After three full plays, 100 steps, 20 loupe or zoom sessions | desktop: `JSHeapUsedSize` from CDP. iPhone and iPad: the engine's decoded-byte count, tab reloads, context losses. | desktop: over 400 MB. iPhone and iPad: over 300 MB, any reload, or any context loss. |
| `ready` | Media in memory | first paint to the last needed byte | desktop at 20 Mbps and 40 ms RTT: every still at the stage tier, the analyzer chunk and the analysis JSON before the outro ends. Phone at 10 Mbps and 100 ms RTT: all thumbs, the device's stage tier for rounds 1 to 10, and the analyzer chunk before the outro ends, then no `stall`. |

On stills, sampled screenshots confirm that `shown` matches the pixels with dHash. Run each probe 5 times per project and keep the spread with the number.

## Motion

### References

- Edgar Wright's quick-cut montages in *Shaun of the Dead* and *Hot Fuzz*. The same action repeats, and each cut gets shorter. Take the beat of the repeated send and image.
- Charles and Ray Eames, *Powers of Ten* (1977). The step ratio stays constant while a counter climbs. Take the steady ratio between intervals and the on-screen round counter.
- ChatGPT and Midjourney image previews, which go from blurred and noisy to sharp, scanning top to bottom. Take the develop effect for each image.
- Ryoji Ikeda, *data.tron* and *test pattern*. Take the overload stutter near rounds 40 to 47, where the images collapse.
- atelier-ui's Stacking Grid for the pile the outro gathers into, and a camera moving down a page for the pan into the analyzer.
- The loupe in Preview and Aperture: a lens that appears where you ask, stays where you leave it, and reads as glass with very little ornament.
- Photos' pinch and double-tap zoom on a photo.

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

### Outro: stack and pan

The outro runs in one layer, `src/motion/outro/layer.ts`: a full-screen three.js canvas with 50 planes textured from the `mid` bitmaps the chat already decoded, so it needs no new bytes. At round 50 the layer reads each chat image's rectangle, puts a plane exactly over it, and the DOM chat hides beneath.

1. **Gather.** The planes fly into one stack at the centre of the chat scene in a seeded shuffle (`outro.seed`), with frame 01 always on top. Frame 01 leads, its neighbours follow, and the rest trail on OT4's eased spread. Each plane lands with a small seeded tilt, so the stack reads as a pile of prints.
2. **Rest.** The stack breathes like Send (OT2), and "Start Analysis" sits under it as a native button anchored to the stack's bottom edge. The label and the stack both start the pan. "Skip intro" stays.
3. **Pan.** The camera moves down by 100dvh, from the Gemini scene to the analyzer laid out below it at opacity 1, as one GSAP move on `outro.panEase` over `outro.panMs`. Frame 01's plane flies from the stack to the stage's image rectangle, measured from the analyzer's DOM, and the rest of the stack sinks behind it and fades. On the last frame frame 01's plane sits exactly over the stage image, the layer disposes, and the analyzer takes input, paused at frame 01.

"Skip intro" and Esc run the short pan (OT5) from wherever the intro is. Under reduced motion the outro is a crossfade from the chat to the analyzer. The stack-grid variant, with its scatter and deal, lives at `/demo/outro/` as a demo. Leo's references for the stack are atelier-ui's Stacking Grid and a camera move down a page.

### Loupe and zoom motion

- The loupe scales from nothing to full size in `loupe.inMs` with `back.out(loupe.overshoot)`, from its centre, and scales out in `loupe.outMs` with no overshoot. A finding's loupe uses the same motion once its frame shows.
- Moving the loupe by a click on the image glides it there over 160 ms with `--ease-settle`. A drag follows the pointer with no easing.
- A double tap animates `View2D` over `zoom.animMs` with `zoom.ease`. A pinch or pan follows the fingers 1:1 with no easing. On release the pan coasts on ZM9's deceleration from the finger's velocity, and anything past a limit springs back on ZM4's curve, seeded with the same velocity so the hand-off has no jolt.

### Frame motion

- A step, a page tap, a finding or a prompt crossfades from the frame on screen to the target over `image.fadeMs` with `image.ease`. A new target mid-crossfade retargets from the mix on screen.
- During playback each frame holds for `play.frameMs`, then crossfades into the next.
- A shuttle runs the timeline at its ramping rate, and each frame change is the same crossfade, shortened to the time the rate leaves. Release lands per TR4.
- The demo strip and reel keep their own scrub motion at `/demo/`.

### Rules for all motion

- One element, one engine, per the Decisions section.
- Every duration, ease and distance comes from the settings registry or from Theatre's state, never from a literal in a component.
- Kit parts keep the kit's eases. The loupe and the delight effects Leo turns on are the only overshoots.
- Reduced motion follows the Reduced motion section.
- Animate only transform, opacity, `clip-path`, visibility and shader uniforms. Never animate layout properties, `box-shadow` or a CSS `filter`. The vendored kit's own press and focus transitions stay as shipped, and pr-18's motion review lists any that cost a repaint per frame. A CSS blur is static and at most 20 px, and any blur that moves is a shader uniform.
- Wherever several elements move together, give each a role: one leads, the ones it carries follow, decoration trails, and the rest stay still. A uniform stagger is never the answer (OT7).
- Every sequence survives interruption (AX5). Skip, Esc, a tap or a new gesture retargets from the current state, and nothing is left half shown.
- No automatic motion runs longer than 5 s without a way to stop it. The intro and outro have "Skip intro" (IN10), and playback starts and stops only with Space, or the PLAY toggle when it is on.
- CSS exit motion on ui-sdk popups uses `data-ending-style`, so the `Drawer` waits for it before it hides. ui-sdk cannot see a GSAP tween, so a GSAP exit, such as About's, runs on a controlled `open` that turns false when the tween ends.

## Testing

Every PR is test first. Its first commit adds the failing unit or Playwright spec, and the next commits make it pass. Playwright arrived in pr-01, and every later PR adds specs to the same suite.

### Local verification while GitHub Actions is blocked

GitHub Actions is blocked on billing, so no workflow runs on a push. `.github/workflows/ci.yml` stays in the repo, pr-23 drops its media job, and it runs again when billing returns. Until then each PR proves itself locally, on its own head commit, on the worker's VM, and its body carries the evidence:

- `pnpm tsc -b`, exit 0.
- `pnpm vitest run`, with the passed and failed counts.
- Targeted Playwright: the tags its Live box names, plus `@smoke`, in the projects the box names (all 5 device projects unless it says otherwise), with the passed and failed counts per project. A spec that cannot run on Linux, such as a real-device check, is listed as Leo's.
- Its Workers Builds preview URL for the branch, read from the Cloudflare bot's comment or check run on the PR, opened once to confirm it loads the analyzer. A failed preview build is fixed in the PR. A failure on Cloudflare's side is reported in the body with the build log link.
- After any rebase, the three commands run again on the new head, and the evidence block in the body is rewritten from that run.

The evidence block in each PR body reads:

```text
Verification (local, head <sha>, <date> HKT)
- pnpm tsc -b: pass
- pnpm vitest run: <n> passed, 0 failed
- pnpm e2e --grep "<tags>" --project <projects>: <n> passed, 0 failed (<per project>)
- Preview: <Workers Builds preview URL>
- Leo checks on devices: <list, or none>
```

### Playwright projects

Five device projects run the suite.

| Project | Profile | Engine | Viewport | Purpose |
|---|---|---|---|---|
| `desktop-chromium` | Desktop Chrome | Chromium | 1440 × 900 | function, perf |
| `desktop-webkit` | Desktop Safari | WebKit | 1440 × 900 | function, perf |
| `desktop-firefox` | Desktop Firefox | Firefox | 1440 × 900 | function |
| `iphone-16` | iPhone 16 | WebKit, touch | 393 × 659, 3× | sheet arrangement and touch |
| `ipad-pro-11` | iPad Pro 11, Leo's iPad Pro 11-inch (2nd generation) | WebKit, touch | 834 × 1194, 2×, until the probe pins Leo's Safari viewport | sheet arrangement in portrait, split in landscape, and touch |

A sixth project, `touch-throttled`, runs Chromium at the iPhone 16's viewport with touch, the 4× CPU throttle and the 10 Mbps, 100 ms network. It runs `@perf` and the CDP pinch spec only.

Layout specs also run each touch profile in landscape (iPhone 16 at 734 × 343, iPad Pro 11 at 1194 × 834) and the desktop at 1024 × 768 and 1920 × 1080. The touch projects take `devices["iPhone 16"]` and `devices["iPad Pro 11"]` from `@playwright/test`, pinned at exactly 1.66.0.

### What keeps it deterministic

- Committed settings defaults, no developer mode, and no `localStorage` unless a spec opens `?devmode=true` through the `settings()` fixture.
- `page.clock` for every timing (typing, tweens, frame holds, crossfades, the loupe's scale-in, the outro and the pan), and seeded generators for typing jitter and the stack's shuffle.
- Expected values computed from the registry, the manifest's timeline and the analysis JSON, so specs survive retuning.
- dHash on stills, so a check reads the pixels on screen instead of trusting the engine's report.
- Gestures by engine. Every touch project dispatches two-pointer `PointerEvent` sequences for pinches, and `touch-throttled` also sends a real two-finger pinch through CDP. Synthetic events never trigger the browser's own page zoom, so every project asserts the computed `touch-action` of every region and the exact viewport meta, and the claim that the UI cannot be zoomed is proven on the real iPad Pro and iPhone 16 with the probe's zoom page.
- `prefers-reduced-motion` emulated in a second pass of the motion specs.
- Delight toggles at their committed defaults. Each toggle's own specs, tagged `@delight`, also run with it flipped through the `settings()` fixture.
- Figma checks read geometry, never pixels against Figma: element boxes, order and computed styles against the numbers in [the Figma digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), within the tolerance each spec states.

### Interruption checks

Specs tagged `@interrupt` hit every animated piece of UI chrome with a new input mid-motion and assert AX5: the end state matches the last input, nothing is left part-way in opacity, scale, `inert` or focus, focus lands where the last input puts it, and the console stays clean. Each PR that adds chrome adds its cases.

- **Reverse mid-motion.** Close About, the sheet, the pane and the loupe halfway through opening, and reopen them halfway through closing.
- **Rapid toggles.** Five presses in one second on LOUPE, BBOX, the developer mode key and the screen's tabs.
- **Esc halfway** through the loupe's scale-in, a finding's loupe, About, the sheet and the pane.
- **Click through** a closing overlay to the control beneath it, which must take the click.
- **Cross inputs.** Space during the loupe's scale-in or mid-crossfade, a second finding chosen mid-crossfade, a step during a shuttle's release, a page tap during a shuttle.
- **Touch.** A second finger lands during a one-finger pan, one of two fingers lifts mid-pinch, a double tap lands during the rubber band's spring back, and the sheet is dragged while the stage shrinks.
- **Delight.** Reverse About's morph halfway each way, close About mid-scramble, drag the Vaul sheet between peek and up and tap a finding mid-snap, press the tabs five times in a second with the highlight on, and move the pointer in and out of the stage while the "+" label eases.
- **Intro and outro.** "Skip intro" or Esc during typing, during a reveal, during the fast rounds, during the gather, at rest and mid-pan. Each lands on the analyzer at frame 01 with every outro plane disposed.

### Flash check

`scripts/flash-check.ts` proves IN11. Playwright drives the intro with `page.clock` and captures 30 frames per second of page time from first paint through the pan's hand-off, at 1440 × 900 and at the iPhone 16 viewport, with and without reduced motion.

- Each pixel's relative luminance comes from WCAG's sRGB formula. A pixel makes a transition when its luminance moves by 0.1 or more and the darker side is below 0.80.
- A field is any 341 × 256 CSS px window, slid by a quarter of its size. The field makes a transition when pixels moving the same way in the same capture cover more than 25% of it. A flash is a pair of opposite field transitions.
- Red flashes follow WCAG's saturated red rule: R / (R + G + B) of at least 0.8, and a change of more than 20 in (R - G - B) × 320.
- The check fails when any field has more than 3 flashes, or more than 3 red flashes, in any one second. It writes the worst second per field and run to `test-results/flash/` for the PR.

### Tags

Specs are tagged `@smoke`, `@layout`, `@kit`, `@play`, `@pagewheel`, `@step`, `@shuttle`, `@panel`, `@metrics`, `@logs`, `@findings`, `@bbox`, `@loupe`, `@hover`, `@zoom`, `@devmode`, `@annotate`, `@intro`, `@outro`, `@about`, `@settings`, `@analysis`, `@demo`, `@a11y`, `@interrupt`, `@delight`, `@launch`, `@flash` and `@perf`. `pnpm check` runs `tsc -b`, Vitest, and every tag except `@perf` and `@flash` in the 5 device projects. `@perf` runs on `desktop-chromium`, `desktop-webkit` and `touch-throttled`. `@flash` runs on `desktop-chromium` and `iphone-16`. A PR worker runs at least the tags its Live box names; pr-18 runs everything. Each PR that changes layout attaches `@layout` screenshots from every profile, so Leo can hold them against Figma and his own iPad.

## Delivery

### Landing order

Eleven PRs are merged on `main`, all on 14 Dec 2026 (HKT): pr-01 to pr-06, pr-08, pr-09, pr-12, pr-13 and pr-16, with the fixes in [#17](https://github.com/shuffleo/hk-maxxing/pull/17), [#19](https://github.com/shuffleo/hk-maxxing/pull/19) and [#20](https://github.com/shuffleo/hk-maxxing/pull/20). The rest of the build reaches a site ready for its public launch:

```text
pr-23-images-only     after main          removes audio and video, splits the settings rows per area
pr-24-wheel           after pr-23         page wheel only, demo folder, frame hold and crossfade, wheel shuttle
pr-25-analysis        after pr-24         metrics, RAM++ tags, Grounding DINO boxes; its model run starts at once
pr-26-panel           after pr-25         Leo's Figma layout, the panel, the toggles, BBOX, the phone sheet
pr-27-narrative       after pr-26         README and About copy
pr-28-intro-polish    after pr-23         intro feedback with the named kit parts
pr-29-outro-pan       after pr-26         stack, Start Analysis, camera pan
pr-10-touch-zoom      after pr-26         pinch, double tap, touch loupe
pr-11-annotate        after pr-26         Record, edit in place, Labels folder
pr-22-launch-prep     after pr-26         merges last, on Leo's go
vision-draft          after main          alt text, data only
pr-18-polish          after Leo merges pr-23 to pr-29, pr-10 and pr-11
pr-21-notes           after pr-11 merges and leo-notes
```

Merged into one PR, and why:

- **pr-23** holds every audio and video removal and the settings split. They are deletions and one mechanical refactor, with one question for Leo: is anything left that plays sound or video.
- **pr-24** holds the wheel as the only timeline, the demo move, the frame hold and crossfade, and the wheel's shuttle. Together they decide how frames move, which Leo judges in one sitting.
- **pr-25** holds the metrics, the tags and the boxes. They are one offline pipeline with one stored output and one dev page.
- **pr-26** holds Figma's whole analyzer: both arrangements, the panel, the toggles, BBOX and the sheet. Leo reviews it against his file in one pass.
- **pr-28 and pr-29** split the intro from the outro, because the outro lands on pr-26's analyzer while the intro polish needs only pr-23.

### Build schedule: overnight, 15 to 16 Dec 2026 (HKT)

Leo approved building all the remaining work overnight so he can review the PRs the next HKT morning. One worker per PR, launched by the coordinator from this table. Agents open PRs and never merge them. Nothing merges overnight, so the PRs stack: each PR's base is the branch of the PR it builds on, and the coordinator passes each worker the actual branch names, because each worker names its own `cursor/…` branch. Open decisions never block a worker: each builds the default from [Defaults for Leo to confirm](#defaults-for-leo-to-confirm) and names it in its PR body.

| Step | PR | Base branch | Starts when | Runs beside | Worker model |
|---|---|---|---|---|---|
| 1 | pr-23-images-only | `main` | at once | pr-25's offline run, vision-draft | claude-opus-5-5-xhigh |
| 1 | pr-25-analysis, offline part | none yet: a local branch from `main` | at once, touching only `analysis/` and new files under `content/` | pr-23, vision-draft | claude-opus-5-5-xhigh |
| 1 | vision-draft | `main` | at once | pr-23, pr-25 | gemini-4-neon-xhigh |
| 2 | pr-24-wheel | pr-23's branch | pr-23 is open with its evidence | pr-25, pr-28 | claude-opus-5-5-xhigh |
| 2 | pr-28-intro-polish | pr-23's branch | pr-23 is open | pr-24, pr-25, pr-26 | claude-opus-5-5-xhigh |
| 3 | pr-25-analysis, opened | pr-24's branch | pr-24 is open: it rebases its offline commits onto pr-24's head, adds the `src/` part, and opens | pr-26, pr-28 | same worker as step 1 |
| 3 | pr-26-panel | pr-25's branch | pr-24 is open: it builds on pr-24's head against fixture JSON in pr-25's shapes ([Data shapes](#data-shapes)), and rebases onto pr-25's head before it opens | pr-25, pr-28 | claude-opus-5-5-xhigh |
| 4 | pr-29-outro-pan | pr-26's branch | pr-26 is open | pr-10, pr-11, pr-22, pr-27 | claude-opus-5-5-xhigh |
| 4 | pr-10-touch-zoom | pr-26's branch | pr-26 is open | pr-11, pr-22, pr-27, pr-29 | claude-opus-5-5-xhigh |
| 4 | pr-11-annotate | pr-26's branch | pr-26 is open | pr-10, pr-22, pr-27, pr-29 | claude-opus-5-5-xhigh |
| 4 | pr-27-narrative | pr-26's branch | pr-26 is open | pr-10, pr-11, pr-22, pr-29 | claude-opus-5-5-high |
| 4 | pr-22-launch-prep | pr-26's branch | pr-26 is open | pr-10, pr-11, pr-27, pr-29 | claude-opus-5-5-high |

- **Critical path.** pr-23, then pr-24, then pr-26 (which also waits for pr-25 to open), then the five PRs of step 4. pr-25's model run downloads about 3.95 GB and runs for minutes on the CPU, so it starts at step 1 and is ready before pr-24 opens. pr-26 starts as soon as pr-24 opens, so it never waits on the model run.
- **Most at once.** Six workers in step 4 if pr-28 is still running.
- **Siblings.** pr-24 and pr-28 share pr-23 as a base; pr-29, pr-10, pr-11, pr-27 and pr-22 share pr-26. They add files rather than edit shared ones: settings rows live in one file per area under `src/settings/rows/` (pr-23), the keymap and stage overlays collect one file per part, and each PR's specs are its own files. pr-29 edits only the outro steps of `src/app/intro/machine.ts`, and pr-28 leaves those steps alone. Where two siblings still touch one file, the one merged second rebases when Leo asks.
- **Evidence before opening.** Each worker opens its PR only with the evidence block from [Local verification while GitHub Actions is blocked](#local-verification-while-github-actions-is-blocked) and its preview URL. A worker that rebases reruns the evidence on the new head.
- **How Leo merges in the morning.** Automatic head-branch deletion is on. Bottom-up with "Create a merge commit": pr-23, then pr-28 and pr-24 in either order, then pr-25, pr-26, then pr-29, pr-10, pr-11 and pr-27 in any order, and vision-draft whenever. GitHub retargets each child to `main` when its base branch is deleted. Squash and rebase merges would rewrite the parents' commits under the children, so the stack uses neither. pr-22 stays open until public-launch. When Leo asks for changes on a parent, its worker pushes the fix and each worker above it rebases onto the new head.
- **After the review.** verify-each-pr reruns each PR's evidence on its head after any rebase and before Leo merges. pr-18 starts from `main` once Leo has merged pr-23 to pr-29, pr-10 and pr-11. pr-21 waits for Leo's findings.

### Skills for PR workers

Eight agent skills are chosen for this build, and they are installed in Leo's personal skills for every agent: `web-design-guidelines`, `gestures`, `apple-design`, `choreograph`, `prototype`, `interrupt-ui`, `animation-performance` and `review-animations`. The installed copies match the unmodified copies with their upstream `LICENSE` files in the Project store under `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/skills/` (compared on 14 Dec 2026), and `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/skills/README.md` keeps their sources and the override list.

- **Leo's spec wins.** Where a skill disagrees with a point on the README's override list, the point applies. Where it disagrees with this plan on something the list does not cover, the plan applies and the PR body notes the difference. Leo's Figma file counts as his spec ([the Figma digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md)).
- **Leo's own requests win too.** Override 4 says never to install Vaul or Motion. Leo asked for Vaul, so it is installed behind `delight.vaul`. Motion stays uninstalled, and Motion code in a skill or a delight source is an idea to rebuild on GSAP.
- **The PR boxes are the load list.** A box's "Skills" line names the files, inside each installed skill's folder, that the worker reads in full before starting. Where the README's "Load in" column names a PR by topic or number, the box for that topic wins: the timeline is pr-24, the panel and its sheet pr-26, the loupe pr-09, stage zoom pr-10, the dev-mode PR pr-11, the intro pr-28, the outro pr-29, About pr-16, and the whole-site pass pr-18.
- Nothing skill-related goes into the repo: no `npx skills add`, and nothing under `.agents/`, `.claude/` or `.cursor/`.
- The `web-design-guidelines` pass reviews the PR's own diff read-only and lists findings as `file:line` in the PR body. pr-11 reviews all of `src/dev/`, and pr-18 all of `src/`.
- The variant switches named in the `prototype` method are `panel.third` and `panel.names` in the pane. Its picker pill is not built.

| Skill | Files | PRs |
|---|---|---|
| web-design-guidelines | `web-design-guidelines/SKILL.md`, `web-design-guidelines/references/command.md` | pr-26, pr-10, pr-11, pr-18 |
| gestures | `gestures/SKILL.md` | pr-24, pr-26, pr-10 |
| apple-design | `apple-design/SKILL.md` | pr-26, pr-10, pr-18 |
| choreograph | `choreograph/SKILL.md`, `choreograph/RECIPES.md` | pr-11, pr-28, pr-29 |
| prototype, method only | `prototype/SKILL.md` | pr-26 |
| interrupt-ui | `interrupt-ui/SKILL.md` | pr-26, pr-11, pr-29, pr-18 |
| animation-performance | `animation-performance/SKILL.md` | pr-24, pr-28, pr-29, pr-18 |
| review-animations | `review-animations/SKILL.md`, `review-animations/STANDARDS.md` | pr-18 |

### Directory layout after the build

```text
src/model/          types, parsers, anchors, timeline math, tally, series, boxes, normalize, ruptures. Pure, no DOM.
src/settings/       registry.ts, rows/ (one file per area, each with its rows and defaults), defaults.json (Leo's saved values), store, settings file parser
src/kit/            spec-01, vendored by scripts/vendor.ts, with LICENSE, VENDOR.md and the icon adapter
src/vendor/         prompt-kit parts and Magic UI's blur, vendored by scripts/vendor.ts, a folder per source with its LICENSE and VENDOR.md, plus cn.ts
src/engine/         player reducer, clock, loader, decode window, crossfade, shuttle. No React.
src/engine/stage/   three.js stage: base plane, hover cue pass, loupe pass, View2D uniforms
src/app/            React shell: App, which lazy-loads the analyzer, then Stage, About, keymap, icons/
src/app/analyzer/   Figma's analyzer: Analyzer, PlayerCard, PanelCard, PanelHeader, Screen, ScreenTabs, Readouts, MetricCard, MetricChart, Logs, Findings, FindingRow, Toolbar, TopBar, PanelSheet
src/app/timeline/   PageWheel
src/app/stage/      stage overlays, one file per overlay: Boxes, the loupe and its readout, the + label
src/app/keys/       key bindings, one file per feature, collected by keymap.ts
src/app/intro/      the Gemini intro: Composer, TypedPrompt, Thread, Bubble, Reveal, Counter, ThinkingBar, SkipIntro, Announcer, machine.ts
src/app/delight/    GSAP rebuilds of delight parts, one file per effect with its source's MIT notice, and the Vaul sheet
src/demo/           the strip, reel, skimmer, tiles and stack-grid outro, with settings.ts, at /demo/ on previews and pnpm dev only
src/dev/            developer mode: flag, DevKey, RecordKey, FindingEditor, Stats.js panels, pane, Labels folder, contact sheet, analysis page
src/motion/         GSAP helpers, Theatre project, theatre-state.json
src/motion/outro/   layer.ts, gather.ts, pan.ts
src/styles/         global.css (layer order, scoped resets), tailwind.css, gemini.css (the intro's tokens), layout.css
content/            registry.json, metrics.json, and per view: view, frames, notes, stats, tags, measures
analysis/           measure.py and ground/ (RAM++ and Grounding DINO), offline Python, never shipped
vite-plugins/       dev-write.ts, under pnpm dev only
scripts/            vendor (one source file each in scripts/vendor/), fetch-icons, build-derivatives, contact-sheet, verify-media,
                    settings-import, notes-import, flash-check
e2e/                Playwright specs, fixtures, probes, and manual scripts
public/probe/       the device probe page, with its zoom page
public/fonts/       the kit's Spec Mono and the Google Sans Flex subset, self-hosted
```

Each PR box lists Depends, Base, Files, Change, Result, Unit, Live, Perf, Evidence, the skills it loads, and what Leo validates. Live boxes run in the 5 device projects unless they say otherwise. Merged boxes keep the text they were built from.

### pr-01-foundation

- [x] Depends on Leo's go-ahead, given 14 Dec 2026.
- [x] Files: `planning/hk-maxxing-plan-2026-12.md` (replaced with this plan), `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/app/{App,Editor}.tsx`, `src/styles/{global,tailwind}.css`, `vitest.config.ts`, `playwright.config.ts`, `e2e/{fixtures,smoke.spec,settings.spec,devmode.spec}.ts`, `wrangler.toml`, `public/_headers`, `public/fonts/`, `.github/workflows/ci.yml`, `AGENTS.md`, `.gitignore`, `src/model/**`, `content/registry.json`, `content/hk.nano-banana-pro/{view,frames,notes,stats,tags,measures}.json`, `src/settings/**`, `src/dev/{flag,DevKey,StatsPanels,Pane}.ts*`, `vite-plugins/dev-write.ts`, `src/kit/**`, `src/vendor/cn.ts`, `scripts/{vendor,fetch-icons,settings-import}.ts`, `scripts/vendor/spec-01.json`, `src/app/icons/**`, `e2e/devices.ts`.
- [x] Change:
  - Vite + React 19 + TS strict. Vitest with jsdom and Testing Library. Playwright pinned at exactly 1.66.0, with the 5 device projects in both media modes (the touch ones from its `iPhone 16` and `iPad Pro 11` profiles, in `e2e/devices.ts`), `touch-throttled`, and the `media` and `settings()` fixtures. `index.html` sets the viewport meta to exactly `width=device-width, initial-scale=1, viewport-fit=cover`.
  - Install `@ui-sdk/react@0.1.0-beta.25` and `@ui-sdk/core` (with `@import "@ui-sdk/core/layer.css"` at the top of `global.css`), `gsap`, `@gsap/react`, `three`, `valibot`, `@theatre/core@0.7.2`, `@theatre/studio@0.7.2` as a dev-only dependency, `tweakpane`, `@tweakpane/plugin-essentials`, `stats.js`, `clsx`, and `tailwindcss` with `@tailwindcss/vite` 4.3.5. `global.css` imports ui-sdk's layer, then Tailwind's `theme` and `utilities` layers with no preflight, defines the `dark` variant on `data-scheme`, and holds the reset scoped to `[data-skin="gemini"]`. `wrangler.toml` sets `pages_build_output_dir = "dist"`. CI runs `pnpm check`. `AGENTS.md` points agents at `node_modules/@ui-sdk/react/docs/llms.txt`.
  - The types and parsers in the Data shapes section, the pure functions, and the reducers (`PlayerState`, `Skim`, `Phase`, `HoldGesture`, `Loupe`, `Inspect`) without effects. `frames.json` holds each round's prompt, `notes.json` the 10 placeholder notes, and `stats.json` the seed label list with fixture events.
  - The settings registry with every decision-register row, `defaults.json`, the store and the settings file parser.
  - The developer mode shell: `?devmode=true` shows the `code` key, which opens Stats.js with the DEC and DROP panels (zero until the engine lands) and the lazy pane, collapsible at the side or in a `Drawer` on phones, with Copy, Download, Import, Reset and "Save as defaults" through `dev-write.ts`.
  - `scripts/vendor.ts` reads `scripts/vendor/spec-01.json` and copies the kit items at commit `b8f91b6646d9280d9de8e0f5b2c6453cb4f237cb`, replaces `icon.tsx` with the Material Symbols adapter, and swaps the Google Fonts import for the self-hosted IBM Plex Mono subset. Later PRs add one source file each. `fetch-icons` and the `Icon` component cover the icons listed under Targets and icons.
  - `App.tsx` is a small shell that lazy-loads `Editor.tsx`, so ui-sdk, the kit and its CSS stay out of the first chunk from this PR on, and the size check measures what the intro will carry. The fonts are self-hosted: the IBM Plex Mono subset for the editor and the Google Sans Flex Latin woff2 for the intro (IN14).
- [x] Result: the preview shows a light kit page titled "HK-Maxxing" with a row of the icons in 40 × 40 kit buttons. With `?devmode=true` the `code` key opens Stats.js and the pane, in a drawer on phones.
- [x] Unit: expected values come from the requirements, not from the code.
  - Timeline: `msOf` of `R50` is 147000 for HK. On a fixture where transition 4 is re-timed to 5 s, `R07` still resolves to the start of frame 7, and every later frame moves by 2 s. `nearestFrame` ties go forward. `parseAnchor(formatAnchor(a))` returns `a`. `scrubDuration` with the defaults is 210 ms for one frame and 690 ms for 49. `tally` at `R03` counts rounds 1 to 3 only, and `frameNumber` gives "07" anywhere from `R07` up to `R08`.
  - Fixtures cover a 5-frame landscape view with mixed durations, so nothing assumes 50 frames, 3 s or portrait.
  - The parser rejects a video-mode view with a missing clip, a `T_Ms` that disagrees with its clip, a stat anchored between frames, an anchor past the last round, an `Area` with `r` of 0, and a measure with the wrong number of values.
  - `HoldGesture` turns a press one ms shorter than `hold.ms` into a step and one ms longer into a shuttle. A tap during play settles with `resume: true`. `SKIP` from any intro or outro step lands in `editor` at 0, once.
  - Settings: every key has an in-range default. Export then import returns the same values. Import rejects an unknown key, a wrong type and an out-of-range value, each with a message naming the key.
  - Every name in `icons.json` has a committed SVG, and the kit adapter throws on an unmapped kit name.
- [x] Live: `pnpm check` is green. `@smoke` finds the title, no horizontal overflow at every profile, and the exact viewport meta. `@settings` uses the `settings()` fixture to change a value, export, reset, import the export, and see the value back. `@devmode` checks that without the flag there is no key, no dev chunk is requested, and a saved value is ignored, and that with it the key opens Stats.js and the pane and the pane collapses.
- [x] Perf: initial JS gzip size from `pnpm size`. three.js, Tweakpane, Stats.js, Theatre (core and studio), ui-sdk, the kit and its CSS stay out of the initial chunk. It fails if the initial chunk exceeds 120 KB gzip. React with ReactDOM takes 68.8 KB of that and GSAP with SplitText 30.9 KB, which leaves about 20 KB for the parsers, the shell and the intro.
- [x] Leo validates. Open the preview with `?devmode=true` on the Mac and on the iPhone in Safari. Look at whether the pane's groups and labels make sense, whether the icons match the weight and size he wants, and how the kit buttons look. Try Copy on the iPhone, change a value, paste it back through Import, and try importing a file with a typo. Useful feedback: group names and order, any decision he wants exposed that is missing, and whether the pane is usable on the phone.
- [x] Merged in [#4](https://github.com/shuffleo/hk-maxxing/pull/4) on 14 Dec 2026, 15:47 HKT.

### leo-workers-connect

- [x] Cloudflare Workers Builds is connected to the repo. Each push to `main` deploys the static build to production at `https://hk-maxxing.shuffleo.workers.dev`, and every other pushed branch gets a preview URL. `wrangler.toml` sets `workers_dev`, `preview_urls`, the build command and the `./dist` assets directory with the single-page-application fallback.

### pr-02-media

- [x] Depends on pr-01.
- [x] Files: `scripts/{build-derivatives,contact-sheet,make-synthetic-clips,encode-clips,verify-media,measure-seams}.ts`, `content/test.synthetic/view.json`, `src/dev/{ContactSheet,Clips}.tsx`, `package.json` scripts, `.gitignore`.
- [x] Change: build `thumb`, `mid`, `full` and `zoom` into `public/media/<ViewKey>/frames/` and write the manifests and `registry.json` as `prebuild`. Make the synthetic clips and encode them with `--gop`, `--reverse` and `--layout clips|stitched|chunks`. `measure-seams` writes `out/seams.csv` with three SSIM scores per boundary: clip end against the still, the still against the next clip's start, and clip end against the next clip's start. Dev and preview builds serve `/dev/contact-sheet/` and `/dev/clips/`.
- [x] Result: the registry lists `hk.nano-banana-pro` in image mode and `test.synthetic` in video mode, and both manifests parse.
- [x] Unit: the derivatives script turns 2 fixture JPEGs, one 896 wide and one 1792 wide, into 1008 × 1350 `mid`, 1344 × 1800 `full` and a `zoom` at each native size, with no metadata. `verify-media` rejects a fixture set with a missing clip, a clip whose frame count disagrees with `T_Ms`, a swapped pair, and a clip at a different size, and accepts a good set.
- [x] Live: `pnpm media:stills && pnpm media:verify` gives 50 files per tier at the exact sizes, with `F_NatW` matching the native widths. `pnpm media:synthetic && pnpm media:verify-clips` passes. `pnpm media:seams` on synthetic clips scores 1.0 at every boundary, because they start and end on the stills. `@smoke` loads both views by `?v=`.
- [x] Perf: total bytes per tier and per keyframe interval, printed. It fails if `full` exceeds 45 MB, `mid` exceeds 28 MB, `thumb` exceeds 1.5 MB, or any one `zoom` frame exceeds 3 MB. Build time on Pages is recorded. If it passes 10 minutes, synthetic clips are cached by source hash between builds.
- [x] Leo validates. Open `/dev/contact-sheet/` on the Mac and pick the `full` and `zoom` qualities that keep the dither and neon grain. Open `/dev/clips/` and watch three synthetic clips. They are a stand-in, judged only on whether they move and grain enough to stress playback the way a Kling morph would. Useful feedback: the two quality picks, and anything about the real Kling motion that the stand-in misses.
- [x] Merged in [#5](https://github.com/shuffleo/hk-maxxing/pull/5) on 14 Dec 2026, 15:48 HKT.

### pr-03-layout

- [x] Depends on pr-02. It renders stills through a stub that implements the `Player` interface until pr-04 lands.
- [x] Files: `src/app/{Editor,TopBar,Stage}.tsx`, `src/app/transport/{Transport,Lcd,Meter,StepKeys,PlayKey,MuteKey,LoupeKey,DevKey,AboutKey}.tsx`, `src/app/stage/`, `src/app/keymap.ts`, `src/app/timeline/{Timeline,Strip,Reel}.tsx`, `src/app/inspector/{Inspector,PhoneCard,ListDrawer}.tsx`, `src/app/useLayoutClass.ts`, `src/styles/layout.css`, `e2e/{layout,kit}.spec.ts`.
- [x] Change: the phone, tablet, desktop and short layouts inside the `<Hardware>` root. The stage in a `Display` at the view's ratio, the LCD with the frame digits and the timecode, a flat `BarGraph`, and the transport `ButtonGroup` with disabled previous, play and next, mute, and the loupe and developer mode slots. The look (LK rows), with LK9's editor scheme and `theme-color`, LK10's tap highlight and text size adjust, and LK11's tabular figures. The layout class from the registry, the strip and the reel (TL1 to TL4, static), and kit `Tabs` for the inspector, at the bottom on phones and at the top wider, with empty Notes and Stats bodies, the phone card slot and the drawer. The stage is a `<figure>` with its hidden caption. The transport, the stage overlays and the keymap collect their parts with Vite's `import.meta.glob` over `src/app/transport/`, `src/app/stage/` and `src/app/keys/`, each file exporting its slot and order, so PRs that run side by side add files instead of editing one list. Only the skin files the used parts need are imported.
- [x] Result: the editor shows frame 01 in the right arrangement at every profile, in the kit, with the reel on touch profiles and the strip on desktops.
- [x] Unit: the layout class function returns phone, tablet, desktop and short at the reference sizes, reading its breakpoints from the registry. Testing Library finds the timeline by name with "Frame 1 of 50, 0:00.0" and the three transport buttons by name.
- [x] Live: `@layout` at every profile and its landscape size, and at 1024 × 768 and 1920 × 1080, in both modes. Each checks: no horizontal overflow, the image at the view's ratio within 1 px inside the bezel, every frame tile present in order, every control at least 40 × 40 CSS px, no overlapping regions, the phone stage within `layout.phone.stageMaxH`, and the arrangement the layout table specifies. `@kit` checks the computed `color-scheme`, the `theme-color` meta, `-webkit-tap-highlight-color` on every control, `font-variant-numeric` on the LCD and timecode, and that no stylesheet rule uses `transition: all`. An ARIA snapshot of the editor matches (`toMatchAriaSnapshot`). axe passes, and so does the agent test from ui-sdk's `references/agent-ready.md`. Screenshots attach to the PR.
- [x] Perf: CLS from `PerformanceObserver` during load and across a rotation from 393 × 659 to 734 × 343, failing above 0. Editor CSS gzip, failing above 60 KB.
- [x] Skills: `web-design-guidelines/SKILL.md` and `web-design-guidelines/references/command.md`, as a review of this PR's diff.
- [x] Leo validates. Open the preview on the iPhone in Safari and in Chrome, on the iPad Pro in Safari, then on the Mac at a few window widths. Look at whether the arrangement reads like iMovie on each device, whether the spec-01 light look holds up next to the images, and whether everything sits within thumb reach on the phone. If the light look fights the images, the key color and the Look group are the first things to change. Use the pane's Layout, Look and Timeline groups to adjust sizes and the key color, try `timeline.mode` to compare the strip and the reel, and save or export. Useful feedback: what sits in the wrong place, his verdict on the light look, the key color, and the settings.
- [x] Waits for Leo's review.
- [x] Merged in [#7](https://github.com/shuffleo/hk-maxxing/pull/7) on 14 Dec 2026, 15:48 HKT.

### pr-04-playback

- [x] Depends on pr-03.
- [x] Files: `src/engine/**` (with `video/s1.ts` and `stage/base.ts`), `src/app/Stage.tsx`, `src/app/transport/{PlayKey,Lcd}.tsx`, `src/app/keys/play.ts`, `e2e/devices.ts`, `public/probe/`, `e2e/{play,engine}.spec.ts`, `e2e/probes/*.ts`.
- [x] Change:
  - One `Player` object that React subscribes to through `useSyncExternalStore`. Its methods are `mount(canvas)`, `send(event)`, `snapshot()`, `subscribe(fn)` and `onTransport(fn)`.
  - Inside are the `PlayerState` reducer, a clock on `requestAnimationFrame`, and a prefetch queue in need order where a tapped target jumps the queue. The decode window follows MD5, with the thumbs always decoded.
  - The stage tier is chosen by the stage's width in device pixels at load, moves up when the stage grows past `mid`, and holds when it shrinks (MD4). The three.js stage's base pass has one plane, two textures and a `mix` uniform, with its backing store capped at the source width.
  - Image mode uses the MD2 and MD3 shader. Video mode uses `VideoSource` with S1, with per-boundary seam handling from the manifest.
  - A decoded-byte count that feeds the DEC panel, a missed-frame count that feeds DROP, context-loss recovery, and `play()` only from a user gesture.
  - The play `Toggle` in the transport (`data-pressed`, a tooltip showing Space), and the LCD digits and timecode following the playhead. Space toggles play through `registerShortcut`, and stays off while the Dialog is open or a text field has focus.
  - The probe page runs every scenario and prints JSON, headed by the user agent, the OS version, and `innerWidth` and `innerHeight` in each orientation. Once Leo's first run arrives, `e2e/devices.ts` pins the iPad's measured Safari viewport for `ipad-pro-11`.
- [x] Result: Play and Space play and pause in both modes on every profile. The full HK play takes 147 s in image mode.
- [x] Unit: the reducer with a fake clock covers play, pause and resume, ended at the timeline's total, and play from the end restarting at frame 1. The prefetch test asserts thumbs, then the stage tier, then clips in play order, that a tapped target moves to the front, and that the `zoom` tier never preloads. The decode window matches MD5 per layout class. `onTransport` emits play, pause and ended in order with the right anchors.
- [x] Live: `@play` presses Space on desktops and taps Play on touch profiles and plays for 6 s, on `page.clock` in image mode and in real time in video mode. The playhead must sit within one video frame of the elapsed time, past frame 03, and the LCD must read the round under it. A second press stops the clock within one frame. `@engine` checks stage screenshots at 10 random settled frames against the target still (dHash ≤ 4), and in video mode reads the frame code mid-transition.
- [x] Perf: `stall`, `seam` and `memory` over one full play on the perf projects in both modes. This PR sets the baseline.
- [x] Leo validates. On the iPhone, the iPad Pro and the Mac, press Play on the default view (image mode) and on `?v=test.synthetic` (video mode). Watch the morph between stills and try `image.style`, `image.pushScale` and `image.ease` in the pane. Run `/probe/` on the iPhone in Safari and in Chrome and on the iPad Pro in Safari, and send the three JSON results. Useful feedback: the morph style he wants, any stutter or flash at a boundary, and the probe files.
- [x] Waits for Leo's review.
- [x] Merged in [#9](https://github.com/shuffleo/hk-maxxing/pull/9) on 14 Dec 2026, 15:58 HKT.

### pr-05-scrub

- [x] Depends on pr-04.
- [x] Files: `src/app/timeline/{Strip,Reel,Skimmer}.tsx`, `src/engine/scrub.ts`, `src/motion/scrub.ts`, `e2e/{scrub,skim,reel}.spec.ts`.
- [x] Change: everything in the Timeline, Hover skim and Input map sections for scrubbing. Strip press, drag, wheel and skim. Reel flick, snap ownership, idle settle and tap. Slider keys (`step-key`) fast-scrub to the frame they step to. A tap during playback keeps playing from the target. The playhead follows playback on the strip, and the reel follows it under the fixed playhead. The TL rows join the pane.
- [x] Result: a tap on tile 37 races through the transitions and lands on frame 37. A flick on the reel coasts and snaps to a frame. Hovering the strip shows frames without moving the playhead.
- [x] Unit: reducer cases cover a tap during play (resumes), a tap during a scrub (retargets), a drag release (settles on the nearest frame), scroll idle (settles), and reduced motion (no scrub tween). `Skim` cases cover enter, move, leave with a fade, a click commit and Space from the skimmer, and show that no skim event changes `PlayerState`.
- [x] Live: `@scrub` makes 50 random taps, and each settled stage matches the target still (dHash ≤ 4). `@skim` on desktops hovers across the strip, checks the stage follows while the playhead value text stays put, leaves and checks the return, clicks and checks the commit. `@reel` on touch profiles flicks through CDP touch events, checks the snap lands on a frame, and checks that a touch during playback takes over and resumes after the settle. Desktops add a wheel burst. All in both modes.
- [x] Perf: `tap-scrub`, `drag-scrub` and `settle` on the perf projects in both modes, against the pr-04 baseline.
- [x] Leo validates. On the iPhone in Safari and in Chrome and on the iPad Pro, flick the reel and check that it feels like iMovie: momentum, a snap onto a frame, and a playhead that stays put. Tap a few tiles. On the Mac, hover the strip, leave, click, drag, and use the trackpad. Do both in image and video mode. Tune the Timeline and scrub group and save or export. Run `/probe/` again. Useful feedback: snap on or off, fast scrub speed and ease, skim leave style, and tile size.
- [x] Waits for Leo's review.
- [x] Merged in [#12](https://github.com/shuffleo/hk-maxxing/pull/12) on 14 Dec 2026, 15:58 HKT.

### pr-06-transport

- [x] Depends on pr-05.
- [x] Files: `src/app/keys/step.ts`, `src/app/transport/StepKeys.tsx`, `src/app/timeline/PageWheel.tsx`, `src/engine/shuttle.ts`, `e2e/{step,shuttle,pagewheel}.spec.ts`.
- [x] Change: Left and Right and the previous and next keys go to `prevFrame(t)` or `nextFrame(t)` as instant cuts. A hold of `hold.ms` or longer starts a shuttle whose rate ramps per TR3, and release lands per TR4. A key the focused ui-sdk control already handles stays with that control. `timeline.kind: "pagewheel"` puts the kit's `PageWheel` in the filmstrip's place per the page wheel section, with its keys on the same `HoldGesture` and TL18's repeat. `?timeline=pagewheel` with `?devmode=true` opens it directly. The TR rows, TL17 and TL18 join the pane.
- [x] Result: from the middle of transition 04→05, next lands on frame 05 and previous lands on frame 04. Holding next races forward, and release lands on a crisp still. Switching `timeline.kind` swaps the filmstrip for the page wheel in place, with nothing else moving.
- [x] Unit: `HoldGesture` plus the keymap send `STEP(±1)` for a short press and `SHUTTLE` for a hold. Shuttle cases cover the rate ramp, the clamp at both ends, and the release target. The page wheel's hold starts paging after `hold.ms`, then repeats every 80 ms.
- [x] Live: `@step` steps 20 times each way with the arrows on desktops and the keys on touch profiles, checking the frame, the LCD and the value text each time. `@shuttle` holds each arrow and long-presses each key for 2 s. The playhead moves in that direction and lands on a matching still (dHash ≤ 4), and on iOS no callout opens. `@pagewheel` chooses pages by click, tap and keyboard, holds its keys, and checks the stage gains the height the strip freed. Both modes.
- [x] Perf: `step` and `shuttle` in both directions on the perf projects in both modes.
- [x] Skills: `gestures/SKILL.md` for the hold, and `prototype/SKILL.md`, method only, for the filmstrip against the page wheel.
- [x] Leo validates. On the iPhone and the iPad Pro, tap previous and next and hold each. On the Mac, use the arrows and hold them. Switch `timeline.kind` and live with the page wheel for a few minutes on each device. Tune the Transport group and save or export. Useful feedback: whether 500 ms reads as a long hold, ramp speed, where a release should land, and filmstrip or page wheel.
- [x] Waits for Leo's review.
- [x] Merged in [#18](https://github.com/shuffleo/hk-maxxing/pull/18) on 14 Dec 2026, 16:10 HKT.

### pr-08-panel

- [x] Depends on pr-05. Stats use fixture events until vision-draft lands.
- [x] Files: `src/app/inspector/{NotesList,NoteItem,PhoneCard,StatsCounts,NoiseChart,ListDrawer}.tsx`, `src/app/stage/Boxes.tsx`, `src/app/delight/{VaulSheet,ListBlur,TabHighlight}.tsx`, `src/vendor/magicui/`, `scripts/vendor/magicui.json`, `package.json` (`vaul@1.1.2`), `e2e/delight-panel.spec.ts`, `analysis/measure.py`, `analysis/requirements.txt`, `content/hk.nano-banana-pro/measures.json`, `e2e/{notes,stats,overlay}.spec.ts`.
- [x] Change: Notes: each note is a button at least 40 px tall with its timecode, a color chip with the kind in text, the first line of the body, and `filter_center_focus` when it has an area. A tap fast-scrubs to `N_At`, and the active note follows playback inside a `Scroll Area`. On phones the card shows the active note and "All notes" opens the full list. Stats: Counts rows per ST2 with a kit `BarGraph` and LCD digits in tabular figures, Noise as a line chart of the chosen measure with a playhead marker (ST5), and the coloured boxes on the player when a row is tapped (ST7 to ST9) through the overlay layer and `Inspect`. `analysis/measure.py` computes the measures with scikit-image at 896 × 1200 luma and writes `measures.json`. The PN and ST rows join the pane. On phones the full lists open in the Vaul sheet (DL3) or, with it off, in the ui-sdk `Drawer`. The lists end under the progressive blur (DL4), and the sliding tab highlight (DL5) waits behind its toggle, per [Delight libraries](#delight-libraries). DL3 to DL5 join the pane.
- [x] Result: the notes follow playback the way a transcript does, the counts change as each frame lands, the noise line shows the decay and the healing, and a tap on a count draws its boxes on the frame.
- [x] Unit: `activeNote` at boundaries and between notes, with anchors on mixed-duration fixtures. `tally`, `seriesOf` and `boxesAt` against hand-counted fixtures. `Inspect` clears on play, on another row, on Esc, and a stat inspection follows steps.
- [x] Live: `@notes` taps note `n003` and lands on its frame. During play the active note changes at each anchor, and on phones the card text changes with it. The Vaul sheet opens at its half point from "All notes" and from the grab handle, drags to full, scrolls inside itself, leaves the stage live at the half point, and closes on a downward drag. `@delight` repeats it with DL3 off on the ui-sdk `Drawer`, checks the last row clears the blur at the end of each list with DL4 on and off, and moves the tab highlight with DL5 on. The sheet's computed `touch-action` is `none`. `@stats` seeks to frame 20, and each row's `data-count` equals the hand count. `@overlay` taps a label, finds its boxes at the fixture positions within 1 px through `frameToStage` at every profile, steps, and finds the next frame's boxes. At 393 px each label and count stays fully visible, CJK labels included. axe color contrast passes, and the ARIA snapshot of the inspector matches. Both modes.
- [x] Perf: a tap on a note meets `tap-scrub`, and `seam` holds while counts tween during play, on the perf projects. Scrolling a list with DL4 on drops at most 2% of frames on `touch-throttled`. The Vaul chunk loads only on phones and only with DL3 on.
- [x] Skills: `interrupt-ui/SKILL.md` for the sheet and the tab highlight, and `animation-performance/SKILL.md` for the backdrop blur.
- [x] Leo validates. Play and tap notes on the iPhone, the iPad Pro and the Mac. On the phone, check the card and the Vaul sheet, then turn `delight.vaul` off and compare the ui-sdk drawer. Try `delight.blur` and `delight.tabHighlight` on and off. Watch the counts and the noise line, and tap a count to see its boxes. Useful feedback: what a note row and the phone card should show, which noise measure reads best, the box style, and which delight toggles stay on.
- [x] Waits for Leo's review.
- [x] Merged in [#14](https://github.com/shuffleo/hk-maxxing/pull/14) on 14 Dec 2026, 16:14 HKT.

### pr-09-loupe

- [x] Depends on pr-04 for the stage, and on pr-02's `zoom` tier.
- [x] Files: `src/engine/stage/{loupe,hover}.ts`, `src/engine/zoomTier.ts`, `src/app/stage/{Loupe,LoupeReadout,PlusLabel}.tsx`, `src/app/transport/LoupeKey.tsx`, `src/app/keys/loupe.ts`, `e2e/{loupe,hover,interrupt-loupe}.spec.ts`.
- [x] Change: the `Loupe` reducer and the lens pass per the Loupe section and LP1 to LP13. The loupe key and a click on the image show it, it scales in with the LP2 overshoot, a drag relocates it with pointer capture, text selection off and the rest of the app `inert`, and L, the arrows, + and -, [ and ] and Esc drive it from the keyboard with focus on the loupe. Wheel controls over it. The `zoom` tier loads on demand per MD8. A note's area borrows the loupe on desktops (PN4). The hover cue pass per HV1 to HV3, off while the loupe shows. The "+" label (DL6) follows the pointer on `gsap.quickTo` while its toggle is on and hides while the loupe shows. The LP and HV rows and DL6 join the pane.
- [x] Result: on a desktop the loupe appears with a slight bounce wherever Leo asks, magnifies native pixels on a settled frame, stays where he drops it through play and scrub, and moves from the keyboard alone. The image breaks into pixel blocks under the pointer.
- [x] Unit: `Loupe` reducer cases cover show at a point, move, clamp to the image, keyboard steps of 1% and 10%, zoom and radius limits, a note borrowing and handing back, and Esc. The lens math maps a stage point to a frame point and back within 0.5 px at every zoom.
- [x] Live: `@loupe` on desktops shows the loupe by key, click and L, drags it and checks the drop point, moves it with arrows and Shift+arrows with no frame step firing, zooms and resizes by key and wheel, checks the readout's text, and checks that it persists through play. It checks that nothing outside the stage takes a click and the selection stays empty during a drag. A screenshot of the lens on a settled frame matches the `zoom` tier crop (dHash ≤ 4). `@hover` sweeps the pointer and finds the cue texture non-zero, then zero after the trail fades. `@delight` finds no "+" label with DL6 off, and with it on finds the label within `delight.plusOffsetPx` of the pointer once it settles, `aria-hidden`, gone while the loupe shows. `@interrupt` covers the loupe cases. Touch profiles find no loupe key.
- [x] Perf: `loupe` on the desktop perf projects in both modes.
- [x] Skills: `gestures/SKILL.md`, `apple-design/SKILL.md`, `interrupt-ui/SKILL.md`, and `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of this PR's diff.
- [x] Leo validates. On the Mac, show the loupe from the key and from a click, drag it around, then hide the mouse and drive it with L, the arrows and Esc. Tune the Loupe group, especially the overshoot, rim, shadow and distortion, and the Hover group. Tap the placeholder notes at R11 and R36. Turn on `delight.plusCursor` and judge the "+" label. Useful feedback: the bounce, how glassy it should look, the default size and zoom, the hover cue's strength, and the "+" label on or off.
- [x] Waits for Leo's review.
- [x] Merged in [#11](https://github.com/shuffleo/hk-maxxing/pull/11) on 14 Dec 2026, 17:22 HKT.

### pr-12-intro

- [x] Depends on pr-04, which brings pr-03's editor for the intro to land in and lets pr-13 stack on this PR.
- [x] Files: `src/app/intro/{Intro,Composer,TypedPrompt,Thread,Bubble,Reveal,SkipIntro,Announcer}.tsx`, `src/app/intro/machine.ts`, `src/app/delight/Glow.tsx`, `src/vendor/prompt-kit/`, `scripts/vendor/prompt-kit.json`, `src/styles/gemini.css`, `src/motion/{theatre.ts,theatre-state.json,typing.ts}`, `e2e/{intro,delight-intro}.spec.ts`.
- [x] Change: a DOM fake Gemini UI built from the prompt-kit parts per [Gemini UI: prompt-kit](#gemini-ui-prompt-kit), filling the screen, with the composer above the bottom safe area, LK9's intro scheme and IN14's font. The seed prompt types in per the Typed prompt section, with `delight.typing` (DL1). Send is a native button named "Send message" with the `send` icon, breathing under IN4's glow layer, DL2's gradient while it is on. A tap moves the text into a bubble, and the image develops per IN5 at `min(80vw, 400px)` wide. Round 2 repeats with the "Try harder" prompt. "Skip intro", a native text button at the bottom right, and Esc send `SKIP` from first paint (IN10). The live region announces each send. The intro is a Theatre project and sheet: `@theatre/core` loads right after first paint, rounds 1 and 2 never wait for it, and the studio loads in dev only. The IN rows, DL1 and DL2 join the pane, with "Replay intro".
- [x] Result: two taps give images 01 and 02, each after its prompt types out, on desktop and phone, and "Skip intro" lands on the editor at any moment.
- [x] Unit: the `Phase` reducer never goes auto before two sends, Send is inactive while `typing`, and `SKIP` works from every step. The typing schedule from a fixed seed matches a stored list of gaps, and its total equals the sum the settings predict.
- [x] Live: `@intro` with `page.clock` sees characters appear in order at the scheduled times, the composer's height unchanged from the first character to the last, and no auto-send after 5 s. Two clicks or taps show images 01 and 02 in order, and the live region text matches each step. A screen reader query on the composer returns the whole prompt from the start. "Skip intro" is first in the tab order, and pressing it or Esc during typing and during a reveal lands on frame 01 in the editor. `document.getAnimations()` during a breath and a reveal animates no `box-shadow` and no `filter`. Under reduced motion the prompt appears whole and the reveal is a fade. "Skip intro" sits in the bottom-right corner clear of Send at every profile and orientation, with 4.5:1 contrast against both schemes. `@delight` finds the prompt whole with DL1 off, the gradient glow with DL2 on and the ring with it off, and neither breathing by `filter` or `box-shadow`.
- [x] Perf: first character visible after first paint, failing over 1.5 s at 20 Mbps on desktop or 2.5 s on `touch-throttled`. Long tasks over 50 ms during a reveal, failing above zero on desktop. The first chunk stays within pr-01's 120 KB gzip with no ui-sdk or Theatre core in it, and the intro's CSS within 15 KB gzip.
- [x] Skills: `animation-performance/SKILL.md`, and `choreograph/SKILL.md` with `choreograph/RECIPES.md`.
- [x] Leo validates. Open the root URL on the iPhone, the iPad Pro and the Mac, or press "Replay intro" in the pane. Watch the typing, the caret, the breathing Send and the develop, and try "Skip intro" at a few points. Tune the Intro group and save or export. Useful feedback: typing speed and rhythm, caret, glow strength, reveal length and blur, how subtle "Skip intro" should be, and the glow with `delight.glow` on and off.
- [x] Waits for Leo's review.
- [x] Merged in [#10](https://github.com/shuffleo/hk-maxxing/pull/10) on 14 Dec 2026, 15:59 HKT.

### pr-13-intro-auto

- [x] Depends on pr-12, which carries pr-04's prefetch queue and decode readiness.
- [x] Files: `src/app/intro/{auto,Counter}.ts*`, `src/motion/outro/{layer,stackGrid,variants}.ts`, `src/app/App.tsx`, `src/motion/theatre-state.json`, `scripts/flash-check.ts`, `e2e/{intro-auto,outro,flash,interrupt-intro}.spec.ts`.
- [x] Change: rounds 3 to 50 auto-send on the Theatre speed ramp with IN12's floor, each reveal gated on decode, and round 3 waits for the Theatre core the same way if it has not loaded, with prompts typed or whole per IN7. A split-flap round counter ticks. The thread moves by transform. The live region announces the start and the end only. At round 50 the outro layer takes over per the Outro variants section with `stack-grid`, the `Record<OutroVariant, VariantFn>` and the `outro.variant` switch (`?outro=<id>` with the flag), and hands over to the editor, paused at 0. "Skip intro" works through the auto rounds and the outro. `flash-check.ts` and the `@flash` tag. The OT rows join the pane.
- [x] Result: the fast-forward runs from round 3 to 50 and lands in the editor with no cut, on desktop and phone, and never flashes more than 3 times in a second.
- [x] Unit: the cadence function reads intervals from a fixture Theatre state, never schedules a reveal before decode resolves, and clamps every interval to `intro.minIntervalMs`. The `Phase` reducer moves from `outro` to `editor` once, paused at 0. The stack-grid spread puts frame 01 first and never gives two images the same gap.
- [x] Live: `@intro` sees 48 auto rounds in order with no empty bubble (pixel probe per bubble), a total within 10% of the sum of the Theatre intervals, and the live region speaking exactly twice. `@outro` captures the screen every 16 ms and finds no frame where the stage or a tile is empty, the tiles in order 01 to 50 in strip and reel modes, frame 01 on the stage with the page wheel, and the outro canvas removed. `@flash` passes on the intro and `stack-grid`. `@interrupt` covers skip during the fast rounds and mid-outro, with every plane disposed.
- [x] Perf: dropped frames during rounds 7 to 47 from `rAF` gaps, failing above 2% on the perf projects. `ready` on the perf projects in both modes.
- [x] Skills: `prototype/SKILL.md`, method only, `choreograph/SKILL.md` with `choreograph/RECIPES.md`, and `animation-performance/SKILL.md`.
- [x] Leo validates. Watch the whole intro into the editor two or three times on the iPhone, the iPad Pro and the Mac. To reshape the ramp, run `pnpm dev`, open Theatre's studio, and send `theatre-state.json`. Useful feedback: pacing by round range (3 to 6, 7 to 40, 41 to 47, 48 to 50), whether the 200 ms floor still feels like an overload, the landing on frame 50, and the stack-grid cluster.
- [x] Waits for Leo's review.
- [x] Merged in [#15](https://github.com/shuffleo/hk-maxxing/pull/15) on 14 Dec 2026, 15:59 HKT.

### pr-16-about

- [x] Depends on pr-03 and leo-about-copy, Leo's About text. Placeholder copy is fine before then.
- [x] Files: `src/app/About.tsx`, `src/app/TopBar.tsx`, `src/app/transport/AboutKey.tsx`, `src/app/delight/{AboutMorph,ScrambleIn}.tsx`, `e2e/{about,interrupt-about,delight-about}.spec.ts`.
- [x] Change: the `info` key in the top bar, or at the end of the transport row in the short layout, opens a ui-sdk `Dialog` with `DialogTitle` in the kit skin. On phones the dialog fills the width inside the safe areas and scrolls inside itself with `overscroll-behavior: contain`. The Dialog is controlled: GSAP runs the open and close motion, and `open` turns false when the close tween ends (AB2). With DL7 on, the dialog morphs out of the About key through GSAP Flip, and with DL8 on, its text scrambles in, per [Delight libraries](#delight-libraries); GSAP Flip loads in the About chunk. Opening pauses playback per AB1, and the keymap stays off while it is open. AB2, DL7 and DL8 join the pane.
- [x] Result: the About modal opens and closes with motion, and focus returns to the key.
- [x] Unit: the keymap is off while the Dialog is open.
- [x] Live: `@about` opens with click, tap and Enter, and closes with Esc, the close key and the backdrop. It checks focus return. On the iPhone 16 profile the content scrolls inside the dialog and the page behind does not move. The `agent-ready.md` agent test passes. `@interrupt` covers About, the morph and the scramble. `@delight` runs `@about` with DL7 and DL8 each on and off. With the scramble on, the dialog's size holds from the first frame to the last, the scrambling copy is `aria-hidden`, and a screen reader query returns the full text from the start.
- [x] Perf: open-to-settled time, failing over `about.openMs` plus 90 ms on desktop or plus 240 ms on `touch-throttled`, with the morph's content fade counted in. The scramble drops at most 2% of frames on `touch-throttled`.
- [x] Skills: `interrupt-ui/SKILL.md`, and `choreograph/SKILL.md` with `choreograph/RECIPES.md` for the morph and the title-first scramble.
- [x] Leo validates. Open About on the iPhone, the iPad Pro and the Mac. Look at the copy's layout and the motion, and tune the About group. Compare the morph and the scramble with `delight.morph` and `delight.scramble` off. Useful feedback: copy edits, motion feel, which of the two effects stay, and whether opening it should pause playback.
- [x] Waits for Leo's review.
- [x] Merged in [#8](https://github.com/shuffleo/hk-maxxing/pull/8) on 14 Dec 2026, 15:49 HKT.

### leo-review-first-half

- [x] Leo reviewed the first eleven PRs on 14 Dec 2026 and merged them between 15:47 and 17:22 HKT, with the fixes [#17](https://github.com/shuffleo/hk-maxxing/pull/17) (Workers Builds builds Vite and publishes `dist`), [#19](https://github.com/shuffleo/hk-maxxing/pull/19) (the media cache seed) and [#20](https://github.com/shuffleo/hk-maxxing/pull/20) (the skim clock test). His written feedback is `internal/leo-feedback-2026-12-15.md` in the Project store, and the overnight PRs below answer it.

### leo-open-decisions

- [ ] Open decisions do not block the overnight build. Each worker builds the defaults in [Defaults for Leo to confirm](#defaults-for-leo-to-confirm) and names the ones it touches in its PR body. Leo confirms or changes them while he reviews the PRs, on the PR or as a settings export, and the PR's worker applies any change before he merges.

### pr-23-images-only

- [ ] Depends on `main` with the eleven merged PRs. Base: `main`. Starts at once.
- [ ] Files: deletions found with `rg -il "video|clip|audio|mute|meter|seam|V_Mode|test\.synthetic|ffmpeg|AudioCue|VideoSource"` over `src/`, `e2e/`, `scripts/`, `content/`, `public/probe/`, `package.json` and `.github/`. They include `src/app/transport/{MuteKey,Meter}.tsx`, `src/engine/video/**`, `content/test.synthetic/`, `src/dev/Clips.tsx`, `scripts/{make-synthetic-clips,encode-clips,measure-seams}.ts`, the `ffmpeg-static` dependency and the `media:clips`, `media:synthetic`, `media:verify-clips` and `media:seams` scripts, and the audio and video specs. Edits: `src/model/**`, `src/settings/registry.ts`, `src/settings/rows/*.ts` (new), `src/settings/defaults.json`, `src/app/transport/Transport.tsx`, `src/engine/**`, `public/probe/`, `playwright.config.ts`, `e2e/fixtures.ts`, `.github/workflows/ci.yml`.
- [ ] Change:
  - Remove the mute key and M, the level meter, the video source and the media mode (`V_Mode`, the clip, transition and audio types, every video branch in the engine and the probe), every `audio.*`, `seam.*` and `video.*` settings row and its default, the kit's sounds (`look.haptics` stays), and their unit and Playwright specs. Nothing in the bundle creates an `AudioContext` or a `<video>` element, and no request goes to a clip or audio file.
  - Playwright drops the media axis: the 5 device projects plus `touch-throttled` ([Playwright projects](#playwright-projects)). `ci.yml` drops its media job.
  - Split the settings rows into one file per area under `src/settings/rows/` (layout, look, timeline, transport, media, loupe, zoom, hover, intro, outro, panel, boxes, devmode, about, delight, a11y), each holding its rows with their defaults, collected by `import.meta.glob` into `registry.ts`. `defaults.json` keeps only the values Leo saved, which override the in-file defaults. "Save as defaults" and `pnpm settings:import` write it. This lets the overnight siblings add rows without editing one file.
- [ ] Result: main's analyzer plays the stills with no mute key, no meter and no sound, and the pane has no Audio, Video or seam rows.
- [ ] Unit: the view parser has no media mode, and a manifest that carries a clip or audio field fails with a message naming the field. No settings key starts with `audio.`, `seam.` or `video.`. Every rows file's defaults sit in range, no key appears in two files, and every key in `defaults.json` is known and in range.
- [ ] Live: `@smoke`, `@play`, `@step`, `@kit`, `@settings` and `@devmode`. Each finds no control named Mute, no meter, and, through an init-script spy, no `AudioContext` and no `HTMLVideoElement` created, and no request matching `/clips/`, `/audio/`, `.mp4`, `.webm` or `.m4a`. The pane opened with `?devmode=true` has no Audio group.
- [ ] Perf: the initial and analyzer chunk sizes from `pnpm size`, which must not grow. The PR body records the bytes removed.
- [ ] Evidence: the block from [Local verification while GitHub Actions is blocked](#local-verification-while-github-actions-is-blocked) with the preview URL.
- [ ] Figma: no frame has a meter, a mute key or any audio control ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), "What the file holds").
- [ ] Leo validates. Open the preview on the iPhone and the Mac and play. Check that there is no mute key, no level meter and no sound, and that the pane shows no Audio or Video rows. Useful feedback: anything left that suggests sound or video.
- [ ] Waits for Leo's review.

### pr-24-wheel

- [ ] Depends on pr-23. Base: pr-23's branch. Starts when pr-23 is open.
- [ ] Files: `src/app/timeline/{Timeline,PageWheel}.tsx`, `src/demo/**` with `src/demo/settings.ts` and `demo/index.html` and `demo/reel/index.html` as Vite pages (moved from `src/app/timeline/{Strip,Reel,Skimmer,Tiles}.tsx` and their scrub code), `src/app/transport/{Transport,StepKeys,PlayKey}.tsx` (StepKeys and PlayKey removed), `src/engine/{player,crossfade,shuttle}.ts`, `src/engine/stage/base.ts`, `src/app/keys/step.ts`, `src/settings/rows/{timeline,transport,media}.ts`, `eslint.config.js` (no imports from `src/demo/` outside it), `e2e/{play,pagewheel,step,shuttle,demo}.spec.ts`.
- [ ] Change: TL1 to TL7, TR1 to TR8, MD1 and MD2. The page wheel is the analyzer's only timeline on every device, and `timeline.kind` and `timeline.mode` leave the analyzer. The strip, reel, skimmer and tiles move to `src/demo/` with their specs, tagged `@demo`, at `/demo/` and `/demo/reel/` on previews and `pnpm dev`. The transport's previous, play and next keys go. The wheel's keys step on a press and shuttle on a long press through `HoldGesture`, and the kit's hold-to-page repeat is off. Playback holds each frame for `play.frameMs` (never below 500 ms) and crossfades over `image.fadeMs`. A step or a page tap crossfades from the frame on screen to the target. The push and displace styles go. Space plays and pauses. `play.touchKey` (off) adds a PLAY toggle. The LCD and the remaining transport slots stay until pr-26 replaces them.
- [ ] Result: frames hold for a second and crossfade into the next. A tap on page 37 shows frame 37 after one quick crossfade. Holding a wheel key shuttles, and release lands on a still. `/demo/` shows the strip and `/demo/reel/` the reel.
- [ ] Unit: `play.frameMs` clamps at 500. With the defaults, `R50` sits at 49 000 ms. A seek mid-crossfade retargets from the mix on screen. A wheel-key press one ms shorter than `hold.ms` steps and one ms longer shuttles, and release lands per TR4.
- [ ] Live: `@play` on `page.clock` finds frame 03 fully shown at 2000 ms plus `image.fadeMs` and the mix at 0.5 halfway through a crossfade. `@pagewheel` taps pages and finds each target still (dHash ≤ 4) by `image.fadeMs` plus 50 ms. `@step` and `@shuttle` press and long-press both wheel keys for 2 s on every profile, and on iOS no callout opens. `@demo` passes the strip and reel specs at `/demo/`. The analyzer has no strip, no reel and no control named Play unless `play.touchKey` is on.
- [ ] Perf: `fade`, `step` and `shuttle` on the perf projects.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Skills: `gestures/SKILL.md` for the long press, and `animation-performance/SKILL.md` for the crossfade.
- [ ] Figma: no play key in any frame, and the page wheel row under the stage, "component: pagination" ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), canvas 1).
- [ ] Leo validates. Play on the iPhone, the iPad Pro and the Mac, and judge the one-second hold and the 150 ms crossfade, tuning `play.frameMs` and `image.fadeMs`. Tap pages, long-press the wheel keys on the phone and hold them on the Mac. Open `/demo/`. Useful feedback: the hold and fade values (default 12), shuttle speed, and whether the demos keep what he wants from the strip and reel.
- [ ] Waits for Leo's review.

### pr-25-analysis

- [ ] Depends on pr-24 for its base. Base: pr-24's branch. Starts at once from `main` with the offline part, which touches only `analysis/` and new files under `content/`. When pr-24 is open, the worker rebases those commits onto pr-24's head, adds the `src/` part, and opens.
- [ ] Files: `analysis/{measure.py,requirements.txt,README.md}`, `analysis/ground/{run.py,tagger.py,grounder.py,models.lock.json,config.json,requirements.txt,README.md}`, `analysis/tests/`, `content/metrics.json`, `content/hk.nano-banana-pro/{measures,tags,stats}.json`, `src/model/{metrics,tags,measures}.ts`, `src/dev/AnalysisPage.tsx` at `/dev/analysis/`, `package.json` scripts (`analysis:setup`, `analysis:measure`, `analysis:ground`, `analysis`), `src/settings/rows/analysis.ts`, `e2e/analysis.spec.ts`.
- [ ] Change: everything in [Analysis: metrics, tags and boxes](#analysis-metrics-tags-and-boxes). The six panel metrics with Figma's formulas, in Figma's on-screen order; the hidden extras; RAM++ tags and Grounding DINO boxes from the pinned Hugging Face revisions over all 50 stills, CPU only, on the worker VM; the stored output with model revisions and scores; `metrics.json` with each metric's hover-card text from Figma's annotations; and a `/dev/analysis/` page that steps the frames with the values, tags and boxes.
- [ ] Result: every number the panel shows and every box BBOX draws is committed, traceable to a pinned model and a formula, and visible per frame at `/dev/analysis/`.
- [ ] Unit: `pytest analysis/tests`: colorfulness 0 on gray, colour entropy 0 on one color and 9 bits on 512 equal bins, harmony 1 on a single hue, SSIM 1 and LPIPS 0 on identical frames, and `measure.py --check-narrative` passing. Vitest: the parsers accept the committed files and reject a series of the wrong length, a box outside 0..1, a score above 1, a `D_` revision that differs from `models.lock.json`, and an `E_Hash` that does not match its still.
- [ ] Live: `@analysis` at `/dev/analysis/` finds each value equal to the JSON at frames 1, 13, 32 and 50, and the boxes at their positions through `frameToStage` within 1 px.
- [ ] Perf: `measures.json` within 20 KB gzip and `tags.json` within 200 KB gzip. The README records the measured run time, peak memory and device.
- [ ] Evidence: the local verification block with the preview URL, plus `pytest` counts and the run's time, CPU and package versions.
- [ ] Figma: the six metric annotations and their formulas ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), canvases 1 and 4).
- [ ] Leo validates. Open `/dev/analysis/` on the Mac and step through the frames. Check the boxes for his four labels and the curves of the six metrics, and read the narrative cross-check in the PR body. Useful feedback: label phrases, the confidence floor (default 15), and any metric that reads wrong.
- [ ] Waits for Leo's review.

### pr-26-panel

- [ ] Depends on pr-25 for the data and pr-24 for the wheel. Base: pr-25's branch. Starts when pr-24 is open, on pr-24's head with fixture JSON in pr-25's shapes, and rebases onto pr-25's head before it opens.
- [ ] Files: `src/app/analyzer/**` ([Component map](#component-map)), `src/app/App.tsx`, `src/app/Stage.tsx`, `src/app/stage/Boxes.tsx`, `src/app/delight/{VaulSheet,ListBlur,TabHighlight}.tsx`, `src/dev/{DevKey,Pane}.tsx`, `src/styles/layout.css`, `src/settings/rows/{layout,look,panel,boxes,devmode,delight}.ts`, deletions of `src/app/inspector/**`, `src/app/transport/**` and `src/app/TopBar.tsx`, `e2e/{layout,kit,panel,metrics,logs,findings,bbox,devmode,delight-panel,interrupt-panel}.spec.ts`.
- [ ] Change: Leo's Figma analyzer per [Layout and input](#layout-and-input): the split and sheet arrangements (L1 to L12), the look (LK1 to LK12), the panel (PN1 to PN12), BBOX (ST1 to ST6), the dev key and pane (DV2, DV4), About from the ABOUT toggle (AB3), and the sheet, list blur and tab highlight (DL3 to DL5). The readouts read `measures.json` and `metrics.json`, the hover cards show Figma's metric explanations, `MetricChart` restyles main's `NoiseChart`, LOGS lists the prompts, and the findings list is the kit's LCD with the active row in the accent. The LCD, the transport row, the inspector tabs, the kind chips and the area icon go. It ships defaults 1 to 3, 5, 6, 9 to 11, 13 and 15 and names them in the PR body.
- [ ] Result: on the Mac and the iPad in landscape, the two cards sit side by side as in Figma's desktop frame. On the iPhone and the iPad in portrait, the top bar, stage and wheel fill the screen and the panel peeks as a sheet that pulls up over a shrinking stage. Tapping a finding or a prompt shows its frame at once, the readouts and chart follow the playhead, and BBOX draws the frame's boxes.
- [ ] Unit: the arrangement function at every reference size (split, sheet, split without the chart). `findingsAt` and the active finding on mixed anchors, findings sharing a frame, readout formatting per `G_Digits`, `normalize`, `ruptures`, and the `Inspect` rules with BBOX.
- [ ] Live:
  - `@layout` at every profile and landscape size checks geometry against the digest within 2 px or 2%: split on desktops and the iPad in landscape with the panel 336 px wide, card radius 32, display radius 28 and the screen 196 px tall; sheet on the iPhone and the iPad in portrait with the top bar order BBOX, LOUPE, then DEV, ABOUT, the sheet peeking at 64 px, and at 52% when up with the top bar hidden and the stage shrunk; no chart in the sheet; tabs in the order COLOR, DECAY, LOGS; readouts in Figma's order; the toolbar order Record (developer mode, desktop), LOUPE, BBOX, ABOUT; every control at least 40 × 40; no overflow. Screenshots attach to the PR.
  - `@metrics` finds each readout equal to `measures.json` at frames 1, 13, 32 and 50, opens each hover card by hover, focus and tap with its five texts, counts one chart line per metric, and finds the playhead line at the frame's x.
  - `@logs` finds 50 rows that follow playback, and a tap shows that frame. `@findings` taps a finding and finds its still by `image.fadeMs` plus 50 ms, finds the active row in the accent with both dashes, renders every paragraph of a multi-paragraph finding, and opens the loupe on an area finding.
  - `@bbox` turns BBOX on and finds frame 7's boxes from `stats.json` above `bbox.minConf` within 1 px, kept while paused between frames and shown as playback reaches each frame, and none with BBOX off, with the status line's text. `@devmode` finds the chevron at the right edge, vertically centred within 2 px, the side pane sliding in, and DEV opening the pane in a bottom sheet on the iPhone. `@delight` repeats the sheet with DL3 off. `@interrupt` covers the sheet, the tabs, the hover cards and the toggles. axe passes, and the ARIA snapshot matches.
- [ ] Perf: CLS 0 during load and across a rotation of the iPad and the iPhone. Analyzer CSS within 60 KB gzip. `step` holds with the chart and readouts updating. A sheet drag drops at most 2% of frames on `touch-throttled`.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Skills: `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of this PR's diff, `gestures/SKILL.md` and `apple-design/SKILL.md` for the sheet, `interrupt-ui/SKILL.md`, and `prototype/SKILL.md`, method only, for `panel.third` and `panel.names`.
- [ ] Figma: every canvas ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), with screenshots in `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/media/figma/`). Every measurement, color, order and annotation there is the starting value.
- [ ] Leo validates. Open the preview beside his Figma file on the Mac. On the iPhone, pull the sheet up and down and close it. On the iPad, turn it from portrait to landscape. Tap readouts for their cards, switch tabs, tap findings and prompts, and turn BBOX on and off. Try `panel.third`, `panel.names`, `panel.phoneChart`, `panel.rowH`, `look.font`, `look.activeRow` and `layout.splitMinW`. Useful feedback: spacing against Figma, the chart's look, and defaults 1 to 3, 5, 6, 9 to 11, 13 and 15.
- [ ] Waits for Leo's review.

### pr-27-narrative

- [ ] Depends on pr-26. Base: pr-26's branch. Starts when pr-26 is open.
- [ ] Files: `README.md`, the About copy that pr-16's `src/app/About.tsx` renders, `scripts/check-copy.ts`, `e2e/about.spec.ts`.
- [ ] Change: land `/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/docs/artistic-narrative.md` in the README and in About, adapted to what ships. Figures come only from `measures.json` and only those that pass `measure.py --check-narrative`. Metric names follow `panel.names` (default 2). Every phrase about the UI matches pr-26's panel: COLOR, DECAY, LOGS, the findings, LOUPE, BBOX and ABOUT. The store document is read, never edited.
- [ ] Result: the README and About tell the piece's story with numbers the site can show.
- [ ] Unit: `scripts/check-copy.ts` finds every number in the README and the About copy in `measures.json` within its rounding, and fails on a UI name the analyzer does not render.
- [ ] Live: `@about` finds the copy, with the scramble on and off.
- [ ] Perf: n/a, copy only.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Leo validates. Read the README on GitHub and About on the iPhone. Useful feedback: copy edits and the creators' names (leo-about-copy).
- [ ] Waits for Leo's review.

### leo-about-copy

- [ ] Leo signs off the README and About copy that pr-27 lands from `docs/artistic-narrative.md`, and names the creators.

### pr-28-intro-polish

- [ ] Depends on pr-23. Base: pr-23's branch. Starts when pr-23 is open.
- [ ] Files: `src/app/intro/{Counter,ThinkingBar,Composer,Thread,Bubble,Reveal}.tsx`, `src/app/delight/{BlurFade,NumberTicker,TextShimmer,AnimatedRow,SpeedBlur}.tsx`, additions under `src/vendor/{prompt-kit,magicui,motion-primitives}/` with their MIT notices and `scripts/vendor/*.json`, `src/styles/gemini.css`, `src/settings/rows/intro.ts`, `e2e/{intro,delight-intro,interrupt-intro}.spec.ts`. It leaves the outro steps of `src/app/intro/machine.ts` to pr-29.
- [ ] Change: Leo's intro feedback, each item on the kit part named in [Intro motion from the kits](#intro-motion-from-the-kits): the counter's blur-fade and number-ticker with no "/50" (IN15, DL9), the thinking bar with text-shimmer (IN22, DL10), the gray skeleton loader (IN16), the prompt's FLIP into the thread and the animated-list rows (IN17, IN18, DL11), the "問 Gemini" placeholder (IN19), one 24 px radius (IN20), and the speed blur and warp from round 5 (IN21, DL12).
- [ ] Result: the intro reads as Gemini thinking and answering: the counter rolls up, each image loads through a skeleton, the prompts fly into the thread, and the thread blurs and stretches as it speeds up.
- [ ] Unit: the ticker's spring reaches each new round within its settle time, the speed blur's opacity is 0 below `intro.speedFrom` and rises with the ramp's velocity, and every toggle off restores the plain behavior.
- [ ] Live: `@intro` on `page.clock` finds the counter hidden until image 01 lands and never showing "/50", the thinking label before each image, the skeleton at the image's ratio, the prompt's bubble at the composer's text box at the FLIP's start, one radius on the composer, bubbles and images, and the placeholder while the composer is empty. `document.getAnimations()` animates no `filter` and no `box-shadow`, with text-shimmer's `background-position` the one repaint. `@delight` flips DL9 to DL12. `@interrupt` covers "Skip intro" during each new motion. `@flash` passes.
- [ ] Perf: dropped frames during rounds 5 to 47 from `rAF` gaps, failing above 2% on the perf projects. The first chunk stays within 120 KB gzip.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Skills: `choreograph/SKILL.md` with `choreograph/RECIPES.md`, and `animation-performance/SKILL.md`.
- [ ] Figma: none; Figma has no intro frames ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md)). Leo's written feedback is the spec.
- [ ] Leo validates. Watch the intro on the iPhone, the iPad Pro and the Mac, or use "Replay intro". Useful feedback: the counter, the thinking bar, the speed blur's strength, and each delight toggle on or off.
- [ ] Waits for Leo's review.

### pr-29-outro-pan

- [ ] Depends on pr-26 for the analyzer it lands on. Base: pr-26's branch. Starts when pr-26 is open.
- [ ] Files: `src/motion/outro/{layer,gather,pan}.ts`, `src/demo/outro/` (main's stack-grid variant, moved with its spec and served at `/demo/outro/`), `src/app/intro/StartAnalysis.tsx`, the outro steps of `src/app/intro/machine.ts`, `src/app/App.tsx`, `src/settings/rows/outro.ts`, `scripts/flash-check.ts`, `e2e/{outro,flash,interrupt-outro}.spec.ts`.
- [ ] Change: OT1 to OT8 per [Outro: stack and pan](#outro-stack-and-pan). The 50 images gather into one seeded stack with frame 01 on top, breathe under an anchored "Start Analysis" label, and a tap on the stack or the label pans the camera down 100dvh to the analyzer while frame 01 flies onto the stage. Skip runs the short pan.
- [ ] Result: the intro ends in a pile of the 50 prints with frame 01 on top, and one tap carries frame 01 down onto the analyzer's stage.
- [ ] Unit: for seeds 1 to 100 the shuffle keeps frame 01 on top. The `Phase` reducer runs gathering, resting, panning and analyzer once, and `SKIP` from each step lands in the analyzer at frame 01.
- [ ] Live: `@outro` captures every 16 ms and finds no empty frame, frame 01 on top of the stack (dHash ≤ 4), the label under the stack at every profile, the pan started by a tap on the stack and by one on the label, frame 01's plane within 0.5 px of the stage image when the layer disposes, the canvas removed, and the analyzer taking input. Reduced motion gives the crossfade. `@flash` passes through the pan. `@demo` passes the stack-grid at `/demo/outro/`. `@interrupt` covers skip during the gather, at rest and mid-pan.
- [ ] Perf: dropped frames during the gather and the pan, failing above 2% on the perf projects. `ready` on the perf projects.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Skills: `choreograph/SKILL.md` with `choreograph/RECIPES.md`, `interrupt-ui/SKILL.md`, and `animation-performance/SKILL.md`.
- [ ] Figma: the pan lands on the stage of canvas 1 in the split arrangement and canvas 2 in the sheet ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md)); Figma has no outro frames.
- [ ] Leo validates. Watch the whole intro into the analyzer on the iPhone, the iPad Pro and the Mac, tap the stack once and the label once, and try "Skip intro" mid-pan. Useful feedback: the gather, the breathing, the pan's speed and ease, and the label's placement.
- [ ] Waits for Leo's review.

### pr-10-touch-zoom

- [ ] Depends on pr-26 for the arrangements and the LOUPE toggle, and on pr-09's stage passes. Base: pr-26's branch. Starts when pr-26 is open.
- [ ] Files: `src/engine/stage/view2d.ts`, `src/app/StageGestures.ts`, `src/app/stage/TouchLoupe.tsx`, `src/styles/layout.css`, `src/settings/rows/zoom.ts`, `public/probe/` (the zoom page), `e2e/{zoom,interrupt-zoom}.spec.ts`.
- [ ] Change: `View2D` and the stage's gestures per [Zoom on phones and tablets](#zoom-on-phones-and-tablets) and ZM1 to ZM10: a pinch and pan follow the fingers 1:1, the rubber band past the limits, momentum on release, the double tap, no zoom controls, and the LOUPE toggle's fixed loupe that a tap or a pinch dismisses. `touch-action: none` on the stage and the sheet and `pan-x pan-y` on every UI region, with the viewport meta unchanged. The `zoom` tier loads for the frame on screen. Overlays follow `View2D`. The probe's zoom page records `visualViewport.scale` while Leo pinches each region. If his run shows a page zoom anywhere, the `gesturestart` and `gesturechange` backstop lands in this PR.
- [ ] Result: on phones and tablets a pinch zooms and pans the media inside the stage up to the cap, a double tap zooms in and back, LOUPE shows a fixed magnifier, and no pinch or double tap anywhere else zooms the page.
- [ ] Unit: `View2D` cases cover a pinch about a point keeping that point under the fingers, the cap, the rubber-band formula with c 0.55, momentum from a release velocity, a double tap in and out, the hand-off from two fingers to one, and a third finger ignored.
- [ ] Live: `@zoom` on the touch projects dispatches two-pointer pinches and pans, a double tap and a pinch past the cap, and checks `View2D`, the stage pixels and the boxes' positions. LOUPE on the iPhone and the iPad shows the fixed loupe, and a tap on it dismisses it. `touch-throttled` repeats the pinch through CDP. Every project checks the computed `touch-action` of the stage, the sheet and every UI region, and the exact viewport meta. Desktops find the stage at fit with no zoom gestures. `@interrupt` covers the touch cases.
- [ ] Perf: `zoom` on `touch-throttled`, and from Leo's iPhone and iPad Pro runs.
- [ ] Evidence: the local verification block with the preview URL. The real-device zoom page is Leo's.
- [ ] Skills: `gestures/SKILL.md`, `apple-design/SKILL.md`, and `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of this PR's diff.
- [ ] Figma: LOUPE in the phone's top bar ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), canvas 2).
- [ ] Leo validates. On the iPad Pro in Safari, and on the iPhone in Safari and in Chrome, pinch, pan, flick and double tap the media while it plays and while it is paused, and try LOUPE. Then try to zoom everything else: the top bar, the wheel, the sheet and the panel. Nothing but the media may zoom. Run `/probe/#zoom` on both devices and send the JSON. Useful feedback: the cap, the double-tap level, the rubber band's feel, and any place where the page zoomed.
- [ ] Waits for Leo's review.

### pr-11-annotate

- [ ] Depends on pr-26 for the findings list and the toolbar row, and on pr-09's loupe. Base: pr-26's branch. Starts when pr-26 is open.
- [ ] Files: `src/dev/{RecordKey,FindingEditor,AreaPicker,LabelsFolder,Entrance}.tsx`, `src/dev/drafts.ts`, `src/app/keys/annotate.ts`, `vite-plugins/dev-write.ts`, `scripts/notes-import.ts`, `src/settings/rows/annotate.ts`, `e2e/{annotate,interrupt-dev}.spec.ts`.
- [ ] Change: per [Developer mode](#developer-mode) and DV5 to DV8: Record at the left of the toolbar row in developer mode on desktops, which pauses, stamps the anchor and opens a one-line field (Enter saves, Esc cancels); a double click or double tap on a finding edits it in place (Enter saves, Shift+Enter adds a paragraph, Esc cancels); Mark area through the loupe; delete; and the Labels folder in the pane with each label's Grounding DINO phrase. Saves go through `dev-write.ts` under `pnpm dev`, and to a draft with Copy and Download on previews, landed by `pnpm notes:import`. `record.public` (off) is the switch for default 7.
- [ ] Result: Leo writes findings from the analyzer, frame by frame, and a tap on one shows exactly the area he marked.
- [ ] Unit: stamping at `R07` and at `R07+0.50`, the one-line field refusing a line break, Shift+Enter adding a paragraph only when editing, area capture in frame units, a new label's id from its name with no clash, the draft key changing with the committed files' hashes, and `notes:import` rejecting a bad file and printing added, changed and removed findings and labels.
- [ ] Live: `@annotate` under the dev server writes `notes.json` and the label list in `stats.json` through the endpoint, and on a preview build keeps a draft, exports it, and round-trips it through `notes:import`. It finds no Record on the iPhone, the iPad or a desktop without developer mode. A viewer spec taps an area finding on every profile and finds the loupe at its area, gone on play. `@interrupt` covers Record mid-entrance and an edit cancelled mid-save.
- [ ] Perf: opening developer mode keeps `fade` during play on the desktop perf projects.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Skills: `interrupt-ui/SKILL.md`, `choreograph/SKILL.md` with `choreograph/RECIPES.md`, and `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` as a review of all of `src/dev/`.
- [ ] Figma: Record's and the findings list's annotations ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md), canvas 1).
- [ ] Leo validates. Under `pnpm dev`, record three findings, one with an area and one edited into two paragraphs, and commit the file. On a preview, record one more, export it, and send the file. Then open the preview without the flag on the iPhone and tap the area finding. Add a label and its phrase. Useful feedback: Record's behavior, defaults 7 and 8, and how the area should be marked.
- [ ] Waits for Leo's review.

### pr-22-launch-prep

- [ ] Depends on pr-26, and merges last, after pr-18 and on Leo's go. Base: pr-26's branch overnight; its worker rebases it onto `main` before Leo merges it.
- [ ] Files: `vite.config.ts`, `src/dev/flag.ts`, `src/main.tsx`, `e2e/launch.spec.ts`, `.github/workflows/ci.yml`.
- [ ] Change: the Workers Builds deploy of `main` compiles developer mode out. A build constant is false when the build runs for `main`, read from Workers Builds' branch variable (inferred: `WORKERS_CI_BRANCH`; the worker confirms the name in a build log) or from `HKM_PRODUCTION=1` locally. With it false, `?devmode=true` does nothing, and the dev key, Stats.js, Tweakpane, Record, the Labels folder, `dev-write`, the Theatre studio and the `/dev/`, `/demo/` and `/probe/` pages drop out of the bundle. Preview builds and `pnpm dev` keep them. The delight toggles keep their committed defaults in production.
- [ ] Result: the production build has no way into developer mode.
- [ ] Unit: the flag reads false in a production build whatever the URL holds.
- [ ] Live: `@launch` builds as production, opens `?devmode=true`, finds no key, finds no request for a dev chunk, gets a 404 or the analyzer for `/dev/`, `/demo/` and `/probe/`, and greps the bundle for Tweakpane, Stats.js and Record, finding none. The same spec on a preview build finds the key.
- [ ] Perf: the production bundle's size, which must be smaller than the preview build's by at least the dev chunks.
- [ ] Evidence: the local verification block with the preview URL, plus both builds' sizes.
- [ ] Leo validates. Before the launch, open `https://hk-maxxing.shuffleo.workers.dev/?devmode=true` after this merges on the iPhone and the Mac and find no key. Then give the launch go.

### verify-each-pr

- [ ] Before Leo merges a PR, a claude-opus-5-5-high worker reruns its local verification on the PR's head after any rebase: `pnpm tsc -b`, `pnpm vitest run`, and the Playwright tags its Live box names, then rewrites the evidence block in its body from that run, with the current preview URL. See [Local verification while GitHub Actions is blocked](#local-verification-while-github-actions-is-blocked).
- [ ] Leo validates. Each PR he merges shows an evidence block from its current head.

### vision-draft

- [ ] Alt text only. A gemini-4-neon-xhigh worker writes `F_Alt` for each of the 50 stills into `content/hk.nano-banana-pro/frames.json`, one or two plain sentences each, and Leo corrects it. Base: `main`. Starts at once. Label counts and boxes come from pr-25's RAM++ and Grounding DINO run, never from this draft.
- [ ] The parser accepts the file, and the PR carries the local verification block with the preview URL.

### leo-device-runs

- [ ] Leo opens `<preview URL>/probe/` on his iPhone 16 (iOS 27.2.1) in Safari and in Chrome and on his iPad Pro 11-inch (2nd generation, latest iPadOS) in Safari, taps Run, and sends the JSON results with the network he was on. He runs it at pr-24, pr-26, pr-10 and pr-18, and at pr-10 and pr-18 he also runs `/probe/#zoom` on both devices.

### leo-settings-export

- [ ] From pr-24 on, Leo tunes in developer mode on any preview. He either saves defaults under `pnpm dev` and commits them, or sends an exported file that the next PR lands with `pnpm settings:import`. Each PR body lists each changed decision. pr-18 takes the last file before launch.

### pr-18-polish

- [ ] Depends on Leo merging pr-23 to pr-29, pr-10 and pr-11. Base: `main`.
- [ ] Files: any file in `src/`, `src/settings/defaults.json`, `scripts/build-derivatives.ts`, `e2e/budget.spec.ts`, `e2e/manual/voiceover.md`.
- [ ] Change: a reduced-motion pass, visible focus rings, contrast with `prefers-contrast: more` and `prefers-reduced-transparency` checked against the loupe's glass, the kit's textures, Figma's small type, the list blur and the glow, the web design review of all of `src/`, the final motion review, the interruption pass, and the final byte budget. Leo's latest settings, his delight toggles, his answers to the defaults (leo-open-decisions) and his JPEG quality picks become the defaults. `voiceover.md` is an eight-step VoiceOver script for iOS, iPadOS and macOS, where each step gives the gesture and the announcement it must produce.
- [ ] Result: the site is ready for launch prep.
- [ ] Unit: `pnpm vitest run` is green, including the defaults check on Leo's values.
- [ ] Live: `pnpm e2e` runs the whole suite in the 5 device projects, `touch-throttled` and `@flash`. Someone walks `voiceover.md` on the iPhone, the iPad Pro and a Mac, and every step's announcement matches.
- [ ] Perf: `pnpm perf:budget` reports total transfer, plus `ready`, on the perf projects, and fails on any predicate. Leo reruns `/probe/` and `/probe/#zoom` on the iPhone and the iPad Pro.
- [ ] Evidence: the local verification block for the full suite, with the preview URL.
- [ ] Skills: `web-design-guidelines/SKILL.md` with `web-design-guidelines/references/command.md` over all of `src/`, `review-animations/SKILL.md` with `review-animations/STANDARDS.md`, `interrupt-ui/SKILL.md`, `apple-design/SKILL.md`, and `animation-performance/SKILL.md`.
- [ ] Figma: a last pass of every canvas against the merged analyzer ([digest](/cursor/stores/bc-2cafedfc-ea6c-47c6-b053-11dcdbe30a80/internal/figma-digest.md)).
- [ ] Leo validates. Walk `voiceover.md` on the iPhone. Turn on Reduce Motion in iOS settings and go through the intro and the analyzer. Make text larger with Safari's text size control and check the layout reflows. Send a final settings export if anything changed. Useful feedback: anything that still feels off.

### leo-notes

- [ ] From pr-11 on, Leo writes his findings with Record in developer mode, under `pnpm dev` or on a preview.

### pr-21-notes

- [ ] Depends on pr-11 and leo-notes. Base: `main`.
- [ ] Files: `content/hk.nano-banana-pro/notes.json`.
- [ ] Change: replace the placeholder findings with Leo's, through the dev-server save or `pnpm notes:import`.
- [ ] Result: the findings list shows Leo's forensic findings, with his areas.
- [ ] Unit: the parser accepts the file, every anchor names a real round, every area is valid, and no body starts with "Placeholder".
- [ ] Live: `@findings` passes on the real findings in the 5 device projects, and each area finding opens its loupe.
- [ ] Perf: n/a, content only.
- [ ] Evidence: the local verification block with the preview URL.
- [ ] Leo validates. Tap each finding on the iPhone and the Mac and check it lands on the frame and the area he meant. Useful feedback: any finding that lands off, with the anchor he wants instead.

### public-launch

- [ ] On Leo's explicit go, merging pr-22 makes the Workers Builds deploy of `main` the public site without developer mode.

### After the build

The public launch waits for Leo's explicit go after pr-22, before or after his findings as he chooses. The six neon view buttons come later. They read the registry and appear when `playedThrough` first becomes true, and each new view is a `content/<ViewKey>/` folder with its own `pnpm analysis` run.

## Assumptions to confirm

Each is the default the build ships with, beside the list in [Defaults for Leo to confirm](#defaults-for-leo-to-confirm). The ones with a setting can be changed in the pane, and saved as new defaults, without a code change.

- Image 01 answers the seed prompt, and images 02 to 50 answer the "Try harder" prompt.
- A tap on a finding, a prompt or a page shows that frame immediately with one crossfade, and playback that was running continues from it.
- A press held 500 ms is a long hold and starts the shuttle, as iOS's long press does (`hold.ms`, 500).
- Releasing a shuttle lands on the next frame in the direction of travel (`shuttle.release`).
- Readouts and boxes change when the playhead reaches a frame, not during a crossfade.
- Opening About pauses playback (`about.pauses`).
- The intro plays on every visit, with "Skip intro" always there (`intro.everyVisit`, on).
- The Gemini intro follows the visitor's system light or dark scheme, as Gemini does (`intro.scheme`, system).
- The fast rounds wait at least 200 ms between images, which keeps the flash ceiling (`intro.minIntervalMs`, 200).
- The kit's iOS haptics are on, and the site makes no sound (`look.haptics`).
- The stack keeps frame 01 on top for every seed (`outro.seed`).
- Public derivatives drop C2PA metadata. The masters keep it.
- "Skip intro" sits in the disclaimer row under the composer, at the bottom right on every layout (IN10).
- The delight effects are on for typing, the glow, the Vaul sheet, the list blur, the About morph, the scramble, the ticker, the thinking shimmer, the rows and the speed blur, and off for the tab highlight and the "+" label (`delight.*`).
