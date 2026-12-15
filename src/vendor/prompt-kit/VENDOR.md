# prompt-kit

Vendored by `scripts/vendor.ts` from [https://github.com/ibelick/prompt-kit](https://github.com/ibelick/prompt-kit/tree/5a9496635cc0e1bf7679fe2a9e35d9b36b99c08a) at `5a9496635cc0e1bf7679fe2a9e35d9b36b99c08a`, under its MIT license (`LICENSE`, upstream's `LICENCE.md`).
Do not edit these files. Change `scripts/vendor/prompt-kit.json` and run `pnpm vendor --only prompt-kit`.

## Files

| Upstream | Here |
|---|---|
| `components/prompt-kit/prompt-input.tsx` | `prompt-input.tsx` |
| `components/prompt-kit/message.tsx` | `message.tsx` |
| `components/prompt-kit/thinking-bar.tsx` | `thinking-bar.tsx` |
| `components/prompt-kit/text-shimmer.tsx` | `text-shimmer.tsx` |

## Changes from upstream

- Imports from `@/lib/utils` point at `@/vendor/cn`, which is clsx alone, so no part is given two classes for one property.
- `prompt-input.tsx`
  - Leaves out the Next.js `"use client"` directive, which Vite drops with a warning.
  - Leaves out shadcn's Textarea and Tooltip imports: the composer is a display that types itself, not a field.
  - Leaves out `useLayoutEffect`, which only the textarea's autosize used.
  - Leaves out `usePromptInput` and `useContext`, which only the textarea read.
  - `PromptInput` renders without the `TooltipProvider` around it.
  - `PromptInputTextarea` is a `div` with the textarea's classes; its value, autosize and Enter handling go.
  - `PromptInputAction` is a `relative` wrapper in place of a Tooltip, holding a control and whatever sits behind it.
- `message.tsx`
  - Leaves out `MessageAvatar` and its Avatar import: the thread has no avatars.
  - Leaves out `MessageAction` and its Tooltip import.
  - `MessageContent` renders plain text only, so the Markdown renderer and its dependencies stay out.
  - Exports what is left: `Message`, `MessageContent` and `MessageActions`.
- `thinking-bar.tsx`
  - Leaves out the Next.js `"use client"` directive, which Vite drops with a warning.
  - Imports `TextShimmer` from its file beside it.
  - Leaves out lucide's `ChevronRight` and the `onClick` button it marks: the thread's thinking state is a label, not a control.
  - Takes `shimmer`, passed on to `TextShimmer`, in place of `onClick`, so the label can run static and take the thread's timing.
- `text-shimmer.tsx`
  - Leaves out the Next.js `"use client"` directive, which Vite drops with a warning.
