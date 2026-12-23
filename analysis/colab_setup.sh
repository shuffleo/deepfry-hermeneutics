#!/usr/bin/env bash
# Free GPU runtime only. Keep exact package versions and weight locks;
# select the CUDA wheel of the same PyTorch/torchvision release.
set -euo pipefail
cd "$(dirname "$0")"
command -v nvidia-smi >/dev/null && nvidia-smi
python -m pip install uv
for target in . ground; do
  uv venv --allow-existing --python 3.12 "$target/.venv"
  sed -e 's@https://download.pytorch.org/whl/cpu@https://download.pytorch.org/whl/cu121@' -e 's/+cpu/+cu121/g' "$target/requirements.txt" > "/tmp/maxx-$(basename "$target")-requirements.txt"
  uv pip install --python "$target/.venv/bin/python" --index-strategy unsafe-best-match -r "/tmp/maxx-$(basename "$target")-requirements.txt"
done
uv pip install --python ground/.venv/bin/python --no-deps "ram @ git+https://github.com/xinyu1205/recognize-anything@7cb804a8609e9f4b1a50b7f31436d2df40bb9481"
