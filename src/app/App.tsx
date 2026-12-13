import { lazy, Suspense } from "react"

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

export function App() {
  return (
    <Suspense fallback={null}>
      <Editor />
    </Suspense>
  )
}
