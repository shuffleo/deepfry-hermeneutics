# spec-01

Vendored by `scripts/vendor.ts` from [https://github.com/shuding/spec-01](https://github.com/shuding/spec-01/tree/b8f91b6646d9280d9de8e0f5b2c6453cb4f237cb) at `b8f91b6646d9280d9de8e0f5b2c6453cb4f237cb`, under its MIT license (`LICENSE`).
Do not edit these files. Change `scripts/vendor/spec-01.json` and run `pnpm vendor`.

## Items

- `hardware`
- `button`
- `button-group`
- `toolbar`
- `display`
- `lcd`
- `tabs`
- `bar-graph`
- `page-wheel`
- `slider`
- `drawer`
- `dialog`
- `tooltip`
- `scroll-area`
- `hover-card`
- `slide-switch`
- `combobox`

## Changes from upstream

- Imports from `@/registry/hardware/` point at `@/kit/`.
- `ui/hardware/skin.css` leaves out `hardware-dash.css`, `hardware-side-tabs.css`, `hardware-wheel.css`, `hardware-accordion.css`, `hardware-dials.css`, `hardware-dpad.css`, `hardware-navbar.css`, `hardware-menu.css`, which style kit pieces this app does not render; they are not vendored. A component whose skin file is left out renders unstyled, so take it off `skin.drop` before using it.
- `lib/sound.ts`: A popup sounds as it opens only when the user's own press or key came in the last 1.5 s, the window the kit already gives a press. One the page opens by itself, like the settings drawer a phone restores at load, stays silent and makes no `AudioContext`.
- `ui/page-wheel.tsx`: The drum ticks only on a turn the user makes (a drag, a flick, a scroll, a key or a tap on it). A page change from outside, such as playback or a seek, turns it silently, so playback never calls `navigator.vibrate` or plays the kit's tick. Fit the cylinder to the phone drum while sharing its geometry with pointer input and preserving the desktop dimensions.
- `ui/slide-switch.tsx`: Commit a model change when the lever is released, so dragging over an intermediate model does not navigate away.
- `ui/combobox.tsx`: Keep the upstream combobox and screen styling while allowing controlled values and disabled city options.
- `ui/hardware/hardware-textures.css` points at PNG files in `ui/hardware/textures/` in place of base64 data URIs, so the tiles load as images instead of weighing on the CSS.
- `ui/icon.tsx` is generated: it draws Material Symbols Outlined (weight 300, optical size 24) at 24 px in place of Carbon, and throws on a name it does not map.
- The skin's `@import url("https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@200;300;400;500&display=block")` is replaced by `fonts.css`, the self-hosted Spec Mono faces from upstream's `index.html`, imported from `ui/hardware.tsx`. Spec Mono is upstream's subset of IBM Plex Mono, renamed because the OFL reserves "Plex"; its license is `public/fonts/OFL-SpecMono.txt`.

## Icon map

| Kit name | Material Symbol |
|---|---|
| `prev` | `chevron_left` |
| `next` | `chevron_right` |
| `chevron-down` | `expand_more` |
| `info` | `info` |
| `close` | `close` |
| `plus` | `add` |
| `minus` | `remove` |
| `more` | `more_horiz` |
| `check` | `check` |
| `filter` | `filter_list` |
| `erase` | `ink_eraser` |

## Files

- `ui/hardware.tsx`
- `ui/hardware/hardware-bar-graph.css`
- `ui/hardware/hardware-date-setter.css`
- `ui/hardware/hardware-display.css`
- `ui/hardware/hardware-extra.css`
- `ui/hardware/hardware-field.css`
- `ui/hardware/hardware-item-list.css`
- `ui/hardware/hardware-lcd.css`
- `ui/hardware/hardware-more.css`
- `ui/hardware/hardware-objects.css`
- `ui/hardware/hardware-page-wheel.css`
- `ui/hardware/hardware-rocker.css`
- `ui/hardware/hardware-roles.css`
- `ui/hardware/hardware-screens.css`
- `ui/hardware/hardware-slide-switch.css`
- `ui/hardware/hardware-tabs.css`
- `ui/hardware/hardware-textures.css`
- `ui/hardware/hardware-touch.css`
- `ui/hardware/hardware.css`
- `ui/hardware/layout.css`
- `ui/hardware/skin.css`
- `ui/hardware/tokens.css`
- `lib/block-caret.ts`
- `lib/chosen-item.ts`
- `lib/haptics.ts`
- `lib/input-modality.ts`
- `lib/install.ts`
- `lib/safari-tabbing.ts`
- `lib/sound.ts`
- `ui/button.tsx`
- `ui/button-group.tsx`
- `ui/toolbar.tsx`
- `ui/display.tsx`
- `ui/lcd.tsx`
- `ui/tabs.tsx`
- `ui/bar-graph.tsx`
- `ui/page-wheel.tsx`
- `ui/slider.tsx`
- `ui/drawer.tsx`
- `ui/dialog.tsx`
- `ui/tooltip.tsx`
- `ui/scroll-area.tsx`
- `ui/hover-card.tsx`
- `ui/slide-switch.tsx`
- `ui/combobox.tsx`
- `ui/hardware/textures/grain.png`
- `ui/hardware/textures/matte.png`
- `ui/hardware/textures/brushed.png`
- `ui/hardware/textures/speckle.png`
- `ui/hardware/textures/paper.png`
- `ui/icon.tsx`
- `fonts.css`

## Fonts in `public/fonts`

- `spec-mono-200-core.woff2`
- `spec-mono-200-ext.woff2`
- `spec-mono-300-core.woff2`
- `spec-mono-300-ext.woff2`
- `spec-mono-400-core.woff2`
- `spec-mono-400-ext.woff2`
- `spec-mono-500-core.woff2`
- `spec-mono-500-ext.woff2`
