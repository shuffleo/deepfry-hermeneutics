import { bool, defineRows, ms, num, opt, times } from "../spec.ts"

export const rows = defineRows({
  "play.touchKey": bool("TR1", "Play/Stop key", true),
  "hold.ms": num("TR2", "Hold to shuttle", ms(1500, 10, 200), 500),
  "shuttle.minRate": num("TR3", "Shuttle start rate", times(1, 16, 0.5), 2),
  "shuttle.maxRate": num("TR3", "Shuttle top rate", times(1, 32, 0.5), 8),
  "shuttle.rampMs": num("TR3", "Shuttle ramp", ms(5000, 50), 1500),
  "shuttle.release": opt("TR4", "Shuttle release", ["next", "nearest"], "next"),
  "play.loop": bool("TR6", "Loop", false),
  "play.frameMs": num("TR7", "Frame hold", ms(5000, 50, 500), 1000),
  "image.fadeMs": num("TR7", "Crossfade", ms(1000, 10), 150),
})
