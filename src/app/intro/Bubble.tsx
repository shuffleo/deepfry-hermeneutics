import { Message, MessageContent } from "@/vendor/prompt-kit/message"

// The sent prompt in the thread, as prompt-kit's user message. It stays over the reply as it moves in from the
// composer.
export function Bubble({ text }: { text: string }) {
  return (
    <Message className="relative z-[1] justify-end">
      <MessageContent data-part="bubble" className="max-w-[80%] text-base">
        {text}
      </MessageContent>
    </Message>
  )
}
