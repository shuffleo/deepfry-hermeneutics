import { Button } from "@/kit/ui/button"
import { Hardware } from "@/kit/ui/hardware"
import { useSettings } from "@/settings/store"
import icons from "./icons/icons.json"
import { Icon, type IconName } from "./icons/Icon"
import { Keymap } from "./keymap"
import { Transport } from "./transport/Transport"
import { useView } from "./view"
import "./editor.css"

// The editor shell. pr-03 lays out the stage, timeline and inspector; until then it shows the kit with every icon.
export default function Editor() {
  const s = useSettings()
  const view = useView(location.search)
  return (
    <Hardware data-kit="sheet" keyColor={{ l: s["look.keyL"], c: s["look.keyC"], h: s["look.keyH"] }}>
      <header data-kit="masthead">
        <h1>HK-Maxxing</h1>
        {view.status === "ready" && (
          <p data-view={view.view.manifest.view.V_Key} data-mode={view.view.manifest.view.V_Mode}>
            {view.view.manifest.view.V_Label}
          </p>
        )}
        {view.status === "error" && <p role="alert">{view.error}</p>}
      </header>
      <ul data-part="icons" aria-label="Icons">
        {(icons.names as IconName[]).map((name) => (
          <li key={name}>
            <Button data-size="icon" aria-label={name.replaceAll("_", " ")} title={name}>
              <Icon name={name} />
            </Button>
          </li>
        ))}
      </ul>
      <Transport />
      <Keymap />
    </Hardware>
  )
}
