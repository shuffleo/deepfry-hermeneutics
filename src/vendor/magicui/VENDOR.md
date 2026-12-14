# magicui

Vendored by `scripts/vendor.ts` from [https://github.com/magicuidesign/magicui](https://github.com/magicuidesign/magicui/tree/56da040f33c58a697d7c39bff9ea1d5eb50646d3) at `56da040f33c58a697d7c39bff9ea1d5eb50646d3`, under its MIT license (`LICENSE`, upstream's `LICENSE.md`).
Do not edit these files. Change `scripts/vendor/magicui.json` and run `pnpm vendor --only magicui`.

## Files

| Upstream | Here |
|---|---|
| `apps/www/registry/magicui/progressive-blur.tsx` | `progressive-blur.tsx` |

## Changes from upstream

- Imports from `@/lib/utils` point at `@/vendor/cn`, which is clsx alone, so no part is given two classes for one property.
- `progressive-blur.tsx`
  - Leaves out the Next.js `"use client"` directive, which Vite drops with a warning.
