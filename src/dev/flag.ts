export function devFlag(search: string): boolean {
  return new URLSearchParams(search).get("devmode") === "true"
}

export type DevPage = "contact-sheet"

// Dev and preview builds serve /dev/contact-sheet/; production builds leave it out.
export function devPage(pathname: string, enabled = import.meta.env.VITE_HK_PRODUCTION !== "true"): DevPage | null {
  if (!enabled) return null
  const m = /^\/dev\/(contact-sheet)\/?$/.exec(pathname)
  return m ? (m[1] as DevPage) : null
}
