"""Stage the reduced-taxonomy pass and classify a bounded sample on every frame."""

import argparse
from collections import Counter
from pathlib import Path

import quality
from quality import batch, review


LEGACY = """
delivery-worker lion-dance minibus taxi tram hawker-stall air-conditioner old-building
bruce-lee hello-kitty laundry qipao plastic-toys lantern joss-paper fish-tank porter
rickshaw siu-mei bamboo-scaffolding calendar altar vintage-poster older-person
""".split()
ADDITIONS = """
signage star-ferry police-officer cantonese-opera-actor double-decker-bus mtr-train airplane
""".split()
MISSING = {"neon-sign": ("neon sign", "霓虹招牌"), "chinese-chars": ("chinese characters", "中文字")}


def select(frames, targets, limit=3):
    eligible = {at: [row for row in rows if row["S_Label"] not in quality.IDENTITY]
                for at, rows in frames.items()}
    frequency = Counter(label for rows in eligible.values() for label in {row["S_Label"] for row in rows})
    chosen_counts = Counter()
    result = {}
    for at, rows in eligible.items():
        ranked = sorted(rows, key=lambda row: (
            row["S_Conf"] < .35, chosen_counts[row["S_Label"]] / frequency[row["S_Label"]],
            -row["S_Conf"], review.box_id(row)))
        picked = []
        labels = set()
        for row in ranked:
            label = row["S_Label"]
            if label in labels or any(review.overlap(row["S_Box"], other["S_Box"])[0] >= .75 for other in picked):
                continue
            picked.append(row)
            labels.add(label)
            if len(picked) == limit:
                break
        chosen_counts.update(labels)
        result[at] = {review.box_id(row): quality.options_for(row, rows, targets) for row in picked}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--view", choices=batch.VIEWS, required=True)
    parser.add_argument("--stage", type=Path, required=True)
    parser.add_argument("--work", type=Path, required=True)
    parser.add_argument("--model", default="deepfry-muse-legacy")
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    targets, paths, events, pins, _ = quality.load_inputs(args.view, args.stage)
    _, originals = batch.originals(args.view)
    if set(paths) != {batch.anchor(int(number)) for number in originals}:
        raise ValueError(f"{args.view}: incomplete original frame coverage")
    legacy = batch.read(args.work / "legacy-dino.json")
    if (legacy["view"] != args.view or legacy["originals"] != originals
            or legacy["prompts"] != {key: pair[0] for key, pair in MISSING.items()}
            or set(legacy["frames"]) != set(paths)):
        raise ValueError(f"{args.view}: legacy detections do not match the source or plan")
    targets = {key: targets[key] for key in (*LEGACY, *ADDITIONS)}
    for key, (prompt, zh) in MISSING.items():
        targets[key] = {"id": key, "en": prompt, "zh": zh}
    pins = {**pins, "legacyDetector": batch.hash_file(args.work / "legacy-dino.json"),
            "legacyPlan": batch.hash_file(Path(__file__))}
    frames = {at: [] for at in sorted(paths, key=lambda at: int(at[1:]))}
    for event in events:
        if event["S_Label"] in targets:
            frames[event["S_At"]].append(event)
    for at, rows in legacy["frames"].items():
        if any(row["S_At"] != at or row["S_Label"] not in MISSING for row in rows):
            raise ValueError(f"{args.view}/{at}: invalid legacy detection")
        frames[at].extend(rows)
    all_events = [row for rows in frames.values() for row in rows]
    per_frame = select(frames, set(targets))
    queue = {key: choices for items in per_frame.values() for key, choices in items.items()}
    spec = {"view": args.view, "inputs": pins, "targets": targets,
            "frames": {at: {"F_Proposals": len(rows), "F_MuseQueued": list(per_frame[at])}
                       for at, rows in frames.items()}}
    batch.save(args.work / "coverage.json", spec)
    batch.save(args.work / "proposals.json", {"inputs": pins, "frames": frames})
    batch.save(args.work / "queue.json", {"inputs": pins, "items": list(queue.items())})
    print(f"{args.view}: {len(frames)} frames, {len(all_events)} proposals, {len(queue)} queued crops; "
          f"{sum(not items for items in per_frame.values())} frames with no eligible crop", flush=True)
    rules = quality.review_rubric(list(targets.values()))["labels"]
    quality.classify(args.work / "muse", args.view, targets, paths, all_events, pins, rules, args.model,
                     "low", args.limit, layout=9, queue=queue)
    if args.limit is not None:
        return
    result = {key: batch.read(args.work / "muse" / "verdicts" / f"{batch.digest(key.encode())}.json")
              for key in queue}
    retry = {key: choices for key, choices in queue.items()
             if result[key]["C_Tag"] in {"outside-shortlist", "unparsed", "uncertain"}}
    retry = dict(list(sorted(retry.items(), key=lambda item: batch.digest(item[0].encode())))[:(len(queue)+9)//10])
    quality.classify(args.work / "muse-fallback", args.view, targets, paths, all_events, pins, rules,
                     args.model, "low", layout=1, queue=retry, full=True)
    batch.save(args.work / "complete.json", {"inputs": pins, "frames": len(frames),
               "framesQueued": sum(bool(items) for items in per_frame.values()), "primary": len(queue),
               "fallback": len(retry), "status": "advisory"})


if __name__ == "__main__":
    main()
