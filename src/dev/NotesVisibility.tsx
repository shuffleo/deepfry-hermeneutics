import { useLayoutEffect } from "react"
import { useDevMode } from "./mode"

export default function NotesVisibility({ onChange }: { onChange: (on: boolean) => void }) {
  const on = useDevMode()
  useLayoutEffect(() => onChange(on), [on, onChange])
  return null
}
