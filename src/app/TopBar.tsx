import { useEditor } from "./context"
import { AboutDialog, AboutKey } from "./transport/AboutKey"
import { DevKeySlot } from "./transport/DevKeySlot"

// L2, L6: the title on the left and About on the right, with the developer mode key beside it on phones. The short
// layout has no top bar; its title stays for screen readers and its keys move to the transport.
export function TopBar() {
  const { layout } = useEditor().arrangement
  return (
    <>
      <header data-region="top">
        <h1 translate="no">HK-Maxxing</h1>
        {layout !== "short" && (
          <div data-slot="keys">
            <AboutKey />
            {layout === "phone" && <DevKeySlot />}
          </div>
        )}
      </header>
      <AboutDialog />
    </>
  )
}
