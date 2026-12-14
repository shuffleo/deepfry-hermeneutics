import { defineRows, opt } from "../spec.ts"

export const rows = defineRows({
  "metrics.similarity": opt("PN4", "Similarity direction", ["ssim", "inverse"], "ssim"),
})
