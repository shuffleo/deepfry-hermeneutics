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


def test_the_committed_files_are_the_reviewed_proposals():
    assert review.problems("hk.nano-banana-pro") == []
