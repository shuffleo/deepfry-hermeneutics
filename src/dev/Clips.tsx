import { formatAnchor } from "@/model/anchor"
import { round, type Transition } from "@/model/types"
import { useView } from "@/app/view"
import "./pages.css"

const VIEW = "test.synthetic"
// The 3 s default, and the 2 s and 5 s transitions test.synthetic re-times.
const SHOWN = [1, 10, 30]

const R = (n: number) => formatAnchor({ round: round(n), pos: 0 })

// /dev/clips/: three synthetic clips, a stand-in judged only on whether they move and grain enough to stress
// playback the way a Kling morph would.
export default function Clips() {
  const state = useView(`?v=${VIEW}`)
  const clips = state.status === "ready" && state.view.manifest.view.V_Key === VIEW ? state.view.manifest.transitions.filter((t) => SHOWN.includes(t.T_From)) : []

  return (
    <main data-dev-page="clips">
      <header>
        <h1>Synthetic clips</h1>
        <p>
          A crossfade under a 4% push-in and a slow pan, with temporal grain and the frame code in the bottom 8 rows. Judge only whether they move and grain enough
          to stress playback the way a Kling morph would.
        </p>
      </header>
      {state.status === "error" && <p role="alert">{state.error}</p>}
      {state.status === "ready" && !clips.length && <p role="alert">{VIEW} is not in this build's registry; run pnpm media:synthetic</p>}
      <div data-clips>
        {clips.map((t) => (
          <ClipFigure key={t.T_From} t={t} />
        ))}
      </div>
    </main>
  )
}

function ClipFigure({ t }: { t: Transition }) {
  const clip = t.T_Clip!
  return (
    <figure>
      <video src={`/media/${clip.C_Src.fwd}`} width={clip.C_W / 3} height={clip.C_H / 3} muted loop playsInline autoPlay controls preload="auto" />
      <figcaption>
        {R(t.T_From)}→{R(t.T_From + 1)} · {(t.T_Ms / 1000).toFixed(1)} s · {clip.C_Frames} frames · {clip.C_W} × {clip.C_H} at {clip.C_Fps} fps
      </figcaption>
    </figure>
  )
}
