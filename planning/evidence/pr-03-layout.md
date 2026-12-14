# pr-03 layout: live and perf evidence

Measured on a 4-core, 15 GB Linux VM against `pnpm preview` with Playwright 1.66.0. iPhone and iPad rows use WebKit with the device profiles; desktop rows use Chromium with a fine pointer.

## Arrangement per device

Sizes are CSS px. Display is the kit's bezel; image is the canvas inside it.

| Device | Layout | Timeline | Display | Image | Inspector | Timeline region | Transport |
| --- | --- | --- | --- | --- | --- | --- | --- |
| iPhone 16, 393 × 659 | phone | reel | 222 × 290 | 200 × 268 | 393 × 185 | 393 × 88 | 393 × 52 |
| iPhone 16 landscape, 734 × 343 | short | reel | 159 × 205 | 137 × 183 | 280 × 265 | 734 × 72 | 418 × 60 |
| iPad Pro 11, 834 × 1194 | tablet | reel | 506 × 670 | 484 × 648 | 280 × 994 | 802 × 120 | 506 × 60 |
| iPad Pro 11 landscape, 1194 × 834 | tablet | reel | 434 × 574 | 412 × 552 | 358 × 634 | 1162 × 120 | 543 × 60 |
| Desktop 1024 × 768 | desktop | strip | 421 × 556 | 399 × 534 | 307 × 616 | 992 × 72 | 537 × 60 |
| Desktop 1440 × 900 | desktop | strip | 519 × 688 | 497 × 666 | 420 × 748 | 1408 × 72 | 537 × 60 |
| Desktop 1920 × 1080 | desktop | strip | 654 × 868 | 632 × 846 | 420 × 928 | 1888 × 72 | 654 × 60 |
| Desktop 1440 × 900, dev pane open | desktop | strip | 519 × 688 | 497 × 666 | 312 × 748 | 1008 × 72 | 537 × 60 |

Every image is 896:1200 within a pixel. With the dev pane open the inspector gives up 108 px and the stage keeps its size, as the plan's tablet and desktop details ask. `e2e/layout.spec.ts` asserts these arrangements, at each profile and landscape and at 1024 × 768 and 1920 × 1080, in both media modes; it attaches a screenshot per run.

## Editor CSS

`pnpm size` now sums the gzip of every stylesheet the editor's static import closure pulls in and fails above 60 KB.

| | Gzip |
| --- | --- |
| Full spec-01 skin with base64 textures (before) | 147.8 KB |
| Skin without nine unused part files, textures as PNG files (after) | 34.4 KB (2.3 KB app shell, 32.1 KB editor chunk) |

The nine files left out style kit parts the editor never renders: dash, side tabs, wheel, accordion, dials, d-pad, navbar, slide switch and menu. To check nothing else moved, a script read `getComputedStyle` for every element and pseudo-element under the editor with the full skin and with the subset, in seven scenes: phone, phone with the list drawer open, short, tablet portrait, desktop, desktop with the dev pane open, and the video view. All seven had zero differences. Two files stay although nothing renders them by name: `date-setter.css` defines `--lcd-key`, which the LCD reads, and `item-list.css` holds the icon trigger rule the kit's drawer uses.

## Layout shift

`PW_TAGS=@perf pnpm exec playwright test e2e/layout.spec.ts --project "touch-throttled:*"` runs Chromium with 4× CPU throttling and a 10 Mbps, 100 ms network. A `layout-shift` observer reads 0 with no sources while the editor loads, and 0 again after the viewport turns from 393 × 659 to 734 × 343, in both the image and the video project.

## The dev pane on an iPad

An open side pane takes 400 px, which narrows an 834 px iPad to 434 px, below `layout.phoneMaxW`, so the editor takes the phone layout and the developer mode key moves to the top bar. Moving the key remounted the pane, which reopened from `dev.paneOpen` and flipped the layout back on every hide, until the browser logged "ResizeObserver loop completed with undelivered notifications". The pane now keeps its open state across remounts; `e2e/devmode.spec.ts` covers it on the iPad projects.

## Web Interface Guidelines review

Read-only review of the PR diff against the pinned guidelines in `web-design-guidelines/references/command.md`.

- `src/app/TopBar.tsx:11`: brand name lacked `translate="no"`. Fixed.
- `src/app/timeline/Tiles.tsx:10`: tiles have no `width`/`height` attributes and load eagerly. Kept: CSS sizes them in both modes before any image arrives (the shift test reads 0), and the whole thumb tier is 0.92 MB, inside pr-02's 1.5 MB budget, so the reel never shows a blank tile.
- `src/styles/layout.css:5`: `overscroll-behavior: none` on `html` for every pointer, not only fine ones. Kept: Leo's spec.
- `src/styles/layout.css`: no `touch-action: manipulation`. Left for the zoom PR, where ZM7 sets `touch-action` on every region.
- `src/app/Editor.tsx:58`: no skip link to `main`. Kept: the plan's tab order starts at About, and at most two keys come before the transport.
- `src/app/inspector/panels.tsx:4`: labels in sentence case rather than title case. Kept: override #8.
- Everything else passes: icon keys carry `aria-label` and their icons `aria-hidden`, focus rings use `:focus-visible` (the reel via `:has(:focus-visible)`), drawers and lists contain overscroll, safe-area insets pad the root, theme color matches the page, no `transition: all`.
