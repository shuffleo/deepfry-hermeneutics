import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [react()],
  // Units run as `pnpm dev` does, with developer mode compiled in; vite.config.ts sets it false for production.
  define: { __HK_DEVMODE__: "true" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts", "vite-plugins/**/*.test.ts"],
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
})
