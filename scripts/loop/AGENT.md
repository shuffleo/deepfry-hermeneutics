# Loop agent

Files are the memory. Do not re-derive prompts, rounds, or model ids from chat.

## Start

```
pnpm loop -- --status --loop <id>
```

Optional `--out out/loops/seed-b` for the Krea tenement run. Read `signal.json` for the exact MCP payload. Read this file once. Do not open frames.

## Drive

1. `pnpm loop -- --next --loop <id> --rounds 365` (and `--out` if status used it). Never pass `--count` on a full run.
2. `get_upload_url` → `--presign --url <uploadUrl>` (script POSTs the file; body may be a bare URL). Reuse one presign for 3 hours.
3. `generate_image` with **exactly** `signal.model` and `signal.input`, `sync: false` → `--submitted --job-id`.
4. Cursor often has no widget. `get_job` every ~20s. Never `generate_image` while inflight. Never resubmit.
5. `--complete --url <result.urls[0]>` downloads before the next round.
6. `--failed --code <code>` then stop.

MCP is `plugin-krea-krea` only. No API key. Do not write `stills/` or `content/`.

## Throughput

A fat prompt died at 22 Lite frames. This file plus `--status` is meant to beat that. Do not volunteer to stop at 8–15.

- Keep going. Soft ceiling: **50** new completes for Lite and for Krea 3. Stop on a clean seam (`get_upload_url` or `done`) at the ceiling, or sooner only if the next `get_job` would not fit.
- Never exit on `poll`. Never Read frames. One line per completed round (round, size, path). Do not paste `get_job` JSON.
- `/summarize` every **10** completes if the host offers it, then continue from `--status`. Summarising every 5 wastes a turn; skipping it burns context on polls.
- `summary.md` (overwrite) = `--status` plus:
  `session: N frames, seam: get_upload_url|done|context, nextAim: M`
  If you hit the ceiling on a clean seam, `nextAim` is this session + 10. If you died of context, `nextAim` is what you actually finished (the next agent summarises harder and does not raise). The next runner uses `nextAim` as its ceiling.

## Parent

Spawn the next runner with:

```
Read scripts/loop/AGENT.md. pnpm loop -- --status --loop <id>. Read summary.md nextAim if present. Do the next MCP action. Keep going to that ceiling. Write summary.md. Do not read frames.
```

Do not park a waiting relay. On the runner’s completion notification, spawn the next. If it died on `poll`, the next runner `get_job`s that id.

After that spawn, `/summarize` this parent chat so `get_job` dumps drop. Files plus `summary.md` are enough.

## Do not

- Paste images or job JSON into the next prompt.
- Keep a leftover `--count` from a baby run (`--rounds 365` clears it).
- Touch another loop’s `out/` dir.
