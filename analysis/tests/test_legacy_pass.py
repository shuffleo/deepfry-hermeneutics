import runpy

import quality


legacy = runpy.run_path(str(quality.HERE / "legacy-pass.py"))


def event(label, x, score=.45):
    return {"S_Label": label, "S_At": "R01", "S_Conf": score,
            "S_Box": {"x": x, "y": .2, "w": .15, "h": .2}}


def test_legacy_queue_deduplicates_and_preserves_empty_frames():
    rows = [event("taxi", .1), event("tram", .1), event("tram", .4, .4),
            event("signage", .65, .25), event("bruce-lee", .85, .9)]
    frames = {"R01": rows, "R02": [event("bruce-lee", .1)], "R03": []}
    chosen = legacy["select"](frames, {"taxi", "tram", "signage", "bruce-lee"})
    assert set(chosen["R01"]) == {quality.review.box_id(row) for row in (rows[0], rows[2], rows[3])}
    assert chosen["R02"] == chosen["R03"] == {}
    assert all("bruce-lee" not in choices for choices in chosen["R01"].values())


def test_legacy_plan_has_26_legacy_and_seven_additions():
    ids = set(legacy["LEGACY"]) | set(legacy["MISSING"])
    additions = set(legacy["ADDITIONS"])
    assert len(ids) == 26 and len(additions) == 7
    assert not ids & additions
    assert (ids - legacy["MISSING"].keys()) | additions <= {tag["id"] for tag in quality.load_taxonomy()[0]}
