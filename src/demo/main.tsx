import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@/styles/global.css"
import { Demo, type DemoPage } from "./Demo"

// TL7: /demo/ shows the strip and /demo/reel/ the reel, and OT8: /demo/outro/ the stack-grid outro, on previews and
// `pnpm dev`.
const page: DemoPage = location.pathname.startsWith("/demo/reel") ? "reel" : location.pathname.startsWith("/demo/outro") ? "outro" : "strip"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo page={page} />
  </StrictMode>,
)
