import { lazy, Suspense } from "react"
import { devPage } from "@/dev/flag"
import { unreachable } from "@/model/unreachable"

// The kit's Spec Mono faces that the editor's first paint draws with.
const KIT_FONTS = [200, 300, 400, 500].map((w) => `/fonts/spec-mono-${w}-core.woff2`)

function preloadKitFonts() {
  for (const href of KIT_FONTS) {
    if (document.head.querySelector(`link[rel="preload"][href="${href}"]`)) continue
    const link = Object.assign(document.createElement("link"), { rel: "preload", as: "font", type: "font/woff2", href, crossOrigin: "anonymous" })
    document.head.append(link)
  }
}

const Editor = lazy(() => {
  preloadKitFonts()
  return import("./Editor")
})
const ContactSheet = lazy(() => import("@/dev/ContactSheet"))
const Clips = lazy(() => import("@/dev/Clips"))

function Page() {
  const page = devPage(location.pathname)
  switch (page) {
    case null:
      return <Editor />
    case "contact-sheet":
      return <ContactSheet />
    case "clips":
      return <Clips />
    default:
      return unreachable(page)
  }
}

export function App() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
