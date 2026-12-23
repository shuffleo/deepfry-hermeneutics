export const SEED_PROMPT =
  "A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing."

export const HARDER_PROMPT =
  "Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong"

export function promptFor(round: number): string {
  return round === 1 ? SEED_PROMPT : HARDER_PROMPT
}
