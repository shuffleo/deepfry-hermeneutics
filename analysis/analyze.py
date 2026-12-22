"""Run image analysis for every source view, or for a selected source view."""

import argparse
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def source_views(content: Path) -> list[str]:
    return [
        file.parent.name for file in sorted(content.glob("*/view.json"))
        if not json.loads(file.read_text()).get("V_From")
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--view", help="Only analyze this source view")
    args = parser.parse_args()
    views = source_views(ROOT / "content")
    if args.view and args.view not in views:
        parser.error(f"{args.view!r} is not a source view")
    if not views:
        parser.error("No source views were found")
    for view in [args.view] if args.view else views:
        subprocess.run(["analysis/.venv/bin/python", "analysis/measure.py", "--view", view], cwd=ROOT, check=True)
        subprocess.run(["analysis/ground/.venv/bin/python", "analysis/ground/run.py", "--view", view], cwd=ROOT, check=True)
    print("Review and apply the proposals before building the web manifests.")


if __name__ == "__main__":
    main()
