import { GROUPS, type Group } from "@/settings/spec"

// A button at the top of a group's folder in the pane.
export type PaneAction = { group: Group; title: string; run: () => void }

// One file per feature in ./actions, each exporting `action`, so PRs that run side by side add files instead of
// editing the pane.
export function collectActions(modules: Record<string, unknown>): PaneAction[] {
  return Object.entries(modules).map(([file, mod]) => {
    const action = (mod as { action?: Partial<PaneAction> } | undefined)?.action
    if (!action || typeof action.title !== "string" || typeof action.run !== "function") throw new Error(`${file} does not export an action`)
    if (!GROUPS.some((g) => g.title === action.group)) throw new Error(`${file} puts its action in ${JSON.stringify(action.group)}, which is not a group`)
    return action as PaneAction
  })
}

export const ACTIONS = collectActions(import.meta.glob("./actions/*.ts", { eager: true }))
