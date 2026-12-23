import { formatAnchor } from "./anchor.ts"
import type { DetectRun, Frame, FrameTags, Round, StatLabel } from "./types.ts"

// A pinned model as the run writes it: "repo@<40-character commit>", with ":file" for weights.
const PIN = /^([^@\s]+)@([0-9a-f]{40})(?::(\S+))?$/
const PINNED = ["D_Tagger", "D_TagCode", "D_TagTok", "D_Detector"] as const

type LockedModel = { repo: string; revision: string; weights?: string }
// analysis/ground/models.lock.json, the revisions run.py downloads.
export type ModelsLock = { tagger: LockedModel; tagCode: LockedModel; tagTokenizer: LockedModel; detector: LockedModel }

export function pinOf(text: string): { repo: string; revision: string; file?: string } | null {
  const m = PIN.exec(text)
  return m ? { repo: m[1]!, revision: m[2]!, ...(m[3] ? { file: m[3] } : {}) } : null
}

// The D_ pins a run from the lock file writes.
export function lockedRun(lock: ModelsLock): Pick<DetectRun, (typeof PINNED)[number]> {
  const pin = (m: LockedModel) => `${m.repo.replace(/^https:\/\/github\.com\//, "")}@${m.revision}${m.weights ? `:${m.weights}` : ""}`
  return { D_Tagger: pin(lock.tagger), D_TagCode: pin(lock.tagCode), D_TagTok: pin(lock.tagTokenizer), D_Detector: pin(lock.detector) }
}

export function checkRun(issues: string[], prefix: string, run: DetectRun, labels: readonly StatLabel[], lock?: ModelsLock) {
  for (const key of PINNED) {
    if (!pinOf(run[key])) issues.push(`${prefix}run.${key}: "${run[key]}" does not pin a 40-character commit hash`)
  }
  if (lock) {
    const want = lockedRun(lock)
    for (const key of PINNED) {
      if (run[key] !== want[key]) {
        issues.push(`${prefix}run.${key}: "${run[key]}" is not analysis/ground/models.lock.json's "${want[key]}"; run pnpm analysis:ground`)
      }
    }
  }
  const counts = labels.filter((l) => l.L_Kind === "count")
  const ids = new Set(counts.map((l) => l.L_Id))
  for (const id of Object.keys(run.D_Distract)) {
    if (!ids.has(id)) issues.push(`${prefix}run.D_Distract: "${id}" is not a count label`)
  }
  for (const id of Object.keys(run.D_Prompts)) {
    if (!ids.has(id)) issues.push(`${prefix}run.D_Prompts: "${id}" is not a count label`)
  }
  for (const l of counts) {
    const ran = run.D_Prompts[l.L_Id]
    if (ran === undefined) issues.push(`${prefix}run.D_Prompts: count label "${l.L_Id}" was not in the run; run pnpm analysis:ground`)
    else if (ran !== l.L_Prompt) {
      issues.push(`${prefix}run.D_Prompts.${l.L_Id}: the run boxed "${ran}", the label's L_Prompt is "${l.L_Prompt}"; run pnpm analysis:ground`)
    }
  }
}

// One row per frame in round order, each tag a label, each score in 0..1.
export function checkFrameTags(issues: string[], prefix: string, rounds: number, labels: readonly StatLabel[], frameTags: readonly FrameTags[]) {
  if (frameTags.length !== rounds) issues.push(`${prefix}frameTags: ${frameTags.length} rows for ${rounds} rounds`)
  const tags = new Set(labels.filter((l) => l.L_Kind === "tag").map((l) => l.L_Id))
  frameTags.forEach((e, i) => {
    const path = `${prefix}frameTags.${i}`
    const want = formatAnchor({ round: (i + 1) as Round, pos: 0 })
    if (formatAnchor(e.E_At) !== want) issues.push(`${path}.E_At: expected ${want}, found ${formatAnchor(e.E_At)}`)
    e.E_Tags.forEach((t, j) => {
      if (!tags.has(t.id)) issues.push(`${path}.E_Tags.${j}.id: "${t.id}" is not a tag label`)
      if (!(t.score >= 0 && t.score <= 1)) issues.push(`${path}.E_Tags.${j}.score: ${t.score} is outside 0..1`)
    })
  })
}

// A still that changed after the analysis ran fails here, so its tags and boxes never describe another picture.
export function checkHashes(issues: string[], frames: readonly Frame[], frameTags: readonly FrameTags[]) {
  frameTags.forEach((e, i) => {
    const frame = frames[e.E_At.round - 1]
    if (frame && frame.F_Hash !== e.E_Hash) {
      issues.push(`frameTags.${i}.E_Hash: ${formatAnchor(e.E_At)}'s still is not the one the analysis ran on; run pnpm analysis`)
    }
  })
}

// The frame's RAM++ tags, highest score first.
export function tagsAt(frameTags: readonly FrameTags[], at: Round): FrameTags["E_Tags"] {
  return frameTags.find((e) => e.E_At.round === at)?.E_Tags.toSorted((a, b) => b.score - a.score) ?? []
}

// BBOX's credit line, with both revisions shortened to 7 characters.
export function runCredit(run: DetectRun | null): string {
  if (!run) return "Tag analysis pending"
  const short = (text: string) => pinOf(text)?.revision.slice(0, 7) ?? "?"
  return `Tags by RAM++ ${short(run.D_Tagger)}, boxes by Grounding DINO base ${short(run.D_Detector)}`
}
