import { useLayoutEffect, useRef } from "react"
import type { Frame } from "@/model/types"
import { imageName } from "./Reveal"

export function ImagePreview({ frame, onClose }: { frame: Frame; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialog.current!
    // showModal makes the chat inert and restores focus to the opener on close.
    // Tap doesn't focus buttons in every browser, so the opener focuses itself.
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      data-part="image-preview"
      aria-label={`Preview: ${imageName(frame)}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={onClose}
      className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-black/90"
    >
      <button type="button" aria-label="Close image preview" className="focus-visible:outline-ring block cursor-zoom-out rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4">
        <img src={`/media/${frame.F_Src.full}`} alt={imageName(frame)} className="max-h-[92dvh] w-auto max-w-[94vw] rounded-2xl object-contain" />
      </button>
    </dialog>
  )
}
