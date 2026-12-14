// Vendors UI sources pinned in scripts/vendor/*.json into the repo, one folder per source with its LICENSE and VENDOR.md.
//   pnpm vendor                      clone each source at its pinned commit
//   pnpm vendor --src spec-01=DIR    use an existing checkout instead (it must sit at the pinned commit)
//   pnpm vendor --only prompt-kit    vendor one source
import { execFileSync } from "node:child_process"
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")

type RegistryItem = { name: string; files: { path: string }[]; registryDependencies?: string[]; css?: Record<string, unknown> }
type Source = {
  kind?: "kit"
  name: string
  repo: string
  commit: string
  license: string
  registry: string
  dest: string
  strip: string
  rewrite: Record<string, string>
  items: string[]
  // Files the listed items ship that are left out, and patches that take out their uses.
  drop: { files: string[]; why: string }
  patches: Patch[]
  skin: { file: string; drop: string[]; textures: { file: string; to: string } }
  icon: { item: string; file: string; map: Record<string, string> }
  fonts: {
    item: string
    family: string
    faces: string
    files: string
    to: string
    css: string
    importFrom: string
    importAs: string
    license: string
    licenseAs: string
  }
}

// Copies files as they are, each patch matching upstream exactly once, so a change upstream fails here instead of
// slipping through.
type Patch = { file: string; why: string; to: string } & ({ from: string } | { between: [string, string] })
type FilesSource = {
  kind: "files"
  name: string
  repo: string
  commit: string
  license: string
  dest: string
  rewrite: Record<string, string>
  files: Record<string, string>
  patches: Patch[]
}

const flag = (name: string) => process.argv.slice(2).flatMap((arg, i, all) => (arg === name ? [all[i + 1]!] : []))
const overrides = new Map(flag("--src").map((pair) => pair.split("=") as [string, string]))
const only = new Set(flag("--only"))

const configDir = path.join(root, "scripts/vendor")
for (const file of (await readdir(configDir)).filter((f) => f.endsWith(".json")).sort()) {
  const source = JSON.parse(await readFile(path.join(configDir, file), "utf8")) as Source | FilesSource
  if (only.size && !only.has(source.name)) continue
  if (source.kind === "files") await vendorFiles(source)
  else await vendor(source)
}

async function vendorFiles(s: FilesSource) {
  const src = overrides.get(s.name) ?? (await checkout(s))
  const head = git(src, "rev-parse", "HEAD")
  if (head !== s.commit) throw new Error(`${s.name}: checkout is at ${head}, expected ${s.commit}`)
  const targets = new Set(Object.values(s.files))
  const stray = s.patches.filter((p) => !targets.has(p.file))
  if (stray.length) fail(`${s.name}: patches name ${stray.map((p) => p.file).join(", ")}, which no listed file becomes`)

  const dest = path.join(root, s.dest)
  await rm(dest, { recursive: true, force: true })
  const short = s.commit.slice(0, 7)
  for (const [from, rel] of Object.entries(s.files)) {
    let text = await readFile(path.join(src, from), "utf8")
    for (const [a, b] of Object.entries(s.rewrite)) text = text.replaceAll(a, b)
    for (const p of s.patches.filter((p) => p.file === rel)) text = patch(s, p, text)
    if (/from\s+["'](motion\/react|framer-motion)["']/.test(text)) fail(`${s.name}: ${rel} imports motion/react; GSAP and Theatre own motion here`)
    await write(path.join(dest, rel), header(rel, s.name, short) + text)
  }
  await copyFile(path.join(src, s.license), path.join(dest, "LICENSE"))
  await write(path.join(dest, "VENDOR.md"), filesNotes(s))
  console.log(`${s.name}@${short}: ${targets.size} files in ${s.dest}`)
}

function patch(s: { name: string }, p: Patch, text: string) {
  const once = (needle: string) => {
    const at = text.indexOf(needle)
    if (at < 0 || text.indexOf(needle, at + 1) >= 0) fail(`${s.name}: ${p.file} has ${at < 0 ? "no" : "more than one"} ${JSON.stringify(needle.slice(0, 60))}`)
    return at
  }
  if ("from" in p) {
    const at = once(p.from)
    return text.slice(0, at) + p.to + text.slice(at + p.from.length)
  }
  const [start, end] = p.between.map(once) as [number, number]
  if (end <= start) fail(`${s.name}: ${p.file} has ${JSON.stringify(p.between[1])} before ${JSON.stringify(p.between[0])}`)
  return text.slice(0, start) + p.to + text.slice(end)
}

function filesNotes(s: FilesSource) {
  const byFile = Object.values(s.files).map((rel) => {
    const whys = [...new Set(s.patches.filter((p) => p.file === rel).map((p) => p.why))]
    return [`- \`${rel}\``, ...whys.map((w) => `  - ${w}`)].join("\n")
  })
  return `# ${s.name}

Vendored by \`scripts/vendor.ts\` from [${s.repo}](${s.repo}/tree/${s.commit}) at \`${s.commit}\`, under its MIT license (\`LICENSE\`, upstream's \`${s.license}\`).
Do not edit these files. Change \`scripts/vendor/${s.name}.json\` and run \`pnpm vendor --only ${s.name}\`.

## Files

| Upstream | Here |
|---|---|
${Object.entries(s.files)
  .map(([from, rel]) => `| \`${from}\` | \`${rel}\` |`)
  .join("\n")}

## Changes from upstream

- Imports from \`${Object.keys(s.rewrite).join("`, `")}\` point at \`${Object.values(s.rewrite).join("`, `")}\`, which is clsx alone, so no part is given two classes for one property.
${byFile.join("\n")}
`
}

async function vendor(s: Source) {
  const src = overrides.get(s.name) ?? (await checkout(s))
  const head = git(src, "rev-parse", "HEAD")
  if (head !== s.commit) throw new Error(`${s.name}: checkout is at ${head}, expected ${s.commit}`)

  const registry = JSON.parse(await readFile(path.join(src, s.registry), "utf8")) as { items: RegistryItem[] }
  const byName = new Map(registry.items.map((item) => [item.name, item]))
  const items = s.items.map((name) => byName.get(name) ?? fail(`${s.name}: no registry item "${name}"`))
  for (const item of items) {
    for (const dep of item.registryDependencies ?? []) {
      const name = path.basename(dep, ".json")
      if (!s.items.includes(name) && name !== s.icon.item) fail(`${s.name}: ${item.name} needs ${name}, which is not listed`)
    }
  }

  const iconNames = new Set((JSON.parse(await readFile(path.join(root, "src/app/icons/icons.json"), "utf8")) as { names: string[] }).names)
  for (const [kit, material] of Object.entries(s.icon.map)) {
    if (!iconNames.has(material)) fail(`${s.name}: icon "${kit}" maps to ${material}, which is not in src/app/icons/icons.json`)
  }

  const dest = path.join(root, s.dest)
  await rm(dest, { recursive: true, force: true })
  const short = s.commit.slice(0, 7)
  const written: string[] = []
  const usedIcons = new Map<string, string>()

  const skinDir = path.posix.dirname(s.skin.file)
  const dropped = new Set(s.skin.drop.map((f) => path.posix.join(skinDir, f)))
  const droppedFiles = new Set(s.drop.files)
  const dropImport = new RegExp(`from\\s+["']@/kit/(${s.drop.files.map((f) => f.replace(/\.tsx?$/, "").replaceAll(".", "\\.")).join("|")})["']`)
  const patched = new Set<string>()
  const textures: string[] = []
  for (const item of items) {
    for (const { path: file } of item.files) {
      if (!file.startsWith(s.strip)) fail(`${s.name}: ${file} is outside ${s.strip}`)
      const rel = file.slice(s.strip.length)
      if (dropped.delete(rel) || droppedFiles.delete(rel)) continue
      let text = await readFile(path.join(src, file), "utf8")
      for (const [from, to] of Object.entries(s.rewrite)) text = text.replaceAll(from, to)
      for (const p of s.patches.filter((p) => p.file === rel)) {
        text = patch(s, p, text)
        patched.add(rel)
      }
      if (s.drop.files.length && dropImport.test(text)) fail(`${s.name}: ${rel} still imports a file on drop.files; patch the import out`)
      if (rel === s.fonts.importFrom) text = addFontImport(text, s.fonts.importAs)
      if (rel === s.skin.file) text = dropImports(s, text)
      if (rel === s.skin.textures.file) {
        const tiles = extractTextures(s, text)
        text = tiles.css
        for (const [name, png] of tiles.files) {
          const out = path.posix.join(s.skin.textures.to, `${name}.png`)
          await mkdir(path.join(dest, s.skin.textures.to), { recursive: true })
          await writeFile(path.join(dest, out), png)
          textures.push(out)
        }
      }
      for (const m of text.matchAll(/<Icon\s+name="([^"]+)"/g)) usedIcons.set(m[1]!, rel)
      await write(path.join(dest, rel), header(rel, s.name, short) + text)
      written.push(rel)
    }
  }
  if (dropped.size) fail(`${s.name}: skin.drop names ${[...dropped].join(", ")}, which no listed item ships`)
  if (droppedFiles.size) fail(`${s.name}: drop.files names ${[...droppedFiles].join(", ")}, which no listed item ships`)
  const stray = s.patches.filter((p) => !patched.has(p.file))
  if (stray.length) fail(`${s.name}: patches name ${stray.map((p) => p.file).join(", ")}, which no listed item ships`)
  written.push(...textures)

  const unmapped = [...usedIcons].filter(([name]) => !(name in s.icon.map))
  if (unmapped.length) fail(`${s.name}: no Material Symbol for ${unmapped.map(([n, f]) => `"${n}" (${f})`).join(", ")}; add it to icon.map`)
  await write(path.join(dest, s.icon.file), iconAdapter(s, short))
  written.push(s.icon.file)

  const fontItem = byName.get(s.fonts.item)
  const replaced = Object.keys(fontItem?.css ?? {}).filter((rule) => rule.includes("fonts.googleapis.com"))
  const faces = await fontFaces(s, src)
  await write(path.join(dest, s.fonts.css), `/* Self-hosted ${s.fonts.family}, in place of ${s.name}'s Google Fonts import. Generated by scripts/vendor.ts. */\n${faces.css}\n`)
  written.push(s.fonts.css)
  const fontDest = path.join(root, s.fonts.to)
  await mkdir(fontDest, { recursive: true })
  for (const f of faces.files) await copyFile(path.join(src, s.fonts.files, f), path.join(fontDest, f))
  const ofl = await fetch(s.fonts.license)
  if (!ofl.ok) fail(`${s.name}: ${ofl.status} from ${s.fonts.license}`)
  await writeFile(path.join(fontDest, s.fonts.licenseAs), await ofl.text())

  await copyFile(path.join(src, s.license), path.join(dest, "LICENSE"))
  await write(path.join(dest, "VENDOR.md"), vendorNotes(s, written, faces.files, replaced))
  console.log(`${s.name}@${short}: ${written.length} files in ${s.dest}, ${faces.files.length} fonts in ${s.fonts.to}`)
}

async function checkout(s: { name: string; repo: string; commit: string }) {
  const dir = await mkdtemp(path.join(os.tmpdir(), `vendor-${s.name}-`))
  git(dir, "init", "-q")
  git(dir, "remote", "add", "origin", s.repo)
  git(dir, "fetch", "-q", "--depth", "1", "origin", s.commit)
  git(dir, "checkout", "-q", "FETCH_HEAD")
  return dir
}

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
}

function addFontImport(text: string, spec: string) {
  const line = /^import ".*skin\.css"\n/m
  if (!line.test(text)) fail(`expected a skin.css import to place ${spec} after`)
  return text.replace(line, (m) => `${m}import "${spec}"\n`)
}

function dropImports(s: Source, text: string) {
  for (const file of s.skin.drop) {
    const line = `@import "./${file}";\n`
    if (!text.includes(line)) fail(`${s.name}: ${s.skin.file} does not import ${file}`)
    text = text.replace(line, "")
  }
  return text
}

// Each `--tex-NAME: url("data:image/png;base64,…")` becomes a PNG beside the stylesheet.
function extractTextures(s: Source, text: string) {
  const files = new Map<string, Buffer>()
  const from = path.posix.dirname(s.skin.textures.file)
  const css = text.replace(/--tex-([a-z-]+): url\("data:image\/png;base64,([A-Za-z0-9+/=]+)"\)/g, (_, name: string, data: string) => {
    files.set(name, Buffer.from(data, "base64"))
    return `--tex-${name}: url("./${path.posix.relative(from, path.posix.join(s.skin.textures.to, `${name}.png`))}")`
  })
  if (!files.size || css.includes("data:")) fail(`${s.name}: ${s.skin.textures.file} no longer matches the texture pattern`)
  return { css, files }
}

async function fontFaces(s: Source, src: string) {
  const html = await readFile(path.join(src, s.fonts.faces), "utf8")
  const blocks = [...html.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]).filter((b) => b.includes(`"${s.fonts.family}"`))
  if (!blocks.length) fail(`${s.name}: no @font-face for ${s.fonts.family} in ${s.fonts.faces}`)
  const files = blocks.flatMap((b) => [...b.matchAll(/url\("\/fonts\/([^"]+)"\)/g)].map((m) => m[1]!))
  const present = new Set(await readdir(path.join(src, s.fonts.files)))
  const missing = files.filter((f) => !present.has(f))
  if (missing.length) fail(`${s.name}: ${missing.join(", ")} missing from ${s.fonts.files}`)
  const css = blocks.map((b) => b.replace(/\n\s*/g, "\n  ").replace(/\n\s*\}$/, "\n}")).join("\n")
  return { css, files }
}

function iconAdapter(s: Source, short: string) {
  const entries = Object.entries(s.icon.map)
  return `// Generated by scripts/vendor.ts from scripts/vendor/${s.name}.json. ${s.name}@${short} draws Carbon icons;
// this adapter draws Material Symbols Outlined instead (LK4). Add a name to icon.map, then run pnpm vendor.
import { SvgIcon } from "@/app/icons/Icon"
import * as paths from "@/app/icons/paths"

const icons = {
${entries.map(([kit, m]) => `  ${JSON.stringify(kit)}: paths.${m},`).join("\n")}
} as const

type IconName = keyof typeof icons

function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const path = (icons as Record<string, string>)[name]
  if (!path) throw new Error(\`kit icon "\${name}" has no Material Symbol; add it to scripts/vendor/${s.name}.json\`)
  return (
    <span data-kit="icon" data-icon={name} aria-hidden>
      <SvgIcon path={path} size={size} />
    </span>
  )
}

export { Icon, type IconName }
`
}

function header(rel: string, name: string, short: string) {
  const note = `Vendored from ${name}@${short} by scripts/vendor.ts. Change scripts/vendor/${name}.json and rerun it; do not edit.`
  return rel.endsWith(".css") ? `/* ${note} */\n` : `// ${note}\n`
}

function vendorNotes(s: Source, files: string[], fonts: string[], replaced: string[]) {
  return `# ${s.name}

Vendored by \`scripts/vendor.ts\` from [${s.repo}](${s.repo}/tree/${s.commit}) at \`${s.commit}\`, under its MIT license (\`LICENSE\`).
Do not edit these files. Change \`scripts/vendor/${s.name}.json\` and run \`pnpm vendor\`.

## Items

${s.items.map((i) => `- \`${i}\``).join("\n")}

## Changes from upstream

- Imports from \`${Object.keys(s.rewrite).join("`, `")}\` point at \`${Object.values(s.rewrite).join("`, `")}\`.
- \`${s.skin.file}\` leaves out ${s.skin.drop.map((f) => `\`${f}\``).join(", ")}, which style kit pieces this app does not render; they are not vendored. A component whose skin file is left out renders unstyled, so take it off \`skin.drop\` before using it.
- ${s.drop.files.map((f) => `\`${f}\``).join(", ")} ${s.drop.files.length === 1 ? "is" : "are"} not vendored: ${s.drop.why}
${[...new Set(s.patches.map((p) => p.file))].map((file) => `- \`${file}\`: ${[...new Set(s.patches.filter((p) => p.file === file).map((p) => p.why))].join(" ")}`).join("\n")}
- \`${s.skin.textures.file}\` points at PNG files in \`${s.skin.textures.to}/\` in place of base64 data URIs, so the tiles load as images instead of weighing on the CSS.
- \`${s.icon.file}\` is generated: it draws Material Symbols Outlined (weight 300, optical size 24) at 24 px in place of Carbon, and throws on a name it does not map.
- ${replaced.length ? `The skin's \`${replaced.join("`, `")}\` is replaced by` : "The skin gets"} \`${s.fonts.css}\`, the self-hosted ${s.fonts.family} faces from upstream's \`${s.fonts.faces}\`, imported from \`${s.fonts.importFrom}\`. ${s.fonts.family} is upstream's subset of IBM Plex Mono, renamed because the OFL reserves "Plex"; its license is \`${s.fonts.to}/${s.fonts.licenseAs}\`.

## Icon map

| Kit name | Material Symbol |
|---|---|
${Object.entries(s.icon.map)
  .map(([k, m]) => `| \`${k}\` | \`${m}\` |`)
  .join("\n")}

## Files

${files.map((f) => `- \`${f}\``).join("\n")}

## Fonts in \`${s.fonts.to}\`

${fonts.map((f) => `- \`${f}\``).join("\n")}
`
}

async function write(file: string, text: string) {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, text)
}

function fail(message: string): never {
  throw new Error(message)
}
