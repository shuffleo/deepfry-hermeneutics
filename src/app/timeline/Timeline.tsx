import { PageWheel } from "./PageWheel"

// TL1: the page wheel is the analyzer's only timeline, on every device. The strip and the reel live on at /demo/.
export function Timeline() {
  return (
    <div data-region="timeline" data-part="timeline">
      <PageWheel />
    </div>
  )
}
