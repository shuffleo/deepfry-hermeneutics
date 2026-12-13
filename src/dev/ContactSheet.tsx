import { useEffect, useState } from "react"
import "./pages.css"

type Item = { label: string; tier: "master" | "full" | "zoom"; quality: number | null; shipped: boolean; bytes: number | null; src: string }
type Sheet = {
  view: string
  crop: number
  shipped: { full: number; zoom: number }
  budgets: { thumb: number; mid: number; full: number; zoomFrame: number }
  rounds: Array<{ round: number; natW: number; natH: number; regions: Array<{ id: string; items: Item[] }> }>
}

const kb = (bytes: number) => `${Math.round(bytes / 1000)} KB`

// /dev/contact-sheet/: Leo picks the `full` and `zoom` qualities that keep the dither and neon grain.
// Crops show one image pixel per device pixel by default, so a Retina screen shows them as encoded.
export default function ContactSheet() {
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [magnify, setMagnify] = useState(false)
  useEffect(() => {
    fetch("/dev-media/contact-sheet/sheet.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`sheet.json: HTTP ${r.status}; run pnpm media:contact-sheet`))))
      .then(setSheet, (e: Error) => setError(e.message))
  }, [])
  const side = sheet ? (magnify ? sheet.crop * 2 : sheet.crop) / devicePixelRatio : 0

  return (
    <main data-dev-page="contact-sheet">
      <header>
        <h1>Contact sheet</h1>
        {sheet && (
          <p>
            {sheet.view}: 1:1 crops of the master beside <code>full</code> at its size and <code>zoom</code> at native size. Shipping{" "}
            <code>full</code> q{sheet.shipped.full} and <code>zoom</code> q{sheet.shipped.zoom}; budgets: <code>full</code> {sheet.budgets.full} MB over 50
            frames, any <code>zoom</code> frame {sheet.budgets.zoomFrame} MB. Sizes are per frame.
          </p>
        )}
        <label>
          <input type="checkbox" checked={magnify} onChange={(e) => setMagnify(e.target.checked)} /> Magnify 2×
        </label>
      </header>
      {error && <p role="alert">{error}</p>}
      {sheet?.rounds.map((r) => (
        <section key={r.round} aria-label={`Frame ${r.round}`}>
          <h2>
            R{String(r.round).padStart(2, "0")} · master {r.natW} × {r.natH}
          </h2>
          {r.regions.map((g) => (
            <div key={g.id} data-region={g.id}>
              {g.items.map((it) => (
                <figure key={it.label} data-crop={it.label} data-shipped={it.shipped || undefined}>
                  <img src={it.src} alt={`R${r.round} ${g.id}, ${it.label}`} width={side} height={side} data-magnify={magnify || undefined} />
                  <figcaption>
                    {it.label}
                    {it.shipped && " · shipped"}
                    {it.bytes !== null && ` · ${kb(it.bytes)}`}
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        </section>
      ))}
    </main>
  )
}
