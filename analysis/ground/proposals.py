"""Render checkpoint payloads in the existing proposal format, without model imports."""

import hashlib
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from rows import lines
from taxonomy import normalized_name, prompts_for, ram_targets, review_rubric


def anchor(round_: int) -> str:
    return f"R{round_:02d}"


def color_of(label_id: str, palette: list[str]) -> str:
    return palette[int(hashlib.sha256(label_id.encode()).hexdigest(), 16) % len(palette)]


def proposal_run(taxonomy, taxonomy_hash, lock, config, profile):
    t, c, k, d = (lock[key] for key in ("tagger", "tagCode", "tagTokenizer", "detector"))
    run = {
        "D_Tagger": f"{t['repo']}@{t['revision']}:{t['weights']}",
        "D_TagCode": f"{c['repo'].removeprefix('https://github.com/')}@{c['revision']}",
        "D_TagSize": config["tagSize"],
        "D_TagTok": f"{k['repo']}@{k['revision']}",
        "D_Detector": f"{d['repo']}@{d['revision']}:{d['weights']}",
        "D_BoxThr": config["boxThreshold"],
        "D_TextThr": config["textThreshold"],
        "D_NmsIou": config["nmsIou"],
        "D_MaxArea": config["maxBoxArea"],
        "D_Distract": {key: phrases[1:] for key, phrases in prompts_for(taxonomy) if len(phrases) > 1},
        "D_Prompts": {key: phrases[0] for key, phrases in prompts_for(taxonomy)},
        "D_Taxonomy": taxonomy_hash,
        "D_Libs": profile["libs"],
        "D_Device": profile["device"],
        "D_At": datetime.now(ZoneInfo("Asia/Hong_Kong")).isoformat(timespec="seconds"),
    }
    if config.get("tileTags"):
        run["D_TileTags"] = sorted(config["tileTags"])
    return run


def write_proposals(out: Path, taxonomy, taxonomy_hash, lock, config, profile, frames) -> None:
    run = proposal_run(taxonomy, taxonomy_hash, lock, config, profile)
    targets = ram_targets(taxonomy)
    count_labels = [
        {
            "L_Id": t["id"], "L_Name": t["en"], "L_NameHant": t["zh"], "L_Category": t["category"],
            "L_Kind": "count", "L_Src": "hand", "L_Prompt": t["prompt"], "L_Color": color_of(t["id"], config["palette"]),
        }
        for t in taxonomy
    ]
    tag_labels, events, frame_tags = {}, [], []
    for r, digest, tags, boxes in frames:
        for box in boxes:
            events.append({
                "S_Label": box["S_Label"], "S_At": box["S_At"],
                "S_Box": {key: box["S_Box"][key] for key in ("x", "y", "w", "h")},
                "S_Conf": box["S_Conf"], "S_Src": box["S_Src"],
            })
        matches = {}
        for tag in tags:
            target = targets[normalized_name(tag["name"])]
            tid = f"tag:{target['id']}"
            matches[tid] = max(matches.get(tid, 0), round(tag["score"], 3))
            tag_labels.setdefault(tid, {
                "L_Id": tid, "L_Name": target["en"], "L_Category": target["category"],
                "L_NameZh": tag["name_zh"].strip(), "L_Kind": "tag", "L_Src": "ram",
                "L_Prompt": target["prompt"], "L_Color": color_of(tid, config["palette"]),
            })
        frame_tags.append({
            "E_At": anchor(r), "E_Hash": digest,
            "E_Tags": [{"id": tid, "score": score} for tid, score in matches.items()],
        })
    out.mkdir(parents=True, exist_ok=True)
    tags_out = {"run": run, "statLabels": [tag_labels[key] for key in sorted(tag_labels)], "stats": [], "frameTags": frame_tags}
    (out / "tags.json").write_text(lines(tags_out, ("statLabels", "stats", "frameTags")), encoding="utf-8")
    (out / "stats.json").write_text(lines({"statLabels": count_labels, "stats": events}, ("stats",)), encoding="utf-8")
    (out / "rubric.json").write_text(lines(review_rubric(taxonomy), ()), encoding="utf-8")
