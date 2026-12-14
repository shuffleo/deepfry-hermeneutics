import { replayIntro } from "@/app/intro/machine"
import type { PaneAction } from "../actions"

export const action: PaneAction = { group: "Intro", title: "Replay intro", run: replayIntro }
