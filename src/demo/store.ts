import { useSyncExternalStore } from "react"
import { devFlag } from "@/dev/flag"
import { createDemoStore, type DemoSettings, type DemoStore } from "./settings"

let shared: DemoStore | undefined

export function demoStore(): DemoStore {
  shared ??= createDemoStore({ devmode: devFlag(location.search) })
  return shared
}

export function useDemoSettings(store: DemoStore = demoStore()): Readonly<DemoSettings> {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
