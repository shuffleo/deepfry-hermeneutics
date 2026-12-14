import type { ComponentType } from "react"

export type Keyed = { order: number; Component: ComponentType }
export type Part<S extends string> = Keyed & { slot: S }

// Collects parts from an eager import.meta.glob. Each file exports `part`, or `parts` for several keys that belong
// together, so PRs that run side by side add files instead of editing one list. A bad export fails loudly at
// startup and in the unit tests.
export function collectParts<S extends string>(modules: Record<string, unknown>, slots: readonly S[]): Part<S>[] {
  const parts = Object.entries(modules).flatMap(([file, mod]) =>
    readKeyed(file, mod).map((keyed) => {
      const part = keyed as Part<S>
      if (!slots.includes(part.slot)) throw new Error(`${file}: slot ${JSON.stringify(part.slot)} is not one of ${slots.join(", ")}`)
      return { file, part }
    }),
  )
  rejectClashes(parts.map(({ file, part }) => ({ file, at: `${part.slot} at order ${part.order}` })))
  return parts.map((p) => p.part).sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot) || a.order - b.order)
}

export function collectKeyed(modules: Record<string, unknown>): Keyed[] {
  const parts = Object.entries(modules).flatMap(([file, mod]) => readKeyed(file, mod).map((part) => ({ file, part })))
  rejectClashes(parts.map(({ file, part }) => ({ file, at: `order ${part.order}` })))
  return parts.map((p) => p.part).sort((a, b) => a.order - b.order)
}

export function inSlot<S extends string>(parts: readonly Part<S>[], slot: S): Part<S>[] {
  return parts.filter((p) => p.slot === slot)
}

function readKeyed(file: string, mod: unknown): (Keyed & { slot?: unknown })[] {
  const { part, parts } = (mod ?? {}) as { part?: unknown; parts?: unknown }
  const list = parts !== undefined ? parts : part !== undefined ? [part] : undefined
  if (!Array.isArray(list) || list.length === 0) throw new Error(`${file} does not export a part`)
  return list.map((item: unknown) => {
    const p = item as (Partial<Keyed> & { slot?: unknown }) | undefined
    if (!p || typeof p !== "object") throw new Error(`${file} does not export a part`)
    if (typeof p.order !== "number" || !Number.isFinite(p.order)) throw new Error(`${file}: order must be a number`)
    if (typeof p.Component !== "function" && typeof p.Component !== "object") throw new Error(`${file}: Component is missing`)
    return p as Keyed & { slot?: unknown }
  })
}

function rejectClashes(claims: { file: string; at: string }[]) {
  const seen = new Map<string, string>()
  for (const { file, at } of claims) {
    const other = seen.get(at)
    if (other) throw new Error(`${file} and ${other} both claim ${at}`)
    seen.set(at, file)
  }
}
