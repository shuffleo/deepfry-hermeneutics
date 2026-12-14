#!/usr/bin/env bash
# Builds the two git-ignored Python environments the analysis runs in. See analysis/README.md.
#   analysis/.venv         measure.py (metrics)
#   analysis/ground/.venv  run.py (RAM++ tags, Grounding DINO boxes); RAM++ pins old libraries, so it stands apart
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v uv >/dev/null; then
  echo "uv is required: https://docs.astral.sh/uv/getting-started/installation/" >&2
  exit 1
fi

# PyTorch's CPU wheels live on their own index; best-match lets every other package come from PyPI.
install() {
  uv venv --allow-existing --python 3.12 "$1/.venv"
  uv pip install --python "$1/.venv/bin/python" --index-strategy unsafe-best-match -r "$1/requirements.txt"
}

install .
install ground
# RAM++'s code, without its own loose pins on torch and transformers.
uv pip install --python ground/.venv/bin/python --no-deps \
  "ram @ git+https://github.com/xinyu1205/recognize-anything@7cb804a8609e9f4b1a50b7f31436d2df40bb9481"
