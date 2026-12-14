// AX3: one polite live region for the intro, which says each send.
export function Announcer({ text }: { text: string }) {
  return (
    <div role="status" aria-atomic="true" className="sr-only">
      {text}
    </div>
  )
}
