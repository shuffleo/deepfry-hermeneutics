import { useEffect, useRef, useState, type ReactNode } from "react"
import { Combobox } from "@/kit/ui/combobox"
import { SlideSwitch } from "@/kit/ui/slide-switch"
import { useEditor } from "../context"
import "./view-controls.css"

export const MODEL_NAMES = ["Nano Banana", "GPT Image", "Krea"] as const
const BOUNCE_MS = 230
const UPCOMING_CITIES = { value: "__upcoming-cities", label: "More coming soon...", disabled: true }

export function ViewControls({ heading, tools }: { heading?: ReactNode; tools?: ReactNode }) {
  const { registry, manifest: { view }, arrangement, switchView } = useEditor()
  const [attempt, setAttempt] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const reset = useRef<number>(undefined)
  const operation = useRef(0)
  useEffect(() => () => window.clearTimeout(reset.current), [])
  if (!registry) return <>{heading}{tools}</>

  const currentModel = registry.models.find((m) => m.M_Id === view.V_Model)
  const selected = currentModel?.M_Label ?? MODEL_NAMES[0]
  const verticalModel = arrangement.layout === "split" && arrangement.device !== "phone"
  const cities = registry.places.filter((p) => registry.views.some((v) => v.V_Key.startsWith(`${p.P_Id}.`)))
  const cityOptions = [...cities.map((p) => ({ value: p.P_Id, label: p.P_Label, disabled: false })), UPCOMING_CITIES]
  const models = registry.models.flatMap((model) => {
    const available = registry.views.find((v) => v.V_Key === `${view.V_Place}.${model.M_Id}`)
    return available ? [{ name: model.M_Label, key: available.V_Key }] : []
  })
  const stops = [...new Set([...MODEL_NAMES, ...models.map((m) => m.name)])]

  const changeCity = (id: string | null) => {
    if (!id || id === view.V_Place) return
    const next = registry.views.find((v) => v.V_Key === `${id}.${view.V_Model}`) ?? registry.views.find((v) => v.V_Key.startsWith(`${id}.`))
    if (next) void switchView?.(next.V_Key).catch(() => setNotice("Could not load this city."))
  }

  const changeModel = (name: string) => {
    window.clearTimeout(reset.current)
    setNotice("")
    const token = ++operation.current
    if (name === selected && !attempt) return
    const next = models.find((m) => m.name === name)
    if (next) {
      setAttempt(name)
      void switchView?.(next.key).then(() => {
        if (operation.current === token) setAttempt(null)
      }, () => {
        if (operation.current !== token) return
        setAttempt(null)
        setNotice(`Could not load ${name}.`)
      })
      return
    }
    setAttempt(name)
    setNotice(`${name} images are unavailable for this city.`)
    reset.current = window.setTimeout(() => setAttempt(null), BOUNCE_MS)
  }

  return (
    <div data-part="view-controls">
      <div data-part="city-control">
        {heading}
        <Combobox label="City" options={cityOptions} value={view.V_Place} onValueChange={changeCity} />
      </div>
      {tools}
      <div data-part="model-control">
        <SlideSwitch label="Image model" options={stops} value={attempt ?? selected} orientation={verticalModel ? "vertical" : "horizontal"} onValueChange={changeModel} />
        <span className="sr-only" role="status">{notice}</span>
      </div>
    </div>
  )
}
