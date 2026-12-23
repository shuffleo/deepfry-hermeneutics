import { formatAnchor } from "../../src/model/anchor.ts"
import { parseManifest, parseRegistry, type ContentView, type ViewContent } from "../../src/model/schema"
import type { Frame, FrameTags, Note, Registry, StatEvent, Transition, ViewManifest } from "../../src/model/types"
import { ms, round } from "../../src/model/types"

// The length of the transition that leaves `from`: V_TMsAt for that frame, else V_TMs.
export function transitionMs(view: ContentView, from: number): number {
  return view.V_TMsAt?.[formatAnchor({ round: round(from), pos: 0 })] ?? view.V_TMs
}

type Texted<T, K extends keyof T> = Omit<T, K> & { [P in K]: string }
// A manifest as public/media/<key>/manifest.<hash>.json holds it: anchors as text like R07+0.50.
export type ManifestJson = Omit<ViewManifest, "notes" | "stats" | "frameTags"> & {
  notes: Texted<Note, "N_At">[]
  stats: Texted<StatEvent, "S_At">[]
  frameTags: Texted<FrameTags, "E_At">[]
}

// Checked with the app's own parseManifest before it is returned.
export function buildManifest(content: ViewContent, frames: Frame[]): ManifestJson {
  const { view } = content
  const prompts = new Map(content.frames.map((f) => [f.F_Round as number, f]))
  const transitions: Transition[] = []
  for (let from = 1; from < view.V_Rounds; from++) transitions.push({ T_From: round(from), T_Ms: ms(transitionMs(view, from)) })
  const json: ManifestJson = {
    view: {
      V_Key: view.V_Key,
      V_Place: view.V_Place,
      V_Model: view.V_Model,
      V_Label: view.V_Label,
      V_Rounds: view.V_Rounds,
      V_AspectW: view.V_AspectW,
      V_AspectH: view.V_AspectH,
      ...(view.V_AnalysisPending ? { V_AnalysisPending: true, V_ReviewedRounds: view.V_ReviewedRounds } : {}),
    },
    frames: frames.map((f) => {
      const c = prompts.get(f.F_Round)
      return { ...f, F_Prompt: c?.F_Prompt ?? f.F_Prompt, ...(c?.F_Alt ? { F_Alt: c.F_Alt } : {}) }
    }),
    transitions,
    noteKinds: content.noteKinds,
    notes: content.notes.map((n) => ({ ...n, N_At: formatAnchor(n.N_At) })),
    statLabels: content.statLabels,
    stats: content.stats.map((e) => ({ ...e, S_At: formatAnchor(e.S_At) })),
    measures: content.measures,
    metrics: content.metrics,
    frameTags: content.frameTags.map((e) => ({ ...e, E_At: formatAnchor(e.E_At) })),
    run: content.run,
  }
  parseManifest(json)
  return json
}

type RegistryInput = {
  places: Array<{ P_Id: string; P_Label: string; P_Order: number; P_Test?: boolean }>
  models: Array<{ M_Id: string; M_Label: string; M_Vendor: string; M_Order: number; M_Test?: boolean }>
}
type ViewEntry = { V_Key: string; V_Label: string; V_Manifest: string }

// Production views come first, so the app's default view (the first) is never a test view.
export function buildRegistry(content: RegistryInput, views: readonly ViewEntry[], opts: { production: boolean }): Registry {
  const testPlaces = new Set(content.places.filter((p) => p.P_Test).map((p) => p.P_Id))
  const testModels = new Set(content.models.filter((m) => m.M_Test).map((m) => m.M_Id))
  const isTest = (key: string) => {
    const [place, model] = key.split(".") as [string, string]
    return testPlaces.has(place) || testModels.has(model)
  }
  const keep = <T>(list: T[], test: (x: T) => boolean) => (opts.production ? list.filter((x) => !test(x)) : list)
  return parseRegistry({
    places: keep(content.places, (p) => !!p.P_Test)
      .toSorted((a, b) => a.P_Order - b.P_Order)
      .map(({ P_Test: _, ...p }) => p),
    models: keep(content.models, (m) => !!m.M_Test)
      .toSorted((a, b) => a.M_Order - b.M_Order)
      .map(({ M_Test: _, ...m }) => m),
    views: keep([...views], (x) => isTest(x.V_Key)).toSorted((a, b) => Number(isTest(a.V_Key)) - Number(isTest(b.V_Key)) || (content.models.find(m => m.M_Id === a.V_Key.split(".")[1])?.M_Order ?? 0) - (content.models.find(m => m.M_Id === b.V_Key.split(".")[1])?.M_Order ?? 0)),
  })
}
