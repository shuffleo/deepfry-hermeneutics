// The engine's only time source, so tests can drive it frame by frame.
export type Clock = {
  now(): number
  // Runs fn once on the next display frame with that frame's time; returns a cancel.
  frame(fn: (now: number) => void): () => void
}

export const rafClock: Clock = {
  now: () => performance.now(),
  frame(fn) {
    const id = requestAnimationFrame(fn)
    return () => cancelAnimationFrame(id)
  },
}
