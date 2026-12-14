export function devFlag(search: string): boolean {
  return new URLSearchParams(search).get("devmode") === "true"
}

export type DevPage = "contact-sheet" | "analysis"

// Dev and preview builds serve /dev/contact-sheet/ and /dev/analysis/; production builds leave them out.
export function devPage(pathname: string, enabled = import.meta.env.VITE_HK_PRODUCTION !== "true"): DevPage | null {
  if (!enabled) return null
  const m = /^\/dev\/(contact-sheet|analysis)\/?$/.exec(pathname)
  return m ? (m[1] as DevPage) : null
}
