// Vendored from spec-01@b8f91b6 by scripts/vendor.ts. Change scripts/vendor/spec-01.json and rerun it; do not edit.
import { Toggle } from "@ui-sdk/react/toggle"
import { Toolbar as SdkToolbar, ToolbarButton, ToolbarSeparator } from "@ui-sdk/react/toolbar"
import { Icon, type IconName } from "@/kit/ui/icon"

function ToolbarGroup({
  label,
  toggles,
}: {
  label: string
  toggles: { label: string; icon: IconName; pressed?: boolean }[]
}) {
  return (
    <SdkToolbar data-kit="toolbar" aria-label={label}>
      {toggles.map((toggle) => (
        <Toggle
          key={toggle.label}
          data-kit="toggle"
          aria-label={toggle.label}
          defaultPressed={toggle.pressed}
        >
          <Icon name={toggle.icon} />
        </Toggle>
      ))}
      <ToolbarSeparator data-kit="separator" />
      <ToolbarButton data-kit="toggle" aria-label="Clear formatting">
        <Icon name="erase" />
      </ToolbarButton>
    </SdkToolbar>
  )
}

export { ToolbarGroup }
