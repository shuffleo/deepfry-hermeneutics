import runpy

import pytest

import quality


audit = runpy.run_path(str(quality.HERE / "review-budget.py"))
batch = quality.batch


def test_audit_prefers_unresolved_cases_but_reserves_agreements():
    agree = "R01/tram/a"
    resolved = "R02/tram/b"
    unresolved = "R03/tram/c"
    relabel = "R04/tram/d"
    tight = {"C_Tag": "tram", "C_Box": "tight"}
    unclear = {"C_Tag": "uncertain", "C_Box": "cut-off"}
    primary = {agree: tight, resolved: unclear, unresolved: unclear,
               relabel: {"C_Tag": "bus", "C_Box": "tight"}}
    chosen = audit["select"](primary, {resolved: tight}, 1, 1)
    assert chosen[0] == unresolved
    assert chosen[1] in {agree, resolved}
    assert len(chosen) == 2


def test_audit_rejects_missing_or_unpinned_verdicts(tmp_path):
    key = "R01/tram/a"
    pins = {"tags": "example"}
    view = "hk.nano-banana-pro"
    batch.save(tmp_path / "queue.json", {"view": view, "inputs": pins,
               "items": [{"C_Id": key, "C_Choices": ["tram"]}]})
    run = {"view": view, "inputs": pins, "queue": "old"}
    batch.save(tmp_path / "muse" / "run.json", run)
    with pytest.raises(ValueError, match="provenance mismatch"):
        audit["verdicts"](tmp_path, "queue.json", "muse")
    run["queue"] = batch.digest(batch.canonical([(key, ["tram"])]))
    batch.save(tmp_path / "muse" / "run.json", run)
    with pytest.raises(ValueError, match="do not match the queue"):
        audit["verdicts"](tmp_path, "queue.json", "muse")
    row = {"C_Id": key, "C_Tag": "tram", "C_Box": "tight"}
    batch.save(tmp_path / "muse" / "verdicts" / "first.json", row)
    assert audit["verdicts"](tmp_path, "queue.json", "muse")[1] == {key: row}
