import type { CSSProperties } from "react"
import * as paths from "./paths"

export type IconName = keyof typeof paths

type Props = { size?: number; label?: string; className?: string; style?: CSSProperties }

// LK4: Material Symbols Outlined at weight 300 and optical size 24, drawn at 24 px. The inline size wins over
// any kit rule that shrinks a part's svg.
export function SvgIcon({ path, size = 24, label, className, style }: Props & { path: string }) {
  return (
    <svg
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ width: size, height: size, flex: "none", ...style }}
    >
      <path d={path} />
    </svg>
  )
}

export function Icon({ name, ...props }: Props & { name: IconName }) {
  const path = (paths as Record<string, string>)[name]
  if (!path) throw new Error(`no icon named "${name}" in src/app/icons/icons.json`)
  return <SvgIcon path={path} {...props} />
}
