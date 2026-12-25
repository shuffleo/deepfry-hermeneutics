# AGENTS.md

The plan is `planning/hk-maxxing-plan-2026-12.md`. Each PR builds one box of its Delivery section.

## Commands

- Run the checks relevant to the change before pushing, e.g. `pnpm test path/to/file.test.ts` or `pnpm e2e path/to/spec.spec.ts --project=desktop-chromium`. Use `pnpm check` for a full local run when needed; it runs TypeScript, Vitest, both builds, size and media verification, and Playwright.
- `pnpm dev` serves the editor with "Save as defaults" in the pane. `pnpm build && pnpm preview` serves what a Workers preview serves, on port 4173. `pnpm preview:production` builds and serves what `main` deploys, with runtime URL-gated developer controls, on port 4174; `@launch` runs against it.
- Test deployed routing and cache headers with `node --test scripts/worker-routing.test.mjs` against `HKM_PRODUCTION=1 pnpm dlx wrangler@4.173.1 dev --local` (or set `WORKER_URL` to a Workers deployment). Vite preview does not exercise Workers routing.
- `PW_TAGS=@perf pnpm e2e --grep @perf` opts into performance tests. Flash tests opt in separately with `PW_TAGS=@flash`; `PW_SHARD=1/3` selects one shard.
- `pnpm analysis:setup` builds the two Python environments in `analysis/`. `pnpm analysis` runs the standalone metrics and proposal commands. For the 907-frame keyword review, use `analysis/ground/QUALITY.md` and `analysis/ground/HANDOFF.md` to stage proposals and preserve the published reviews while working. Rebuild reviewed manifests with `pnpm media:stills`.
- `pnpm vendor`, `pnpm icons` and `pnpm fonts` regenerate vendored files from their pinned sources. `pnpm settings:import <file>` lands a settings file exported from the pane.

## CI

- Pull requests shard desktop Chromium and focused iPhone 16 (WebKit) separately. Standalone `@demo` checks run in a separate Chromium job on PRs that can affect them; prose-only PRs skip that job. Pushes to `main` and manual runs add desktop WebKit, Firefox and iPad coverage. TypeScript, unit tests, both builds, bundle size and media verification run once, and the Playwright shards and separate `@flash` job use those builds. Select `full_matrix` when starting a manual run to run all tests across all five device projects. `@perf` is opt-in.
- Record the targeted local checks in the PR. After pushing and opening it, subscribe to GitHub CI on the PR's head branch and to PR events, then end the turn. On notification, read the failed check or review and address it as needed; don't poll for results.

## Libraries

- ui-sdk: read `node_modules/@ui-sdk/react/docs/llms.txt` before using a component. Parts are unstyled; the kit styles them through `data-kit` attributes.
- The kit in `src/kit/` is vendored from spec-01 by `scripts/vendor.ts`. Never edit it; change `scripts/vendor/spec-01.json` and run `pnpm vendor`. `src/kit/VENDOR.md` lists what changed from upstream.
- Icons are Material Symbols Outlined, weight 300, optical size 24, drawn at 24 px. Add a name to `src/app/icons/icons.json` and run `pnpm icons`. A kit icon name needs an entry in the vendor file's `icon.map`.
- The intro's composer and messages in `src/vendor/prompt-kit/` are vendored the same way from `scripts/vendor/prompt-kit.json`, with `pnpm vendor --only prompt-kit`. GSAP and SplitText load lazily through `src/motion/gsap.ts`; `pnpm size` fails if GSAP reaches the first chunk.

## Seams

Parallel PRs add files instead of editing shared lists. Each collector validates its files at startup and in `src/app/parts.test.ts`.

- `src/app/toolbar/*.tsx` export `part: { slot: "start" | "end", order, Component, bar? }`, or `parts: [...]` for a file that holds several. `start` is the panel card's toolbar row before the toggle group (Record), `end` the group itself, one ui-sdk `Toolbar`. `bar: { side, order }` also puts the part in the sheet arrangement's top bar. Keys render `data-part="key"` on a kit toggle or button.
- `src/app/stage/*.tsx` export `part: { slot: "image" | "stage", order, Component }`.
- `src/app/keys/*.{ts,tsx}` export `part: { order, Component }`, where the component registers shortcuts and renders nothing.
- Parts read the view, the timeline, the player and the arrangement (layout class, pointer) through `useEditor()` in `src/app/context.ts`, and the playhead through `usePlayhead()`.
- `src/dev/actions/*.ts` export `action: { group, title, run }`, a button at the top of that group's folder in the pane.
- `src/settings/rows/<area>.ts` hold each area's decision rows with their defaults; `src/settings/registry.ts` lists the area files and fails at startup if a key is in two. `defaults.json` holds only Leo's saved values, which override the row defaults; "Save as defaults" and `pnpm settings:import` write it.
- `src/settings/wired/*.ts` export `wired: SettingKey[]`. A PR makes a row live in the pane by listing it here, never by editing another PR's rows side by side.

## Rules

- `content/keyword-taxonomy.json` is the source of truth for all future image-analysis runs across Nano Banana, GPT Image and Krea. It mirrors Leo’s edited spreadsheet, with one category per target. Run the whole taxonomy on every still, keep the reviewed evidence for prior runs, and never use RAM++ vocabulary or proposal counts as substitutes for the curated labels and reviewed boxes.
- Keep model display labels in the registry or view controls. Never render a model badge in the Data display; optional legacy `M_Tag` is not a display field. Compact/mobile Tags uses one full-height current-frame tag list (no scope tabs, chart, category controls or invisible line filters). When BBOX is enabled, its visible Tags page temporarily reveals boxes without modifying the manual switch; leaving Tags or closing the sheet releases that override. Desktop split mode still uses only the manual switch. Use Nano Banana, GPT Image and Krea in the UI and docs. Preserve existing stable model IDs and view paths. Add only real source views to the registry when their images are supplied.
- `src/model` and `src/settings` run in Node too (the dev server, scripts, Playwright), so they import each other by relative path with the `.ts` extension, never through `@/`.
- The film strip, the reel, their motion and the stack-grid outro live in `src/demo/`, served at `/demo/`, `/demo/reel/` and `/demo/outro/` on dev and preview builds with their own rows in `src/demo/settings.ts`. Nothing outside `src/demo/` imports it; `src/demo/boundary.test.ts` fails otherwise.
- `src/dev/flag.ts` is the only developer mode file in the first chunk. Everything else in `src/dev` loads lazily behind `?devmode=true`; `pnpm size` and `@devmode` fail otherwise.
- The production build (Workers Builds of `main`, or `HKM_PRODUCTION=1`) supports the editor’s lazy developer key, Stats.js, Tweakpane and local drafts via `?devmode=true`. No dev code or saved settings load on the normal visitor path. `__HK_DEVMODE__` remains false on production only for standalone dev authoring/demo routes, and repository writes stay local-dev-only. Treat the URL flag as a presentation feature, not authentication.
- Data fields use short entity prefixes, as in `V_Rounds`, `F_Prompt`, `N_At` and `S_Conf`.
- Switches over unions end in `unreachable(x)` from `src/model/unreachable.ts`.
- Specs come first. Expected values come from the requirements, the registry or the manifest, not from the code under test.
- The root URL opens on the intro. `?intro=skip` opens the editor as if "Skip intro" were pressed at once; the `open` fixture adds it, `openIntro` doesn't, and `settings(values, { intro: true })` keeps the intro.

## Three-model source import

- The 2026-12-23 source expansion includes 365 Nano Banana rounds (preserving the prior 1–50), 177 GPT Image rounds (A-000 becomes R01), and 365 Krea rounds. Per-view `import.json` records immutable source hashes and Drive links. Restore any absent masters with `analysis/import_drive_archives.py`. Do not overwrite, re-order or silently recompress original masters.
- All 12 metrics, including LPIPS, CLIP-IQA and the exact-baseline-validated db2 noise estimate, cover all 907 masters. Curated keyword review remains pending. Run the full canonical taxonomy with the locked DINO worker, validate optional tile targets on fresh references, and keep Muse suggestions separate from the two independent blind review passes. The legacy R01–50 boxes apply only to their original frames until a complete reviewed replacement. Use `V_ReviewedRounds` and `V_AnalysisPending` to distinguish unreviewed observations from zeros. Never aggregate incomplete runs.

## VCR display
- The stage-only VCR overlay uses regular, source-switching and sustained-arrow profiles. The source transition has priority. Keep the old picture visible during cold network/decode waits, warm only a bounded set of first posters, then attack after decode; the decoded incoming poster can release the effect while the renderer finishes behind it. Guard stale requests and bound failure waits. Single arrow taps do not trigger the effect. The source switch uses an outgoing/incoming pixel buffer with continuous two-copy vertical roll and a real crossfade, never a blank canvas or hard replacement. Source-specific boxes fade temporarily during the mixed image; they return once the live image is revealed. Preserve bbox/loupe alignment and original media.
- All parameters (including the master switch, per-state booleans, roll period, tracking/noise strength, tape age, snow, blur, and timing/curve) are wired under **VCR display** in devmode Tweakpane. Reduced motion suppresses roll and wobble and limits snow. Port the reference Pen’s canvas snow and tracking dot tails rather than substituting unrelated noise textures; retain THIRD_PARTY_LICENSES.md.

## Public Notes and BBOX (2026-12-25)
- Notes is visible by default. Keep the existing per-source notes and show new notes only once supplied.
- The BBOX key, shortcut and stage overlay are developer opt-in via `?devmode=true` and `bbox.enabled`. The compact Tags page only requests boxes when that setting is enabled. Revisit public BBOX in [January 2027](planning/bbox-2027-01.md).

## Fixed display and transport (2026-12-23)
- The physical stage and editor sizing use a fixed 3:4 aspect regardless of model. Keep native image dimensions and annotations unchanged. The shared stageCover transform center-crops image pixels uniformly and maps native boxes/loupe positions into the screen, including touch zoom and DOM fallback. Do not use source aspect to resize the hardware on model changes.
- The primary triangle/square Play/Stop key is enabled by default and invokes the very same togglePlay action as Space (stop pauses without rewinding). Desktop: left edge of the panel toolbar, separated from Loupe, Bbox and About. Compact sheet: left of Bbox and About; never show a loupe key there. All four rectangular transport/view keys use the kit’s adaptive squircle corner scale in both arrangements. Page-wheel arrows stay truly circular.

## Current work title

The public artwork and instrument are **Deepfry Hermeneutics** (hardware lettering: DEEPFRY HERMENEUTICS). Use this name in future UI, metadata, and documentation. The npm package, GitHub repo and Workers `workers.dev` name are `deepfry-hermeneutics` (production: `https://deepfry-hermeneutics.shuffleo.workers.dev`). Keep original image prompts, dataset IDs, persisted browser keys, and historical plan names unchanged for reproducibility and compatibility. The favicon is a black circle. Production developer mode is available with ?devmode=true.
