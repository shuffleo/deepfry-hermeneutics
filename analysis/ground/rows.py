"""The JSON layout run.py and review.py share, without run.py's model imports."""

from __future__ import annotations

import json


def lines(obj: dict, rows: tuple[str, ...]) -> str:
    """Pretty JSON with one line per row of each listed array, so a rerun's diff reads per box."""
    parts = []
    for key, value in obj.items():
        if key in rows:
            body = ",\n".join("    " + json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in value)
            parts.append(f'  "{key}": [\n{body}\n  ]' if value else f'  "{key}": []')
        else:
            text = json.dumps(value, ensure_ascii=False, indent=2).replace("\n", "\n  ")
            parts.append(f'  "{key}": {text}')
    return "{\n" + ",\n".join(parts) + "\n}\n"
