#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD

usage() {
  echo "Usage: bash analysis/runpod.sh setup|verify|run [hk.nano-banana-pro|hk.gpt-image|hk.krea]"
  echo "Run state defaults to /workspace/deepfry-analysis (override with HKM_RUN_DIR)."
}

case "${1:-}" in
  setup|verify) [[ $# == 1 ]] || { usage >&2; exit 2; } ;;
  run) [[ $# -le 2 ]] || { usage >&2; exit 2; } ;;
  -h|--help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac

views=(hk.nano-banana-pro hk.gpt-image hk.krea)
case "${2:-}" in
  "") ;;
  hk.nano-banana-pro|hk.gpt-image|hk.krea) views=("$2") ;;
  *) usage >&2; exit 2 ;;
esac

if [[ $1 == verify ]]; then
  exec python3 analysis/colab_restore.py --root "$root"
fi

state=${HKM_RUN_DIR:-/workspace/deepfry-analysis}
mkdir -p "$state"
state=$(cd "$state" && pwd)
export HF_HOME="$state/cache/huggingface"
export UV_CACHE_DIR="$state/cache/uv"

if [[ $1 == setup ]]; then
  bash analysis/colab_setup.sh
  exit
fi

python3 analysis/colab_restore.py --root "$root"
python=analysis/ground/.venv/bin/python
"$python" -c 'import torch; assert torch.cuda.is_available(), "CUDA unavailable"; print(torch.cuda.get_device_name())'
mkdir -p "$state/logs"
exec > >(tee -a "$state/logs/$(date -u +%Y%m%dT%H%M%SZ)-$$.log") 2>&1
for view in "${views[@]}"; do
  "$python" -u analysis/ground/run.py --view "$view" --device cuda --checkpoint-dir "$state/checkpoints"
  output="$state/results/$view"
  mkdir -p "$output"
  cp -R "content/$view/proposals" "$output/"
  "$python" -u analysis/ground/review.py sheets --view "$view" --out "$output/sheets"
done
