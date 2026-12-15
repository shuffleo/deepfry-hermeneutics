"""The review pass: verdicts, the pairs a relabel is checked against, and the committed review."""

import pytest

import review

BOX = {"x": 0.1, "y": 0.1, "w": 0.2, "h": 0.2}
COUNTS = {"tram", "minibus", "lantern"}


def ev(label: str, at: str, box: dict, conf: float = 0.4) -> dict:
    return {"S_Label": label, "S_At": at, "S_Box": box, "S_Conf": conf, "S_Src": "gdino"}


def test_overlap_is_over_the_union_and_over_the_smaller_box():
    inner = {"x": 0.15, "y": 0.15, "w": 0.1, "h": 0.1}
    assert review.overlap(BOX, BOX) == pytest.approx((1.0, 1.0))
    assert review.overlap(BOX, inner) == pytest.approx((0.25, 1.0))
    assert review.overlap(BOX, {"x": 0.5, "y": 0.5, "w": 0.1, "h": 0.1}) == (0.0, 0.0)


def test_a_relabel_names_another_count_label():
    assert review.verdict_of("accept", "tram", COUNTS) == ("accept", None)
    assert review.verdict_of("relabel:minibus", "tram", COUNTS) == ("relabel", "minibus")
    assert review.verdict_of("relabel:minibus", "tag:person", COUNTS) == ("relabel", "minibus")
    for bad in ("relabel:tram", "relabel:tag:person", "relabel:van", "maybe"):
        with pytest.raises(SystemExit):
            review.verdict_of(bad, "tram", COUNTS)


def test_overlap_only_nominates_pairs_on_the_same_frame_for_the_target_label():
    far = {"x": 0.6, "y": 0.6, "w": 0.2, "h": 0.2}
    events = [
        ev("tram", "R01", BOX),
        ev("minibus", "R01", BOX),
        ev("minibus", "R01", far),
        ev("minibus", "R02", BOX),
        ev("lantern", "R01", BOX),
        ev("tag:person", "R01", {"x": 0.12, "y": 0.12, "w": 0.1, "h": 0.1}),
    ]
    tiles = ["1", "2", "3", "4", "5", "6"]
    final = {t: ("accept", None) for t in tiles}
    final["1"] = ("relabel", "minibus")
    final["6"] = ("relabel", "minibus")
    assert review.nominees(events, tiles, final) == {"1": ["2", "6"], "6": ["1", "2"]}


def test_relabels_of_one_object_merge_into_its_accepted_box_or_their_first():
    labels = {"1": "tram", "2": "lantern", "3": "neon", "4": "minibus", "5": "neon", "6": "lantern", "7": "neon"}
    final = {t: ("relabel", "minibus") for t in labels}
    final["4"] = ("accept", None)
    near = {"1": ["2", "4"], "2": ["1", "3", "4"], "3": ["2"], "5": ["6"], "6": ["5"], "7": ["5", "6"]}
    pairs = {
        "1": {"same": "4"}, "2": {"same": "1"}, "3": {"same": "2"},
        "5": {"same": "6"}, "6": {"same": "5"}, "7": {"same": None},
    }
    assert review.merges(near, pairs, dict(final), labels) == ({"1": "4", "2": "4", "3": "4", "6": "5"}, [])


def test_a_pair_merges_only_when_both_sides_were_looked_at():
    labels = {"1": "tram", "2": "lantern", "3": "minibus"}
    final = {"1": ("relabel", "minibus"), "2": ("relabel", "minibus"), "3": ("reject", None)}
    one_sided = {"1": {"same": "2"}, "2": {"same": None}}
    with pytest.raises(SystemExit, match="record it on both"):
        review.merges({"1": ["2"], "2": ["1"]}, one_sided, dict(final), labels)
    with pytest.raises(SystemExit, match="not accepted"):
        review.merges({"1": ["3"]}, {"1": {"same": "3"}}, dict(final), labels)
    with pytest.raises(SystemExit, match="not one of its nominees"):
        review.merges({"1": ["2"]}, {"1": {"same": "3"}}, dict(final), labels)
    unclear = dict(final)
    assert review.merges({"1": ["2"], "2": ["1"]}, {"1": {"same": "unclear"}, "2": {"same": None}}, unclear, labels) == ({}, ["1"])
    assert unclear["1"] == ("uncertain", None)


def test_the_committed_files_are_the_reviewed_proposals():
    assert review.problems("hk.nano-banana-pro") == []
