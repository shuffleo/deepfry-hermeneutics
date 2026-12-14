import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { isProductionBuild } from "./scripts/media/paths.ts"
import { chunkReport } from "./vite-plugins/chunk-report.ts"
import { devWrite } from "./vite-plugins/dev-write.ts"

export default defineConfig({
  plugins: [react(), tailwindcss(), devWrite(), chunkReport()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  // Production builds of the Pages production branch leave out test views and the /dev/ pages.
  define: { "import.meta.env.VITE_HK_PRODUCTION": JSON.stringify(String(isProductionBuild())) },
  build: {
    target: "es2023",
    // TL7, OT8: the demo timelines and the stack-grid outro are pages of their own on previews and `pnpm dev`, never on
    // the production branch.
    rollupOptions: {
      input: {
        index: path.resolve(import.meta.dirname, "index.html"),
        ...(isProductionBuild()
          ? {}
          : {
              demo: path.resolve(import.meta.dirname, "demo/index.html"),
              "demo-reel": path.resolve(import.meta.dirname, "demo/reel/index.html"),
              "demo-outro": path.resolve(import.meta.dirname, "demo/outro/index.html"),
            }),
      },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
})
