import { spawn } from "node:child_process"
import { readFile, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import type { Logger, Plugin } from "vite"
import { annotationsDir, formatLanded, land, LandError, readAnnotations, type Change } from "../scripts/media/annotate.ts"
import { DEV_ROUTES, type SaveReply } from "../src/dev/routes.ts"
import { applySettingsFile, formatChange, overRowDefaults, parseSettingsFile } from "../src/settings/file.ts"

const DEFAULTS_FILE = "src/settings/defaults.json"
const MAX_BODY = 1 << 20

export type Reply = { status: number; body: SaveReply }

// DV7: the dev server writes repo files for developer mode, under `pnpm dev` only and only after the parser passes:
// the settings defaults, and each view's notes.json and stats.json label list, at paths it works out itself.
export function devWrite(): Plugin {
  return {
    name: "hk:dev-write",
    apply: "serve",
    configureServer(server) {
      const { logger } = server.config
      const file = path.join(server.config.root, DEFAULTS_FILE)
      const content = annotationsDir()
      const refresh = manifestRefresher(server.config.root, logger, content === annotationsDir({}))
      server.middlewares.use(DEV_ROUTES.settingsDefaults, (req, res) => {
        void handle(req, res, (body) => saveDefaults(body, file)).then((reply) => {
          if (reply.body.ok) logger.info(`${DEFAULTS_FILE}: ${reply.body.changes.length ? `\n  ${reply.body.changes.join("\n  ")}` : "no changes"}`)
        })
      })
      server.middlewares.use(DEV_ROUTES.annotations, (req, res) => {
        const view = new URL(req.url ?? "", "http://dev").searchParams.get("view")
        void readAnnotations(content, view).then(
          (a) => send(res, { status: 200, body: a }),
          (err: unknown) => send(res, { status: err instanceof LandError ? 404 : 500, body: { ok: false, errors: issuesOf(err) } }),
        )
      })
      for (const [route, field] of [
        [DEV_ROUTES.notes, "notes"],
        [DEV_ROUTES.labels, "statLabels"],
      ] as const) {
        server.middlewares.use(route, (req, res) => {
          void handle(req, res, (body) => saveAnnotations(body, field, content)).then((reply) => {
            if (!reply.body.ok) return
            logger.info(formatLanded([{ path: reply.body.path ?? "", changes: reply.body.changes }]).join("\n"))
            if (reply.body.changes.length) refresh()
          })
        })
      }
    },
  }
}

export async function saveDefaults(body: string, file: string): Promise<Reply> {
  let json: unknown
  try {
    json = JSON.parse(body)
  } catch (err) {
    return { status: 400, body: { ok: false, errors: [`not JSON: ${err instanceof Error ? err.message : String(err)}`] } }
  }
  const current = parseSettingsFile(JSON.parse(await readFile(file, "utf8")))
  if (!current.ok) return { status: 500, body: { ok: false, errors: current.errors.map((e) => `${DEFAULTS_FILE}: ${e}`) } }
  const applied = applySettingsFile(overRowDefaults(current.values), json)
  if (!applied.ok) return { status: 400, body: applied }
  if (applied.changes.length) await writeFile(file, applied.text)
  return { status: 200, body: { ok: true, changes: applied.changes.map(formatChange) } }
}

// { view, notes } rewrites content/<view>/notes.json; { view, statLabels } rewrites stats.json's label list.
export async function saveAnnotations(body: string, field: keyof Change, root: string): Promise<Reply> {
  let json: { view?: unknown } & Change
  try {
    json = JSON.parse(body)
  } catch (err) {
    return { status: 400, body: { ok: false, errors: [`not JSON: ${err instanceof Error ? err.message : String(err)}`] } }
  }
  if (typeof json !== "object" || json === null || !Array.isArray(json[field])) {
    return { status: 400, body: { ok: false, errors: [`POST { "view": "<view key>", "${field}": [...] }`] } }
  }
  try {
    const [landed] = await land(root, json.view, { [field]: json[field] })
    return { status: 200, body: { ok: true, path: landed!.path, changes: landed!.changes } }
  } catch (err) {
    if (err instanceof LandError) return { status: 400, body: { ok: false, errors: err.issues } }
    throw err
  }
}

// After a save to the real content folder, pnpm media:stills rebuilds the manifests (a second or two from the media
// cache), so the site without developer mode shows the change on its next load too. One run at a time.
function manifestRefresher(root: string, logger: Logger, enabled: boolean) {
  let running = false
  let again = false
  const run = () => {
    running = true
    const child = spawn("pnpm", ["media:stills"], { cwd: root, stdio: "ignore" })
    child.on("exit", (code) => {
      if (code !== 0) logger.warn(`pnpm media:stills exited with ${code}; run it to see why`)
      running = false
      if (again) {
        again = false
        run()
      }
    })
  }
  return () => {
    if (!enabled) return
    if (running) again = true
    else run()
  }
}

const issuesOf = (err: unknown) => (err instanceof LandError ? err.issues : [err instanceof Error ? err.message : String(err)])

function send(res: ServerResponse, reply: { status: number; body: unknown }) {
  res.statusCode = reply.status
  res.setHeader("content-type", "application/json")
  res.end(JSON.stringify(reply.body))
}

async function handle(req: IncomingMessage, res: ServerResponse, run: (body: string) => Promise<Reply>): Promise<Reply> {
  let reply: Reply
  try {
    reply = req.method === "POST" ? await run(await readBody(req)) : { status: 405, body: { ok: false, errors: ["POST a JSON body"] } }
  } catch (err) {
    reply = { status: 500, body: { ok: false, errors: [err instanceof Error ? err.message : String(err)] } }
  }
  send(res, reply)
  return reply
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error("the file is larger than 1 MB"))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}
