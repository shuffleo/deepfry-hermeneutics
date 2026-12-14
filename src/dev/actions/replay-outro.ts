import { replayOutro } from "@/app/intro/machine"
import type { PaneAction } from "../actions"

export const action: PaneAction = { group: "Intro", title: "Replay outro", run: replayOutro }
