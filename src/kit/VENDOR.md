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

## Changes from upstream

- Imports from `@/registry/hardware/` point at `@/kit/`.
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
- `ui/hardware/hardware-accordion.css`
- `ui/hardware/hardware-bar-graph.css`
- `ui/hardware/hardware-dash.css`
- `ui/hardware/hardware-date-setter.css`
- `ui/hardware/hardware-dials.css`
- `ui/hardware/hardware-display.css`
- `ui/hardware/hardware-dpad.css`
- `ui/hardware/hardware-extra.css`
- `ui/hardware/hardware-field.css`
- `ui/hardware/hardware-item-list.css`
- `ui/hardware/hardware-lcd.css`
- `ui/hardware/hardware-menu.css`
- `ui/hardware/hardware-more.css`
- `ui/hardware/hardware-navbar.css`
- `ui/hardware/hardware-objects.css`
- `ui/hardware/hardware-page-wheel.css`
- `ui/hardware/hardware-rocker.css`
- `ui/hardware/hardware-roles.css`
- `ui/hardware/hardware-screens.css`
- `ui/hardware/hardware-side-tabs.css`
- `ui/hardware/hardware-slide-switch.css`
- `ui/hardware/hardware-tabs.css`
- `ui/hardware/hardware-textures.css`
- `ui/hardware/hardware-touch.css`
- `ui/hardware/hardware-wheel.css`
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
