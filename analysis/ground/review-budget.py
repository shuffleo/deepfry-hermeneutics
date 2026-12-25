"""Verify Muse coverage and stage at most 50 label-blind audit crops."""

import argparse
from pathlib import Path

import quality
from quality import batch


ROUNDS = {"hk.nano-banana-pro": 365, "hk.gpt-image": 177, "hk.krea": 365}
ABSTAIN = quality.ABSTENTIONS | {"unparsed"}


def verify_stage(view, stage):
    _, tags, _ = quality.review.load(view, stage)
    taxonomy, digest = quality.load_taxonomy()
    run = tags["run"]
    expected = {batch.anchor(i) for i in range(1, ROUNDS[view] + 1)}
    frames = [row["E_At"] for row in tags["frameTags"]]
    if (set(frames) != expected or len(frames) != len(expected) or run.get("D_Taxonomy") != digest
            or set(run["D_Prompts"]) != {tag["id"] for tag in taxonomy}):
        raise ValueError(f"{view}: stage does not cover every source frame and current taxonomy target")


def verdicts(work, queue_file, evidence_dir):
    queue = batch.read(work / queue_file)
    expected = {item["C_Id"] for item in queue["items"]}
    evidence = work / evidence_dir
    run = batch.read(evidence / "run.json")
    queue_digest = batch.digest(batch.canonical([
        [item["C_Id"], item["C_Choices"]] for item in queue["items"]
    ]))
    if (run["view"], run["inputs"], run["queue"]) != (queue["view"], queue["inputs"], queue_digest):
        raise ValueError(f"{evidence}: provenance mismatch")
    rows = {}
    for path in (evidence / "verdicts").glob("*.json"):
        row = batch.read(path)
        key = row["C_Id"]
        if key in rows:
            raise ValueError(f"{evidence}: duplicate verdict for {key}")
        rows[key] = row
    if set(rows) != expected:
        raise ValueError(f"{evidence}: verdict IDs do not match the queue")
    return queue, rows


def select(primary, fallback, risky_limit, audit_limit):
    risky, audit = [], []
    for key, row in primary.items():
        retry = fallback.get(key)
        final = retry or row
        proposed = key.split("/")[1]
        # A proposed removal/relabel or a poor box warrants inspection even
        # when the response is parseable. No model confidence is assumed.
        score = (4 * (final["C_Tag"] in ABSTAIN)
                 + 3 * (final["C_Box"] != "tight")
                 + 2 * (final["C_Tag"] != proposed)
                 + (proposed in quality.HUMAN_LABELS))
        order = batch.digest(key.encode())
        if score:
            risky.append((-score, order, key))
        else:
            audit.append((order, key))
    return ([key for _, _, key in sorted(risky)[:risky_limit]]
            + [key for _, key in sorted(audit)[:audit_limit]])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proposals", type=Path, required=True)
    parser.add_argument("--work", type=Path, required=True)
    parser.add_argument("--verify-stage", action="store_true")
    args = parser.parse_args()
    for view, risky_limit in zip(ROUNDS, (14, 7, 14), strict=True):
        stage, work = args.proposals / view, args.work / view
        verify_stage(view, stage)
        if args.verify_stage:
            continue
        queue, primary = verdicts(work, "queue.json", "muse")
        _, fallback = verdicts(work, "fallback.json", "muse-fallback")
        if not fallback.keys() <= primary.keys():
            raise ValueError(f"{view}: fallback includes crops outside the primary queue")
        ids = select(primary, fallback, risky_limit, 5)
        targets, paths, events, pins, _ = quality.load_inputs(view, stage)
        options = quality.read_queue(work / "queue.json", view, pins, events, set(targets))
        pack = work / "audit-pack"
        if not pack.exists():
            quality.queue_pack(pack, paths, events, {key: options[key] for key in ids})
        batch.save(work / "audit.json", {"view": queue["view"], "inputs": pins, "ids": ids,
                                         "primary": len(primary), "fallback": len(fallback)})
        print(f"{view}: {len(primary)} primary / {len(fallback)} fallback / {len(ids)} audit", flush=True)


if __name__ == "__main__":
    main()
