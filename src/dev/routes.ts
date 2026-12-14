// Endpoints that vite-plugins/dev-write.ts serves under `pnpm dev` only.
export const DEV_ROUTES = {
  settingsDefaults: "/__dev/settings-defaults",
  // GET ?view= for the committed findings and labels; POST { view, notes } or { view, statLabels } to save them.
  annotations: "/__dev/annotations",
  notes: "/__dev/notes",
  labels: "/__dev/labels",
} as const

export type SaveReply = { ok: true; changes: string[]; path?: string } | { ok: false; errors: string[] }
