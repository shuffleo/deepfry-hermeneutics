// DV9: in the production build `enabled` is false, so ?devmode=true does nothing there.
export function devFlag(search: string, enabled = __HK_DEVMODE__): boolean {
  return enabled && new URLSearchParams(search).get("devmode") === "true"
}

export type DevPage = "contact-sheet" | "analysis"

// Dev and preview builds serve /dev/contact-sheet/ and /dev/analysis/; production builds leave them out.
export function devPage(pathname: string, enabled = __HK_DEVMODE__): DevPage | null {
  if (!enabled) return null
  const m = /^\/dev\/(contact-sheet|analysis)\/?$/.exec(pathname)
  return m ? (m[1] as DevPage) : null
}
