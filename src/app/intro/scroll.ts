// The old glide capped visible motion at 2 turns/s. The sinusoidal pass peaks at
// π/2 times its average speed (about 11.5 turns/s at 44 chats in 6 seconds).
export function scrollProgress(progress: number) {
  return (1 - Math.cos(Math.PI * progress)) / 2
}

export function scrollVelocity(progress: number, turns: number, durationMs: number) {
  return (Math.PI / 2) * Math.sin(Math.PI * progress) * turns * 1000 / durationMs
}
