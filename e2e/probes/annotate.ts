import { execFile, spawn, type ChildProcess } from "node:child_process"
import { cp, mkdtemp, readFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import type { Page } from "@playwright/test"
import { DEVMODE_KEY } from "../../src/settings/storage"
import { VIEW } from "../fixtures"

const ROOT = path.resolve(import.meta.dirname, "../..")
const CONTENT = path.join(ROOT, "content")

// Record, the open finding and the pane's findings section, by what Leo reads on screen.
export function annotate(page: Page) {
  const pane = page.locator("aside[data-dev='pane']")
  return {
    // The key itself; the pane has a folder of the same name.
    devKey: page.getByRole("button", { name: /^(Dev — )?Developer mode$/ }).and(page.locator("[aria-pressed]")),
    record: page.getByRole("button", { name: "Record a finding" }),
    entrance: page.locator('[data-part="entrance"]:has([data-part="record"])'),
    field: page.locator('[data-part="finding-field"]'),
    editor: page.locator('[data-part="finding-editor"]'),
    tool: (name: "Mark area" | "Delete finding" | "Delete: press again to confirm" | "Cancel" | "Save") => page.locator('[data-part="finding-tools"]').getByRole("button", { name, exact: true }),
    areaAction: (name: "Done" | "Clear area" | "Stop marking") => page.locator('[data-part="area-actions"]').getByRole("button", { name, exact: true }),
    fieldStatus: page.locator('[data-part="finding-status"]'),
    pane,
    status: pane.locator("[data-pane-annotations] [data-pane-status]"),
    labels: pane.locator("[data-pane-labels]"),
  }
}

// A copy of the committed view's content, for the dev server and pnpm notes:import to write.
export async function copyContent(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "hk-annotate-"))
  await cp(path.join(CONTENT, VIEW), path.join(root, VIEW), { recursive: true })
  await cp(path.join(CONTENT, "metrics.json"), path.join(root, "metrics.json"))
  return root
}

export const committed = (file: "notes.json" | "stats.json") => readFile(path.join(CONTENT, VIEW, file), "utf8")
export const copied = (root: string, file: "notes.json" | "stats.json") => readFile(path.join(root, VIEW, file), "utf8")

// pnpm notes:import <file> against a copy of the content.
export async function notesImport(root: string, file: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const run = promisify(execFile)
  return run(process.execPath, ["--import", "tsx", path.join(ROOT, "scripts/notes-import.ts"), file], { cwd: ROOT, env: { ...process.env, HK_CONTENT_DIR: root } }).then(
    ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
    (err: { code: number; stdout: string; stderr: string }) => ({ code: err.code, stdout: err.stdout, stderr: err.stderr }),
  )
}

// `pnpm dev` on its own port, writing the annotations to a copy of the content.
export async function devServer(root: string, port = 5197): Promise<{ url: string; stop: () => Promise<void> }> {
  const vite = path.join(ROOT, "node_modules/vite/bin/vite.js")
  const child: ChildProcess = spawn(process.execPath, [vite, "--port", String(port), "--strictPort", "--bypass-lock"], { cwd: ROOT, env: { ...process.env, HK_CONTENT_DIR: root }, stdio: "pipe" })
  let log = ""
  child.stdout?.on("data", (d: Buffer) => (log += d.toString()))
  child.stderr?.on("data", (d: Buffer) => (log += d.toString()))
  const url = `http://localhost:${port}`
  const until = Date.now() + 60_000
  for (;;) {
    if (child.exitCode !== null) throw new Error(`vite exited with ${child.exitCode}:\n${log}`)
    const up = await fetch(`${url}/`).then((r) => r.ok, () => false)
    if (up) break
    if (Date.now() > until) throw new Error(`vite did not answer on ${url}:\n${log}`)
    await new Promise((r) => setTimeout(r, 250))
  }
  return {
    url,
    stop: () =>
      new Promise((resolve) => {
        if (child.exitCode !== null) return resolve()
        child.once("exit", () => resolve())
        child.kill("SIGTERM")
      }),
  }
}

// The editor on a server other than the preview, with developer mode on from the first load.
export async function openDev(page: Page, url: string) {
  await page.addInitScript((key) => {
    if (sessionStorage.getItem("hk-maxxing:e2e-seeded")) return
    sessionStorage.setItem("hk-maxxing:e2e-seeded", "1")
    localStorage.setItem(key, "on")
  }, DEVMODE_KEY)
  await page.goto(`${url}/?${new URLSearchParams({ v: VIEW, intro: "skip", devmode: "true" })}`)
}

// A Tweakpane row in the Labels folder, by its folder's title and its label.
export function labelsRow(page: Page, folder: string, label: string) {
  const f = annotate(page).labels.locator(".tp-fldv").filter({ has: page.locator(":scope > .tp-fldv_b", { hasText: folder }) })
  return f.locator(".tp-lblv").filter({ has: page.locator(".tp-lblv_l", { hasText: new RegExp(`^${label}$`) }) }).first()
}

export function labelsFolder(page: Page, title: string) {
  return annotate(page).labels.locator(".tp-fldv").filter({ has: page.locator(":scope > .tp-fldv_b", { hasText: title }) }).first()
}
