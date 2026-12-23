import { rows as a11y } from "./rows/a11y.ts"
import { rows as about } from "./rows/about.ts"
import { rows as analysis } from "./rows/analysis.ts"
import { rows as annotate } from "./rows/annotate.ts"
import { rows as boxes } from "./rows/boxes.ts"
import { rows as delight } from "./rows/delight.ts"
import { rows as devmode } from "./rows/devmode.ts"
import { rows as vcr } from "./rows/vcr.ts"
import { rows as hover } from "./rows/hover.ts"
import { rows as intro } from "./rows/intro.ts"
import { rows as layout } from "./rows/layout.ts"
import { rows as look } from "./rows/look.ts"
import { rows as loupe } from "./rows/loupe.ts"
import { rows as media } from "./rows/media.ts"
import { rows as outro } from "./rows/outro.ts"
import { rows as panel } from "./rows/panel.ts"
import { rows as timeline } from "./rows/timeline.ts"
import { rows as transport } from "./rows/transport.ts"
import { rows as zoom } from "./rows/zoom.ts"
import { collectRows, type ValueOf } from "./spec.ts"

// One entry per tunable row of the decision register, in its order. Each area file under rows/ holds its rows and
// their defaults. The list is static because Node reads it too, through Playwright, the scripts and the Vite config;
// settings.test.ts fails when a file under rows/ is missing from it.
export const registry = collectRows({
  layout,
  look,
  timeline,
  transport,
  media,
  loupe,
  zoom,
  hover,
  vcr,
  intro,
  outro,
  panel,
  analysis,
  boxes,
  devmode,
  annotate,
  about,
  delight,
  a11y,
})

export type Registry = typeof registry
export type SettingKey = keyof Registry
export type Settings = { -readonly [K in SettingKey]: ValueOf<Registry[K]> }

export const SETTING_KEYS = Object.keys(registry) as SettingKey[]
