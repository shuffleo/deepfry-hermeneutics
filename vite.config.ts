import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { isProductionBuild } from "./scripts/media/paths.ts"
import { chunkReport } from "./vite-plugins/chunk-report.ts"
import { devWrite } from "./vite-plugins/dev-write.ts"
import { dropDevPublic } from "./vite-plugins/launch.ts"

export default defineConfig(({ command }) => {
  const production = isProductionBuild()
  if (command === "build") {
    // Workers Builds' log shows which branch variable this read, so the variable's name is checked on every deploy.
    console.log(`hk: developer mode ${production ? "compiled out" : "kept"} (WORKERS_CI_BRANCH=${process.env.WORKERS_CI_BRANCH ?? "unset"}, HKM_PRODUCTION=${process.env.HKM_PRODUCTION ?? "unset"})`)
  }
  return {
    plugins: [react(), tailwindcss(), devWrite(), chunkReport(), ...(production ? [dropDevPublic()] : [])],
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "src") },
    },
    // DV9: false in the production build, the Workers Builds deploy of main, so every branch behind it compiles out.
    define: { __HK_DEVMODE__: JSON.stringify(!production) },
    build: {
      target: "es2023",
      // TL7: the demo timelines are pages of their own on previews and `pnpm dev`, never on the production branch.
      rollupOptions: {
        input: {
          index: path.resolve(import.meta.dirname, "index.html"),
          ...(production
            ? {}
            : { demo: path.resolve(import.meta.dirname, "demo/index.html"), "demo-reel": path.resolve(import.meta.dirname, "demo/reel/index.html") }),
        },
      },
    },
    preview: {
      port: 4173,
      strictPort: true,
    },
  }
})
