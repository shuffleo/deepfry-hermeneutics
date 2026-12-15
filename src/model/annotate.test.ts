import { describe, expect, it } from "vitest"
import { formatAnchor, parseAnchor } from "./anchor.ts"
import {
  bodyOf,
  captureArea,
  contentHash,
  diffLabels,
  diffNotes,
  draftKey,
  editText,
  fieldKey,
  labelId,
  nextNoteId,
  oneLine,
  removeNote,
  runFirst,
  saveNote,
  stampAt,
} from "./annotate.ts"
import { fixtureRun } from "./fixtures.ts"
import { buildTimeline, msOf } from "./timeline.ts"
import { ms, round, type Note, type StatLabel } from "./types.ts"

const tl = buildTimeline(50, 1000)
const note = (id: string, at: string, body = `Body of ${id}`): Note => ({ N_Id: id, N_At: parseAnchor(at), N_Kind: "shown", N_Body: body })
const label = (id: string, name = id): StatLabel => ({ L_Id: id, L_Name: name, L_Kind: "count", L_Src: "hand", L_Prompt: name.toLowerCase(), L_Color: "#123456" })

describe("stampAt", () => {
  it("stamps R07 on a frame", () => {
    expect(formatAnchor(stampAt(tl, msOf(tl, parseAnchor("R07"))))).toBe("R07")
  })

  it("stamps R07+0.50 halfway to the next frame", () => {
    expect(stampAt(tl, ms(6500))).toEqual({ round: round(7), pos: 0.5 })
    expect(formatAnchor(stampAt(tl, ms(6500)))).toBe("R07+0.50")
  })

  it("keeps hundredths, as the file writes them, so the stamp reads back unchanged", () => {
    const a = stampAt(tl, ms(6537.9))
    expect(a).toEqual({ round: round(7), pos: 0.53 })
    expect(parseAnchor(formatAnchor(a))).toEqual(a)
  })

  it("stamps a playhead a hair past a frame on the frame", () => {
    expect(stampAt(tl, ms(6004))).toEqual({ round: round(7), pos: 0 })
  })

  it("stamps the last frame at the end", () => {
    expect(stampAt(tl, tl.total)).toEqual({ round: round(50), pos: 0 })
  })
})

describe("the one-line field", () => {
  it("refuses a line break, typed or pasted", () => {
    expect(oneLine("first\nsecond")).toBe("first second")
    expect(oneLine("a\r\n\r\nb\u2028c")).toBe("a b c")
    expect(oneLine("no break")).toBe("no break")
  })

  it("saves on Enter and Shift+Enter alike, adding no paragraph", () => {
    expect(fieldKey("record", { key: "Enter", shiftKey: false })).toBe("save")
    expect(fieldKey("record", { key: "Enter", shiftKey: true })).toBe("save")
    expect(fieldKey("record", { key: "Escape", shiftKey: false })).toBe("cancel")
  })
})

describe("editing in place", () => {
  it("adds a paragraph on Shift+Enter only when editing", () => {
    expect(fieldKey("edit", { key: "Enter", shiftKey: true })).toBe("paragraph")
    expect(fieldKey("edit", { key: "Enter", shiftKey: false })).toBe("save")
    expect(fieldKey("edit", { key: "Escape", shiftKey: false })).toBe("cancel")
    expect(fieldKey("edit", { key: "a", shiftKey: true })).toBeNull()
  })

  it("leaves Enter to an input method that is still composing", () => {
    expect(fieldKey("record", { key: "Enter", shiftKey: false, isComposing: true })).toBeNull()
    expect(fieldKey("edit", { key: "Enter", shiftKey: true, isComposing: true })).toBeNull()
  })

  it("keeps a finding's paragraphs through an edit", () => {
    const body = "First paragraph.\n\nSecond paragraph."
    expect(editText(body)).toBe("First paragraph.\nSecond paragraph.")
    expect(bodyOf(editText(body), "edit")).toBe(body)
  })

  it("writes paragraphs separated by a blank line, dropping empty ones and trimming each", () => {
    expect(bodyOf("  one \n\n\n two  \n", "edit")).toBe("one\n\ntwo")
    expect(bodyOf("one\ntwo", "record")).toBe("one two")
    expect(bodyOf(" \n ", "edit")).toBe("")
  })
})

describe("saving findings", () => {
  const notes = [note("n001", "R01"), note("n002", "R06"), note("n003", "R11")]

  it("numbers a new finding after the highest id", () => {
    expect(nextNoteId(notes)).toBe("n004")
    expect(nextNoteId([note("n009", "R01"), note("x", "R02")])).toBe("n010")
    expect(nextNoteId([])).toBe("n001")
    expect(nextNoteId([note("n999", "R01")])).toBe("n1000")
  })

  it("keeps the list sorted by anchor, a new finding after the others on its anchor", () => {
    const next = saveNote(notes, note("n004", "R06"))
    expect(next.map((n) => n.N_Id)).toEqual(["n001", "n002", "n004", "n003"])
    const moved = saveNote(next, note("n001", "R07+0.50"))
    expect(moved.map((n) => n.N_Id)).toEqual(["n002", "n004", "n001", "n003"])
  })

  it("replaces a finding in place and leaves the others alone", () => {
    const next = saveNote(notes, note("n002", "R06", "Changed"))
    expect(next.find((n) => n.N_Id === "n002")!.N_Body).toBe("Changed")
    expect(next[0]).toBe(notes[0])
    expect(notes[1]!.N_Body).toBe("Body of n002")
  })

  it("deletes by id", () => {
    expect(removeNote(notes, "n002").map((n) => n.N_Id)).toEqual(["n001", "n003"])
  })

  it("lists added, changed and removed findings", () => {
    const after = removeNote(saveNote(saveNote(notes, note("n004", "R20")), note("n001", "R01", "Edited")), "n003")
    expect(diffNotes(notes, after)).toEqual({ added: ["n004"], changed: ["n001"], removed: ["n003"] })
    expect(diffNotes(notes, notes)).toEqual({ added: [], changed: [], removed: [] })
  })

  it("counts an area change as a change", () => {
    const after = saveNote(notes, { ...notes[0]!, N_Area: { x: 0.5, y: 0.5, r: 0.1, zoom: 2 } })
    expect(diffNotes(notes, after).changed).toEqual(["n001"])
  })
})

describe("captureArea", () => {
  const cfg = { zoomMax: 8 }

  it("keeps the loupe's spot in frame units, rounded to what the file needs", () => {
    expect(captureArea({ x: 0.123456, y: 0.654321, r: 0.1666666, zoom: 2.4567 }, cfg)).toEqual({ x: 0.1235, y: 0.6543, r: 0.1667, zoom: 2.46 })
  })

  it("is the share of the frame under a click, whatever size the frame is drawn at", () => {
    const at = (px: number, py: number, w: number, h: number) => captureArea({ x: px / w, y: py / h, r: 0.15, zoom: 2 }, cfg)
    expect(at(245, 324.5, 490, 649)).toEqual(at(116, 153.6, 232, 307.2))
    expect(at(245, 324.5, 490, 649)).toMatchObject({ x: 0.5, y: 0.5 })
  })

  it("holds the area inside what the parser accepts", () => {
    expect(captureArea({ x: -0.2, y: 1.4, r: 0.9, zoom: 20 }, cfg)).toEqual({ x: 0, y: 1, r: 0.5, zoom: 8 })
    expect(captureArea({ x: 0.5, y: 0.5, r: 0.00001, zoom: 0.5 }, cfg)).toEqual({ x: 0.5, y: 0.5, r: 0.0001, zoom: 1 })
  })
})

describe("labelId", () => {
  it("takes a new label's id from its name", () => {
    expect(labelId("Red taxi", [])).toBe("red-taxi")
    expect(labelId("  Neon 招牌 sign!  ", [])).toBe("neon-sign")
    expect(labelId("Café façade", [])).toBe("cafe-facade")
  })

  it("never clashes with a label already there, a tag's included", () => {
    const labels = [label("red-taxi"), label("red-taxi-2"), label("tag:minibus")]
    expect(labelId("Red taxi", labels)).toBe("red-taxi-3")
    expect(labelId("minibus", labels)).toBe("minibus")
    expect(labelId("tag:minibus", labels)).toBe("tag-minibus")
  })

  it("names a label written only in Chinese characters", () => {
    expect(labelId("舞獅", [])).toBe("label")
    expect(labelId("舞獅", [label("label")])).toBe("label-2")
  })

  it("gives an id the parser accepts", () => {
    for (const name of ["Red taxi", "舞獅", "--x--", "9 dragons", "A_B"]) expect(labelId(name, [])).toMatch(/^[a-z0-9][a-z0-9-]*$/)
  })

  it("lists added, changed and removed labels", () => {
    const before = [label("a"), label("b"), label("c")]
    const after = [{ ...label("a"), L_Prompt: "other" }, label("c"), label("d")]
    expect(diffLabels(before, after)).toEqual({ added: ["d"], changed: ["a"], removed: ["b"] })
  })
})

// The build refuses a count label missing from the run's D_Prompts or whose L_Prompt has changed since
// (analysis/ground/README.md), and the site's boxes are the review of that run.
describe("runFirst", () => {
  const committed = [label("neon", "Neon sign"), label("taxi", "Red taxi")]
  const run = { ...fixtureRun, D_Prompts: { neon: "neon sign", taxi: "red taxi" } }

  it("lets a name or a color through", () => {
    expect(runFirst(run, committed, [{ ...committed[0]!, L_Name: "Neon 招牌", L_Color: "#000000" }, committed[1]!])).toEqual([])
  })

  it("holds back a new label, a new phrase and a deletion, each naming its label", () => {
    const added = runFirst(run, committed, [...committed, label("minibus", "Minibus")])
    expect(added).toHaveLength(1)
    expect(added[0]).toMatch(/"minibus".*pnpm analysis:ground/)
    const phrased = runFirst(run, committed, [{ ...committed[0]!, L_Prompt: "neon light" }, committed[1]!])
    expect(phrased).toHaveLength(1)
    expect(phrased[0]).toMatch(/neon.*"neon sign".*"neon light".*pnpm analysis:ground/)
    const deleted = runFirst(run, committed, [committed[0]!])
    expect(deleted).toHaveLength(1)
    expect(deleted[0]).toMatch(/"taxi"/)
  })

  it("reports only what the change adds, not what the committed files already had", () => {
    const unrun = { ...run, D_Prompts: { neon: "neon sign" } }
    expect(runFirst(unrun, committed, [{ ...committed[0]!, L_Color: "#000000" }, committed[1]!])).toEqual([])
  })
})

describe("the draft key", () => {
  const files = { noteKinds: [{ K_Id: "shown", K_Label: "Shown", K_Color: "#30a46c" }], notes: [note("n001", "R01")], statLabels: [label("a")] }

  it("is stable for the same committed files", () => {
    expect(contentHash(files)).toBe(contentHash(structuredClone(files)))
    expect(contentHash(files)).toMatch(/^[0-9a-f]{8}$/)
  })

  it("changes when the committed findings or labels change", () => {
    const base = draftKey("hk.nano-banana-pro", contentHash(files))
    expect(draftKey("hk.nano-banana-pro", contentHash({ ...files, notes: [note("n001", "R01", "Edited")] }))).not.toBe(base)
    expect(draftKey("hk.nano-banana-pro", contentHash({ ...files, statLabels: [label("a"), label("b")] }))).not.toBe(base)
    expect(draftKey("hk.other", contentHash(files))).not.toBe(base)
    expect(base).toBe(`hk-maxxing:draft:hk.nano-banana-pro:${contentHash(files)}`)
  })
})
