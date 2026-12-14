// Downloads the intro's Google Sans Flex Latin subset (IN14) and its OFL into public/fonts, checking each file's sha256.
import { createHash } from "node:crypto"
import { writeFile } from "node:fs/promises"
import path from "node:path"

const out = path.resolve(import.meta.dirname, "../public/fonts")

const files = [
  {
    // The `latin` face from fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400..500, version v28.
    url: "https://fonts.gstatic.com/s/googlesansflex/v28/t5svIQcYNIWbFgDgAAzZ34auoVyXkJCOvoOmPWNbN5hF8Ju1x5Vwd0N3l9sIcwowNJwGpVd4AZzz0v6lJ4qFXNZhGjLvDSkV4W6GGn9Q3I8i.woff2",
    as: "google-sans-flex-latin.woff2",
    sha256: "c980ac1ec1627edda1b82d49a3282d1040c6d7f08e8b5bdcf08e5e422acfcace",
  },
  {
    url: "https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/googlesansflex/OFL.txt",
    as: "OFL-GoogleSansFlex.txt",
  },
]

for (const f of files) {
  const res = await fetch(f.url)
  if (!res.ok) throw new Error(`${res.status} from ${f.url}`)
  const bytes = Buffer.from(await res.arrayBuffer())
  const sum = createHash("sha256").update(bytes).digest("hex")
  if (f.sha256 && sum !== f.sha256) throw new Error(`${f.as}: sha256 ${sum}, expected ${f.sha256}`)
  await writeFile(path.join(out, f.as), bytes)
  console.log(`${f.as}  ${bytes.length} bytes  ${sum}`)
}
