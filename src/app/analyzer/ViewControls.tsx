import { useEffect, useRef, useState, type ReactNode } from "react"
import { Combobox } from "@/kit/ui/combobox"
import { SlideSwitch } from "@/kit/ui/slide-switch"
import type { Model, ViewKey } from "@/model/types"
import { useEditor } from "../context"
import "./view-controls.css"

const MODEL_NAMES = ["Gemini", "ChatGPT", "Qwen"]
const BOUNCE_MS = 230
const UPCOMING_CITIES = { value: "__upcoming-cities", label: "More coming soon...", disabled: true }

function modelName(model: Model) {
  switch (model.M_Vendor.toLowerCase()) {
    case "google": return "Gemini"
    case "openai": return "ChatGPT"
    case "alibaba": return "Qwen"
    default: return model.M_Label
  }
}

function openView(key: ViewKey) {
  const url = new URL(location.href)
  url.searchParams.set("v", key)
  url.searchParams.set("intro", "skip")
  location.assign(url)
}

export function ViewControls({ heading, tools }: { heading?: ReactNode; tools?: ReactNode }) {
  const { registry, manifest: { view }, arrangement } = useEditor()
  const [attempt, setAttempt] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const reset = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(reset.current), [])
  if (!registry) return <>{heading}{tools}</>

  const currentModel = registry.models.find((m) => m.M_Id === view.V_Model)
  const selected = currentModel ? modelName(currentModel) : "Gemini"
  const verticalModel = arrangement.layout === "split" && arrangement.device !== "phone"
  const cities = registry.places.filter((p) => registry.views.some((v) => v.V_Key.startsWith(`${p.P_Id}.`)))
  const cityOptions = [...cities.map((p) => ({ value: p.P_Id, label: p.P_Label, disabled: false })), UPCOMING_CITIES]
  const models = registry.models.flatMap((model) => {
    const available = registry.views.find((v) => v.V_Key === `${view.V_Place}.${model.M_Id}`)
    return available ? [{ name: modelName(model), key: available.V_Key }] : []
  })
  const stops = [...new Set([...MODEL_NAMES, ...models.map((m) => m.name)])]

  const changeCity = (id: string | null) => {
    if (!id || id === view.V_Place) return
    const next = registry.views.find((v) => v.V_Key === `${id}.${view.V_Model}`) ?? registry.views.find((v) => v.V_Key.startsWith(`${id}.`))
    if (next) openView(next.V_Key)
  }

  const changeModel = (name: string) => {
    window.clearTimeout(reset.current)
    setNotice("")
    if (name === selected) {
      setAttempt(null)
      return
    }
    const next = models.find((m) => m.name === name)
    if (next) {
      openView(next.key)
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
