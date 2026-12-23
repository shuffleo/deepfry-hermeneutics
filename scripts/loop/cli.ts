import { access, mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { ROOT } from "../media/paths.ts"
import { parseArgs, usage } from "./args.ts"
import {
  recordComplete,
  recordFailed,
  recordSubmitted,
  recordUploaded,
  uploadPresign,
} from "./apply.ts"
import { loadLog } from "./log.ts"
import { CU_PER_IMAGE, LOOPS, plannedRounds } from "./models.ts"
import {
  configPath,
  loadJson,
  loadPending,
  nextSignal,
  resolveRun,
  writeSignal,
  type RunConfig,
  type Signal,
} from "./signal.ts"
import { formatStatus, loopStatus } from "./status.ts"

const args = parseArgs(process.argv.slice(2))
if (args.help) {
  console.log(usage())
  process.exit(0)
}

const outRoot = path.resolve(ROOT, args.out)

if (args.command === "plan") {
  for (const id of args.loops) {
    const spec = LOOPS[id]
    const rounds = plannedRounds(spec, args.until, args.count)
    const cu = CU_PER_IMAGE[id]
    console.log(
      `${id}: rounds ${rounds[0] ?? "none"}–${rounds.at(-1) ?? "none"} (${rounds.length} jobs) ~${(cu.cu * rounds.length).toFixed(0)} CU${cu.estimated ? " estimated" : ""}`,
    )
    if (spec.seed) console.log(`  seed ${spec.seed.file} as round ${spec.seed.round}`)
  }
  process.exit(0)
}

if (args.command === "status") {
  for (const id of args.loops) {
    const spec = LOOPS[id]
    const dir = path.join(outRoot, spec.id)
    const saved = await loadJson<RunConfig>(configPath(dir))
    const { until, count } = resolveRun(saved, args)
    const status = loopStatus({
      spec,
      records: await loadLog(dir),
      pending: await loadPending(dir),
      until,
      count,
    })
    console.log(formatStatus(status))
  }
  process.exit(0)
}

let emitted: Signal | undefined
for (const id of args.loops) {
  const spec = LOOPS[id]
  if (spec.seed) await access(spec.seed.file)
  const dir = path.join(outRoot, spec.id)
  const saved = await loadJson<RunConfig>(configPath(dir))
  const { until, count } = resolveRun(saved, args)
  await mkdir(dir, { recursive: true })
  await writeFile(configPath(dir), `${JSON.stringify({ until, count }, null, 2)}\n`)
  const opts = { until, count, jobId: args.jobId, now: () => new Date() }

  if (args.command === "next") {
    const signal = nextSignal({
      spec,
      records: await loadLog(dir),
      pending: await loadPending(dir),
      until,
      count,
    })
    await writeSignal(dir, signal)
    if (signal.action === "done" && args.loops.length > 1) continue
    emitted = signal
    break
  }

  if (args.command === "submitted") {
    if (!args.jobId) throw new Error("--submitted needs --job-id")
    emitted = await recordSubmitted(spec, dir, args.jobId, opts)
  } else if (args.command === "complete") {
    if (!args.url) throw new Error("--complete needs --url")
    const done = await recordComplete(spec, dir, args.url, opts)
    emitted = done.signal
    console.error(
      `${id} round ${done.record.round} ${done.record.width}×${done.record.height} ${done.record.localPath}`,
    )
  } else if (args.command === "failed") {
    if (!args.code) throw new Error("--failed needs --code")
    emitted = await recordFailed(spec, dir, { code: args.code, message: args.message }, opts)
  } else if (args.command === "uploaded") {
    if (!args.url) throw new Error("--uploaded needs --url")
    emitted = await recordUploaded(spec, dir, args.url, opts)
  } else if (args.command === "presign") {
    if (!args.url) throw new Error("--presign needs --url from get_upload_url")
    emitted = await uploadPresign(spec, dir, args.url, opts)
  }
  break
}

if (!emitted) {
  console.error("every loop is done")
  process.exit(0)
}
console.log(JSON.stringify(emitted, null, 2))
if (emitted.action === "failed") process.exit(1)
