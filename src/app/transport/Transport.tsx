import { inSlot } from "../parts"
import { TRANSPORT, TRANSPORT_SLOTS } from "./parts"

// The three-slot row that transport parts fill; pr-03 gives it TR1's layout.
export function Transport() {
  return (
    <div data-part="transport">
      {TRANSPORT_SLOTS.map((slot) => (
        <div key={slot} data-slot={slot}>
          {inSlot(TRANSPORT, slot).map(({ order, Component }) => (
            <Component key={order} />
          ))}
        </div>
      ))}
    </div>
  )
}
