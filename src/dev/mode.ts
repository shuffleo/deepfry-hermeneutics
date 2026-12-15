import { useSyncExternalStore } from "react"
import { DEVMODE_KEY } from "@/settings/storage"
import { settingsStore } from "@/settings/store"

function readOn(): boolean {
  try {
    const saved = localStorage.getItem(DEVMODE_KEY)
    if (saved === "on" || saved === "off") return saved === "on"
  } catch {
    // Private browsing can refuse reads; dev.paneOpen decides.
  }
  return settingsStore().get()["dev.paneOpen"]
}

function saveOn(on: boolean) {
  try {
    localStorage.setItem(DEVMODE_KEY, on ? "on" : "off")
  } catch {
    // Private browsing can refuse writes; the key still works for this visit.
  }
}

// One state for the developer mode key wherever the arrangement puts it, and for Record, which shows with it.
let on: boolean | undefined
const listeners = new Set<() => void>()
export const devMode = {
  get: () => (on ??= readOn()),
  set(next: boolean) {
    on = next
    saveOn(next)
    for (const l of listeners) l()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

export const useDevMode = () => useSyncExternalStore(devMode.subscribe, devMode.get)
