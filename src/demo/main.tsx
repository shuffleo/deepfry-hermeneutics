import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@/styles/global.css"
import { Demo } from "./Demo"

// TL7: /demo/ shows the strip and /demo/reel/ the reel, on previews and `pnpm dev`.
const mode = location.pathname.startsWith("/demo/reel") ? "reel" : "strip"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo mode={mode} />
  </StrictMode>,
)
