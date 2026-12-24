import json

import pytest

import batch
import colab_restore


@pytest.fixture
def campaign(monkeypatch):
    hashes = {"1": "a" * 64, "2": "b" * 64, "3": "c" * 64}
    profiles = {"mac-a": {"device": "cpu"}, "mac-b": {"device": "cpu"}, "gpu": {"device": "cuda"}}
    monkeypatch.setattr(batch, "originals", lambda _: ({}, hashes))
    monkeypatch.setattr(batch, "provenance", lambda: {})
    return {
        "version": 1, "id": "20261224T120000Z-abcdef12", "source": {}, "workers": profiles,
        "views": {v: batch.view_spec({}, v, hashes, profiles["mac-a"]) for v in batch.VIEWS},
        "jobs": [{"id": v + ":1-3", "view": v, "worker": "mac-a", "first": 1, "last": 3} for v in batch.VIEWS],
    }


def test_assignment_compares_devices_and_balances_equal_macs(campaign):
    hashes = {v: item["hashes"] for v, item in campaign["views"].items()}
    reports = {w: {"profile": campaign["workers"][w], "secondsPerFrame": dict.fromkeys(batch.VIEWS, 10)}
               for w in ("mac-a", "mac-b")}
    seconds, loads, jobs = batch.allocate(reports, hashes, 2)
    assert seconds == 50 and sorted(loads.values()) == [40, 50]
    assert all(1 <= job["last"] - job["first"] + 1 <= 2 for job in jobs)
    reports["gpu"] = {"profile": campaign["workers"]["gpu"], "secondsPerFrame": dict.fromkeys(batch.VIEWS, 1)}
    seconds, _, jobs = batch.allocate(reports, hashes, 2)
    assert seconds == 9
    assert {job["worker"] for job in jobs} == {"gpu"}


@pytest.mark.parametrize("defect", ["gap", "overlap", "profile", "signature"])
def test_manifest_rejects_bad_assignments(tmp_path, campaign, defect):
    path = tmp_path / "manifest.json"
    batch.save(path, campaign)
    assert batch.load_manifest(path) == campaign
    first = campaign["jobs"][0]
    if defect == "gap":
        first["last"] = 2
    elif defect == "overlap":
        campaign["jobs"].append({**first, "id": "duplicate-coverage", "last": 2})
    elif defect == "profile":
        first["worker"] = "gpu"
    else:
        campaign["views"][first["view"]]["signature"] = "invalid"
    batch.save(path, campaign)
    with pytest.raises(ValueError):
        batch.load_manifest(path)


def test_partial_backup_restore_and_idempotent_transfer(tmp_path, campaign):
    view = batch.VIEWS[0]
    state, restored = tmp_path / "worker", tmp_path / "restored"
    origin = batch.checkpoint_path(state, campaign, view)
    hashes = campaign["views"][view]["hashes"]
    for kind, r in [("ram", 1), ("boxes", 1), ("ram", 2)]:
        batch.save(origin / f"{kind}-{r:03d}.json", {"hash": hashes[str(r)], "value": []})
    (origin / "boxes-002.tmp").write_text("unfinished")
    saved = batch.snapshot(state, campaign, tmp_path / "backup")
    batch.restore(restored, campaign, saved)
    batch.restore(restored, campaign, saved)
    targets = batch.target_sets(batch.load_taxonomy()[0])
    progress = batch.progress(restored, campaign, campaign["jobs"], targets)["views"][view]
    assert progress == {"ram": 2, "boxes": 1, "completed": 1, "total": 3, "lastCompletedRound": 1}
    assert len(list(batch.checkpoint_path(restored, campaign, view).iterdir())) == 3

    index = json.loads((saved / "index.json").read_bytes())
    changed = f"{view}/ram-002.json"
    value = {"hash": hashes["2"], "value": [{"index": 1, "name": "taxi", "name_zh": "的士", "score": 0.9}]}
    batch.save(saved / changed, value)
    with pytest.raises(ValueError, match="checksum differs"):
        batch.restore(restored, campaign, saved)
    index["files"][changed] = batch.hash_file(saved / changed)
    batch.save(saved / "index.json", index)
    with pytest.raises(ValueError, match="conflicting checkpoint"):
        batch.restore(restored, campaign, saved)


def test_snapshots_cannot_cross_runtime_profiles(tmp_path, campaign):
    saved = batch.snapshot(tmp_path / "worker", campaign, tmp_path / "backup")
    view = batch.VIEWS[0]
    campaign["views"][view] = batch.view_spec({}, view, campaign["views"][view]["hashes"], campaign["workers"]["gpu"])
    with pytest.raises(ValueError, match="provenance differs"):
        batch.restore(tmp_path / "restored", campaign, saved)


def test_pilot_restore_checks_hash_and_never_overwrites(tmp_path, monkeypatch):
    source = b"original pilot master"
    relative = "stills/01.jpeg"
    path = tmp_path / relative
    monkeypatch.setattr(colab_restore, "pilot_frames", lambda _: [(relative, batch.digest(source))])
    monkeypatch.setattr(colab_restore.subprocess, "check_output", lambda *_, **__: b"wrong bytes")
    with pytest.raises(ValueError, match="does not match"):
        colab_restore.restore_pilot(tmp_path)
    assert not path.exists()
    monkeypatch.setattr(colab_restore.subprocess, "check_output", lambda *_, **__: source)
    colab_restore.restore_pilot(tmp_path)
    colab_restore.restore_pilot(tmp_path)
    assert path.read_bytes() == source
    path.write_bytes(b"existing different bytes")
    with pytest.raises(ValueError, match="Refusing to overwrite"):
        colab_restore.restore_pilot(tmp_path)
    assert path.read_bytes() == b"existing different bytes"
