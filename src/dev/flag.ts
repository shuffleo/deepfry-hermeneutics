// Runtime feature flag: the editor can be tuned even on a production build.
// It is not an authorization boundary; production changes are local drafts.
export function devFlag(search: string, enabled = true): boolean {
  return enabled && new URLSearchParams(search).get("devmode") === "true"
}

export type DevPage = "contact-sheet" | "analysis"

// Dev and preview builds serve /dev/contact-sheet/ and /dev/analysis/; production builds leave them out.
export function devPage(pathname: string, enabled = __HK_DEVMODE__): DevPage | null {
  if (!enabled) return null
  const m = /^\/dev\/(contact-sheet|analysis)\/?$/.exec(pathname)
  return m ? (m[1] as DevPage) : null
}
