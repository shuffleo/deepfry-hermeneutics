#!/usr/bin/env bash
# Convert stills/01.jpeg … stills/50.jpeg to stills/webp/NN.webp at native resolution.
# JPEGs stay the masters. Safe to rerun: each output is rewritten from its master.
#
# Requires cwebp (Debian/Ubuntu: apt install webp). Output bytes are stable for a
# given libwebp version; they were generated with libwebp 1.3.2.
set -euo pipefail

QUALITY=95
COUNT=50

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
src="$root/stills"
out="$src/webp"

command -v cwebp >/dev/null || { echo "cwebp not found (apt install webp)" >&2; exit 1; }

mkdir -p "$out"

for i in $(seq -w 1 "$COUNT"); do
  [[ -f "$src/$i.jpeg" ]] || { echo "missing master: $src/$i.jpeg" >&2; exit 1; }
done

convert_one() {
  local i="$1" tmp
  tmp="$(mktemp "$out/.$i.XXXXXX.webp")"
  # -sharp_yuv keeps thin glyph and grid edges crisp through RGB→YUV;
  # -metadata none drops the JPEG's C2PA manifest, which stays on the master.
  cwebp -quiet -q "$QUALITY" -m 6 -sharp_yuv -metadata none \
    "$src/$i.jpeg" -o "$tmp"
  mv -f "$tmp" "$out/$i.webp"
}
export -f convert_one
export src out QUALITY

seq -w 1 "$COUNT" | xargs -P "$(nproc)" -I{} bash -c 'convert_one "$@"' _ {}

echo "wrote $COUNT files to $out"
