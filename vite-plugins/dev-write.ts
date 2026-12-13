import { readFile, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import type { Plugin } from "vite"
import { DEV_ROUTES } from "../src/dev/routes.ts"
import { applySettingsFile, formatChange, parseSettingsFile } from "../src/settings/file.ts"
import type { Settings } from "../src/settings/registry.ts"

const DEFAULTS_FILE = "src/settings/defaults.json"
const MAX_BODY = 1 << 20

export type Reply = { status: number; body: { ok: true; changes: string[] } | { ok: false; errors: string[] } }

// DV7: the dev server writes repo files for developer mode, under `pnpm dev` only and only after the parser passes.
export function devWrite(): Plugin {
  return {
    name: "hk:dev-write",
    apply: "serve",
    configureServer(server) {
      const file = path.join(server.config.root, DEFAULTS_FILE)
      server.middlewares.use(DEV_ROUTES.settingsDefaults, (req, res) => {
        void handle(req, res, (body) => saveDefaults(body, file)).then((reply) => {
          if (reply.body.ok) server.config.logger.info(`${DEFAULTS_FILE}: ${reply.body.changes.length ? `\n  ${reply.body.changes.join("\n  ")}` : "no changes"}`)
        })
      })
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
  const applied = applySettingsFile(current.values as Settings, json)
  if (!applied.ok) return { status: 400, body: applied }
  if (applied.changes.length) await writeFile(file, applied.text)
  return { status: 200, body: { ok: true, changes: applied.changes.map(formatChange) } }
}

async function handle(req: IncomingMessage, res: ServerResponse, run: (body: string) => Promise<Reply>): Promise<Reply> {
  let reply: Reply
  try {
    reply = req.method === "POST" ? await run(await readBody(req)) : { status: 405, body: { ok: false, errors: ["POST a settings file"] } }
  } catch (err) {
    reply = { status: 500, body: { ok: false, errors: [err instanceof Error ? err.message : String(err)] } }
  }
  res.statusCode = reply.status
  res.setHeader("content-type", "application/json")
  res.end(JSON.stringify(reply.body))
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
