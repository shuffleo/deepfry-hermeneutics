// Vendored from spec-01@b8f91b6 by scripts/vendor.ts. Change scripts/vendor/spec-01.json and rerun it; do not edit.
import { Combobox as SdkCombobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList, ComboboxTrigger } from "@ui-sdk/react/combobox"
import { Icon } from "@/kit/ui/icon"

type ComboboxOption = { value: string; label: string; disabled?: boolean }

function Combobox({ label, options, value, onValueChange }: {
  label: string
  options: ComboboxOption[]
  value: string | null
  onValueChange: (value: string | null) => void
}) {
  return (
    <SdkCombobox data-kit="field" items={options} value={value} onValueChange={onValueChange} itemToLabel={(key) => options.find((option) => option.value === key)?.label ?? key}>
      <ComboboxLabel data-kit="label">{label}</ComboboxLabel>
      <div data-kit="input-group">
        <ComboboxInput data-kit="input" placeholder="Search…" />
        <ComboboxTrigger data-kit="input-addon" aria-label={`Show ${label.toLowerCase()}`}>
          <Icon name="chevron-down" />
        </ComboboxTrigger>
      </div>
      <ComboboxContent data-kit="popup" data-part="combobox-popup" data-screen align="start">
        <ComboboxEmpty data-kit="empty">No matches.</ComboboxEmpty>
        <ComboboxList>
          {(state) => (state.items as ComboboxOption[]).map((option) => (
            <ComboboxItem key={option.value} value={option.value} label={option.label} disabled={option.disabled} data-kit="option">
              {option.label}
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </SdkCombobox>
  )
}

export { Combobox }
