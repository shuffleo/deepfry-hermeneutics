"""Accuracy-first workflow contracts without model weights or network calls."""

import json

from PIL import Image
import pytest

import localization
import quality
from taxonomy import load_taxonomy, review_rubric


def box(x=.2, y=.25, w=.4, h=.5):
    return {"x": x, "y": y, "w": w, "h": h}


def test_native_tile_mapping_and_full_frame_priority():
    assert localization.tiles(100, 200) == [
        (0, 0, 60, 120), (40, 0, 100, 120), (0, 80, 60, 200), (40, 80, 100, 200),
    ]
    assert localization.tile_box((-5, 10, 70, 50), (40, 80, 100, 200), (100, 200)) == box(.4, .45, .6, .2)
    assert localization.tile_box((70, 10, 80, 50), (40, 80, 100, 200), (100, 200)) is None
    tight = {"S_Box": box(), "S_Conf": .35}
    duplicate = {"S_Box": box(), "S_Conf": .8}
    recovery = {"S_Box": box(.7, .1, .1, .2), "S_Conf": .5}
    assert localization.add_recoveries([tight], [duplicate, recovery], .5) == [tight, recovery]


def test_verdict_is_not_a_box_or_a_freeform_tag():
    good = '{"tag":"tram","box":"loose","reason":"two decks and a trolley pole"}'
    assert quality.parse_verdict(f"```json\n{good}\n```", ["tram"]) == {
        "C_Tag": "tram", "C_Box": "loose", "C_Why": "two decks and a trolley pole",
    }
    assert quality.parse_verdict(good, ["minibus"]) is None
    assert quality.parse_verdict(good.replace('"loose"', '"large"'), ["tram"]) is None
    assert quality.parse_verdict('{"tag":"tram","box":[0,0,1,1],"reason":"yes"}', ["tram"]) is None


def test_one_reference_can_only_match_once_and_partial_does_not_inflate_false_positives():
    assert quality.measure([box(), box()], [box()], "complete", .5) == {
        "reference": 1, "matched": 1, "missed": 0, "false_positive": 1, "unresolved": 0,
    }
    assert quality.measure([box(), box()], [box()], "partial", .5)["unresolved"] == 1
    paths = {"R03": None, "R04": None}
    events = [{"S_At": "R03", "S_Label": "tram", "S_Box": box()}]
    reference = {"R03": {"tram": {"status": "uncertain", "boxes": []}},
                 "R04": {"tram": {"status": "complete", "boxes": [box()]}}}
    result = quality.score(events, paths, {"tram"}, reference, .5)
    assert result["labels"]["tram"] == {
        "reference": 1, "matched": 0, "missed": 1, "false_positive": 0, "unresolved": 0,
    }
    with pytest.raises(ValueError, match="missing from candidates"):
        quality.score(events, paths, {"tram"}, {"R05": {}}, .5)


def test_frame_pack_includes_zero_proposal_frames(tmp_path):
    source = tmp_path / "source.png"
    Image.new("RGB", (20, 30), "gray").save(source)
    out = tmp_path / "pack"
    quality.frame_pack(out, {"R01": source, "R02": source}, [{"S_At": "R01"}])
    assert (out / "R02.jpg").is_file()
    assert json.loads((out / "controller-index.json").read_text())["R02"] == {"F_Proposals": 0}


def test_label_score_keeps_detector_and_classifier_results_separate():
    event = {"S_At": "R03", "S_Label": "tv-screen", "S_Box": box(), "S_Conf": .43}
    key = quality.review.box_id(event)
    correct = quality.label_score([event], {"tram", "tv-screen"}, {key: "tram"},
                                  [{"C_Id": key, "C_Tag": "tram"}])
    assert correct["counts"]["classifier_exact"] == 1
    assert correct["counts"]["detector_exact"] == 0
    missing = quality.label_score([event], {"tram"}, {key: "tram"}, [])
    assert missing["counts"]["classifier_missing_or_unparsed"] == 1


def test_staged_revision_changes_only_named_frame_and_tag(tmp_path, monkeypatch):
    a, b, out = (tmp_path / name for name in ("base", "pilot", "revised"))
    old = {"S_At": "R03", "S_Label": "tram", "S_Box": box(), "S_Conf": .4}
    fixed = {**old, "S_Box": box(.2, .3, .4, .45)}
    same = {**old, "S_At": "R04"}
    other_label = {**old, "S_Label": "tv-screen"}
    run = {key: "same" for key in ("D_Taxonomy", "D_Detector", "D_BoxThr", "D_TextThr", "D_NmsIou",
                                    "D_MaxArea", "D_Distract", "D_Prompts", "D_Device", "D_Libs")}
    for folder, events in ((a, [old, same, other_label]), (b, [fixed])):
        quality.batch.save(folder / "proposals" / "stats.json", {
            "statLabels": [{"L_Id": "tram"}, {"L_Id": "tv-screen"}], "stats": events,
        })
        quality.batch.save(folder / "proposals" / "tags.json", {"run": run})
        quality.batch.save(folder / "proposals" / "rubric.json", {})
    monkeypatch.setattr(quality, "load_inputs", lambda _, stage: (
        None, {"R03": None, "R04": None} if stage == a else {"R03": None},
        [fixed], {"stage": stage.name}, None,
    ))
    quality.revise("hk.nano-banana-pro", a, b, out, {("R03", "tram")})
    assert quality.batch.read(out / "proposals" / "stats.json")["stats"] == [fixed, other_label, same]
    assert quality.batch.read(a / "proposals" / "stats.json")["stats"][0] == old
    assert quality.batch.read(out / "revision.json")["replaced"] == [["R03", "tram"]]
    assert not (out / "review.json").exists()


def test_relabeling_resumes_without_reclassifying_prior_boxes(tmp_path, monkeypatch):
    taxonomy, _ = load_taxonomy()
    targets = {tag["id"]: tag for tag in taxonomy}
    assert all(set(group) <= set(targets) for group in quality.GROUPS)
    rules = review_rubric(taxonomy)["labels"]
    source = tmp_path / "source.png"
    Image.new("RGB", (20, 30), "gray").save(source)
    events = [{"S_At": "R01", "S_Label": label, "S_Box": box(), "S_Conf": .42}
              for label in ("tram", "asian-people")]
    calls = []

    def ask(_model, _reasoning, prompt, _image):
        calls.append(prompt)
        return '{"tag":"double-decker-bus","box":"tight","reason":"road vehicle"}', "test", {}

    monkeypatch.setattr(quality, "ask", ask)
    out = tmp_path / "verdicts"
    common = (out, "hk.nano-banana-pro", targets, {"R01": source}, events, {"run": "test"}, rules, "test", "low")
    quality.classify(*common, limit=1)
    quality.classify(*common)
    rows = [json.loads(p.read_bytes()) for p in (out / "verdicts").glob("*.json")]
    assert {row["C_Tag"] for row in rows} == {"double-decker-bus", "uncertain"}
    assert len(calls) == 1
    assert "電車" in calls[0] and ".42" not in calls[0] and "asian-people" not in calls[0]
    with pytest.raises(ValueError, match="another run"):
        quality.classify(*common[:-2], "different", "low")


def test_shortlist_can_recover_from_a_wrong_seed_without_using_reference_labels():
    labels = {"square", "tv-screen", "street-sign", "signage", "vintage-poster", "asian-people"}
    wrong = {"S_At": "R03", "S_Label": "square", "S_Box": box(), "S_Conf": .8}
    overlapping = {**wrong, "S_Label": "tv-screen"}
    identity = {**wrong, "S_Label": "asian-people"}
    events = [wrong, overlapping, identity]
    key = quality.review.box_id(wrong)
    choices = quality.options_for(wrong, events, labels, ["vintage-poster"])
    assert {"square", "tv-screen", "vintage-poster", "street-sign"} <= set(choices)
    assert "asian-people" not in choices
    result = quality.shortlist_score(events, labels, {key: "street-sign"})
    assert result["counts"]["covered"] == 1
    assert quality.shortlist_score(events, labels, {key: "tv-screen"}, {})["counts"]["not_queued"] == 1
    fallback = quality.plan_queue(events, labels, 2, evidence={key: "outside-shortlist"})
    assert [row["C_Id"] for row in fallback] == [key]


def test_human_queue_offers_roles_and_depictions_without_guessing_identity():
    taxonomy, _ = load_taxonomy()
    labels = {tag["id"] for tag in taxonomy}
    person = {"S_At": "R03", "S_Label": "person", "S_Box": box(), "S_Conf": .8}
    events = [person, {**person, "S_Label": "bruce-lee"}, {**person, "S_Label": "tram"}]
    rows = quality.plan_queue(events, labels, 10, human=True)
    assert [row["C_Id"] for row in rows] == [quality.review.box_id(person)]
    choices = set(rows[0]["C_Choices"])
    assert {"person", "eating-at-a-stall", "porter", "movie-poster", "statue"} <= choices
    assert not choices & quality.IDENTITY


def test_hong_kong_motif_shortlists_offer_overlapping_labels():
    taxonomy, _ = load_taxonomy()
    labels = {tag["id"] for tag in taxonomy}
    for seed, alternatives in {
        "signage": {"neon-light", "corporate-logo", "public-chinese-calligraphy"},
        "window-frame": {"dense-residential-facade", "metal-security-gate"},
        "vintage-poster": {"movie-poster", "music-release-cover"},
        "siu-mei": {"chinese-cured-meats", "hanging-raw-meat"},
        "lantern": {"red-plastic-lampshade"},
    }.items():
        event = {"S_Label": seed, "S_Box": box()}
        assert alternatives <= set(quality.options_for(event, (), labels))


def test_sheet_matches_by_id_rejects_bad_rows_and_resumes(tmp_path, monkeypatch):
    taxonomy, _ = load_taxonomy()
    targets = {tag["id"]: tag for tag in taxonomy}
    rules = review_rubric(taxonomy)["labels"]
    source = tmp_path / "source.png"
    Image.new("RGB", (300, 400), "gray").save(source)
    events = [{"S_At": "R01", "S_Label": label, "S_Box": box(), "S_Conf": .42}
              for label in ("tram", "minibus", "signage", "taxi")]
    queue = {quality.review.box_id(event): [event["S_Label"]] for event in events}
    requests = []

    def ask(_model, _reasoning, prompt, sheet, max_tokens):
        requests.append(prompt)
        assert sheet.size == (1200, 1284) and max_tokens > 880
        rows = [{"id": "C3", "tag": "outside-shortlist", "box": "loose", "reason": "unclear"},
                {"id": "C1", "tag": "tram", "box": "tight", "reason": "tracks"},
                {"id": "C2", "tag": "tram", "box": "tight", "reason": "not offered"}]
        return json.dumps(rows), "test", {}

    monkeypatch.setattr(quality, "ask", ask)
    out = tmp_path / "evidence"
    common = (out, "hk.nano-banana-pro", targets, {"R01": source}, events, {"run": "test"}, rules, "test", "low")
    quality.classify(*common, layout=9, queue=queue)
    quality.classify(*common, layout=9, queue=queue)
    rows = {r["C_Id"]: r["C_Tag"] for p in (out / "verdicts").glob("*.json")
            if (r := quality.batch.read(p))}
    assert list(rows[key] for key in queue) == ["tram", "unparsed", "outside-shortlist", "unparsed"]
    assert len(requests) == 1 and ".42" not in requests[0] and "電車" in requests[0]
    with pytest.raises(ValueError, match="another run"):
        quality.classify(*common, layout=9, queue=dict(reversed(list(queue.items()))))
    dup = {"id": "C1", "tag": "tram", "box": "tight", "reason": "tracks"}
    assert quality.parse_sheet(json.dumps([dup, dup]), {"C1": ["tram"]}) == {}
