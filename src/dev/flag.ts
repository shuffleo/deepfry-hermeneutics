export function devFlag(search: string): boolean {
  return new URLSearchParams(search).get("devmode") === "true"
}
