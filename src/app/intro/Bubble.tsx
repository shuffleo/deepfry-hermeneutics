import { Message, MessageContent } from "@/vendor/prompt-kit/message"

// The sent prompt in the thread, as prompt-kit's user message, with the composer's corners (IN20). Its fill is a layer
// of its own, so the prompt's text can move in from the composer before the fill fades in around it (IN17). It stays
// over the reply as it moves.
export function Bubble({ text }: { text: string }) {
  return (
    <Message className="relative z-[1] justify-end">
      <MessageContent data-part="bubble" className="relative isolate max-w-[80%] text-base">
        <span data-layer="fill" aria-hidden="true" className="bg-secondary absolute inset-0 -z-10" />
        {text}
      </MessageContent>
    </Message>
  )
}
