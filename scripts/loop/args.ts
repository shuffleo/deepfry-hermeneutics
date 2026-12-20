import { LOOP_IDS, TARGET_ROUNDS, isLoopId, type LoopId } from "./models.ts"

export type Command = "plan" | "status" | "next" | "submitted" | "complete" | "failed" | "uploaded" | "presign"

export type CliArgs = {
  help: boolean
  command: Command
  loops: LoopId[]
  until: number
  roundsSet: boolean
  count?: number
  countSet: boolean
  out: string
  jobId?: string
  url?: string
  code?: string
  message?: string
}

export function usage(): string {
  return `MCP loop driver. The script owns JSONL, frames, and signal.json.
The agent only calls Krea MCP. No API key.

  pnpm loop -- --plan
  pnpm loop -- --status
  pnpm loop -- --next --loop gpt-image-2 --count 2
  pnpm loop -- --submitted --loop gpt-image-2 --job-id <uuid>
  pnpm loop -- --complete --loop gpt-image-2 --url <result>
  pnpm loop -- --presign --loop gpt-image-2 --url <uploadUrl from get_upload_url>

Read scripts/loop/AGENT.md before driving MCP. --status is the handoff:
last completed round, remaining, next action. Do not re-derive prompts.

  --loop <id>     ${LOOP_IDS.join(" | ")}
  --all           every loop (plan, or the first that is not done)
  --rounds N      last round number (default ${TARGET_ROUNDS})
  --count N       generate at most N new frames
  --out <dir>     output root (default out/loops)
  --job-id <id>   generate_image / get_job id
  --url <url>     result URL, asset URL, or presigned upload URL
  --code <code>   job error code for --failed

Lite continues from stills/50.jpeg at round 51. GPT and Krea 3 start at round 1.
Existing stills/ and content/ are not written. Spends workspace compute units.`
}

export function parseArgs(argv: string[]): CliArgs {
  let help = false
  let command: Command | undefined
  let all = false
  const loops: LoopId[] = []
  let until = TARGET_ROUNDS
  let roundsSet = false
  let count: number | undefined
  let countSet = false
  let out = "out/loops"
  let jobId: string | undefined
  let url: string | undefined
  let code: string | undefined
  let message: string | undefined

  const setCommand = (next: Command) => {
    if (command && command !== next) throw new Error(`cannot combine --${command} and --${next}`)
    command = next
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    const take = () => {
      const value = argv[++i]
      if (value === undefined) throw new Error(`${arg} needs a value`)
      return value
    }
    if (arg === "--") continue
    else if (arg === "-h" || arg === "--help") help = true
    else if (arg === "--dry-run" || arg === "--plan") setCommand("plan")
    else if (arg === "--status") setCommand("status")
    else if (arg === "--next") setCommand("next")
    else if (arg === "--submitted") setCommand("submitted")
    else if (arg === "--complete") setCommand("complete")
    else if (arg === "--failed") setCommand("failed")
    else if (arg === "--uploaded") setCommand("uploaded")
    else if (arg === "--presign") setCommand("presign")
    else if (arg === "--all") all = true
    else if (arg === "--loop") {
      const id = take()
      if (!isLoopId(id)) throw new Error(`unknown loop ${id}; use ${LOOP_IDS.join(", ")}`)
      loops.push(id)
    } else if (arg === "--rounds") {
      until = integer(take(), "--rounds")
      roundsSet = true
    } else if (arg === "--count") {
      count = integer(take(), "--count")
      countSet = true
    }
    else if (arg === "--out") out = take()
    else if (arg === "--job-id") jobId = take()
    else if (arg === "--url") url = take()
    else if (arg === "--code") code = take()
    else if (arg === "--message") message = take()
    else throw new Error(`unknown flag ${arg}`)
  }

  if (help) {
    return {
      help,
      command: command ?? "plan",
      loops: [],
      until,
      roundsSet,
      count,
      countSet,
      out,
      jobId,
      url,
      code,
      message,
    }
  }
  if (all && loops.length) throw new Error("use --all or --loop, not both")
  const resolved = command ?? "next"
  if (!all && !loops.length && resolved !== "plan" && resolved !== "status") {
    throw new Error("pass --loop <id> or --all")
  }
  if (until < 1) throw new Error("--rounds must be >= 1")
  if (count !== undefined && count < 1) throw new Error("--count must be >= 1")
  return {
    help,
    command: resolved,
    loops: all || ((resolved === "plan" || resolved === "status") && !loops.length) ? LOOP_IDS.slice() : loops,
    until,
    roundsSet,
    count,
    countSet,
    out,
    jobId,
    url,
    code,
    message,
  }
}

function integer(value: string, flag: string): number {
  const n = Number(value)
  if (!Number.isInteger(n)) throw new Error(`${flag} needs an integer`)
  return n
}
