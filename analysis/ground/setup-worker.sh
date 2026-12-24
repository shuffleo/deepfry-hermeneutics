#!/usr/bin/env bash
# Grounding only; leaves the existing CPU, metrics and Colab environments alone.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)

if [[ $# != 2 || ( $1 != cpu && $1 != cuda ) ]]; then
  echo "Usage: bash analysis/ground/setup-worker.sh cpu|cuda /absolute/path/to/new-venv" >&2
  exit 2
fi
device=$1
venv=$2
if [[ "$venv" != /* || -e "$venv" || -L "$venv" ]]; then
  echo "Choose a new absolute venv path (on WSL's Linux filesystem for CUDA)." >&2
  exit 2
fi
command -v uv >/dev/null || { echo "Install uv first: https://docs.astral.sh/uv/" >&2; exit 1; }

if [[ "$device" == cuda ]]; then
  if [[ $(uname -m) != x86_64 || $(uname -r) != *microsoft*WSL2* ]]; then
    echo "The CUDA worker setup targets Ubuntu x86_64 on WSL2." >&2
    exit 1
  fi
  if command -v nvidia-smi >/dev/null; then
    nvidia-smi
  else
    /usr/lib/wsl/lib/nvidia-smi
  fi
fi

uv venv --python 3.12.13 "$venv"
python="$venv/bin/python"
if [[ "$device" == cuda ]]; then
  # Official paired releases with native Blackwell support.
  uv pip install --python "$python" --index-url https://download.pytorch.org/whl/cu128 \
    'torch==2.7.1+cu128' 'torchvision==0.22.1+cu128'
elif [[ $(uname -s) == Darwin ]]; then
  uv pip install --python "$python" 'torch==2.5.1' 'torchvision==0.20.1'
else
  uv pip install --python "$python" --index-url https://download.pytorch.org/whl/cpu \
    'torch==2.5.1+cpu' 'torchvision==0.20.1+cpu'
fi

requirements=$(mktemp)
trap 'rm -f -- "$requirements"' EXIT
"$python" - "$here/requirements.txt" > "$requirements" <<'PY'
import sys
from pathlib import Path

for raw in Path(sys.argv[1]).read_text().splitlines():
    line = raw.strip()
    if line and not line.startswith(("#", "--", "torch==", "torchvision==")):
        print(line)
PY
uv pip install --python "$python" -r "$requirements"
ram_pin=$("$python" - "$here/models.lock.json" <<'PY'
import json
import sys
from pathlib import Path

pin = json.loads(Path(sys.argv[1]).read_text())["tagCode"]
print(f"{pin['package']} @ git+{pin['repo']}@{pin['revision']}")
PY
)
uv pip install --python "$python" --no-deps "$ram_pin"

if [[ "$device" == cuda ]]; then
  "$python" - <<'PY'
import torch
import torchvision

assert torch.cuda.is_available(), "CUDA unavailable; check the Windows driver and WSL2"
assert torch.cuda.get_device_capability() == (12, 0), "Expected an sm_120 Blackwell device"
assert "sm_120" in torch.cuda.get_arch_list(), "PyTorch build lacks native sm_120 kernels"
x = torch.ones((16, 16), device="cuda")
assert (x @ x)[0, 0].item() == 16
boxes = torch.tensor([[0., 0., 1., 1.]], device="cuda")
assert torchvision.ops.nms(boxes, x[0, :1], 0.5).item() == 0
print(torch.cuda.get_device_name(), torch.__version__, torchvision.__version__, torch.version.cuda)
PY
fi
"$python" "$here/run.py" --device "$device" --threads 4 --profile
echo "Worker Python: $python. Run batch.py benchmark before planning production jobs."
