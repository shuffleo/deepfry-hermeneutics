import { gsap } from "gsap"
import { SplitText } from "gsap/SplitText"

gsap.registerPlugin(SplitText)

export { gsap, SplitText }
export type Motion = { gsap: typeof gsap; SplitText: typeof SplitText }
