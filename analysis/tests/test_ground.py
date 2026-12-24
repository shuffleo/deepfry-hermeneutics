"""The tagger, the grounder and the committed run, in analysis/ground/.venv."""

import hashlib
import json
import re
from pathlib import Path

import numpy as np
import pytest

# analysis/.venv runs this folder too, without the models' packages.
pytest.importorskip("transformers")
pytest.importorskip("ram")

import torch  # noqa: E402
from PIL import Image  # noqa: E402
from transformers import AutoTokenizer  # noqa: E402

import grounder  # noqa: E402
import tagger  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
GROUND = ROOT / "analysis" / "ground"
VIEW = ROOT / "content" / "hk.nano-banana-pro"
LOCK = json.loads((GROUND / "models.lock.json").read_text())
CONFIG = json.loads((GROUND / "config.json").read_text())
HUB = Path.home() / ".cache" / "huggingface" / "hub"


def snapshot(part: str) -> Path:
    repo, revision = LOCK[part]["repo"], LOCK[part]["revision"]
    return HUB / f"models--{repo.replace('/', '--')}" / "snapshots" / revision


def cached(part: str) -> bool:
    return all((snapshot(part) / f["name"]).exists() for f in LOCK[part]["files"])


# ---------- models.lock.json ----------


def test_every_revision_is_a_full_commit_hash():
    for part in LOCK.values():
        assert re.fullmatch(r"[0-9a-f]{40}", part["revision"]), part


def test_both_weight_files_carry_size_and_sha256():
    for part in ("tagger", "detector"):
        weights = next(f for f in LOCK[part]["files"] if f["name"] == LOCK[part]["weights"])
        assert weights["size"] > 100_000_000
        assert re.fullmatch(r"[0-9a-f]{64}", weights["sha256"])


# ---------- prompts and chunks ----------


def test_prompt_is_grounding_dinos_format_with_spans():
    text, spans = grounder.prompt(["neon light", "sign", "lion dance"])
    assert text == "neon light. sign. lion dance."
    assert [text[a:b] for a, b in spans] == ["neon light", "sign", "lion dance"]


def test_clean_lowercases_and_drops_periods():
    assert grounder.clean("  Neon  Sign. ") == "neon sign"


def fake_count(text: str) -> int:
    # [CLS] and [SEP], one token per word and one per period.
    return 2 + len(text.replace(".", " .").split())


def test_chunks_stay_within_the_token_limit_and_keep_order():
    phrases = [f"tag {i}" for i in range(30)]
    chunks = grounder.chunks(phrases, fake_count, max_tokens=20)
    assert len(chunks) > 1
    assert [i for c in chunks for i in c.phrases] == list(range(30))
    for c in chunks:
        assert fake_count(c.text) <= 20
        assert [c.text[a:b] for a, b in c.spans] == [phrases[i] for i in c.phrases]


def test_a_phrase_over_the_limit_fails():
    with pytest.raises(ValueError):
        grounder.chunks(["a b c d e f g h"], fake_count, max_tokens=6)


# ---------- assigning a box to one phrase ----------


def test_token_spans_skip_special_tokens():
    # [CLS] neon light . sign . [SEP]
    offsets = [(0, 0), (0, 4), (5, 10), (10, 11), (12, 16), (16, 17), (0, 0)]
    assert grounder.token_spans(offsets, [(0, 10), (12, 16)]) == [[1, 2], [4]]


def test_a_box_goes_to_the_phrase_holding_its_highest_token():
    probs = np.array([0.0, 0.30, 0.28, 0.9, 0.55, 0.9, 0.0])
    # The periods score highest and belong to no phrase; "sign" holds the best phrase token.
    assert grounder.assign(probs, [[1, 2], [4]], text_threshold=0.2) == (1, pytest.approx(0.55))


def test_a_box_under_the_text_threshold_is_dropped():
    probs = np.array([0.0, 0.15, 0.1, 0.9, 0.12, 0.9, 0.0])
    assert grounder.assign(probs, [[1, 2], [4]], text_threshold=0.2) is None


def test_nms_is_per_phrase():
    a = grounder.Detection(0, (0, 0, 10, 10), 0.9)
    b = grounder.Detection(0, (1, 1, 10, 10), 0.5)
    c = grounder.Detection(1, (1, 1, 10, 10), 0.5)
    assert grounder.nms([a, b, c], 0.5) == [a, c]


def test_frame_boxes_stay_inside_the_frame():
    box = grounder.frame_box((-5.0, 10.0, 905.0, 1201.0), 896, 1200)
    assert box == {"x": 0.0, "y": 0.008, "w": 1.0, "h": 0.992}
    assert grounder.frame_box((448.0, 600.0, 448.2, 700.0), 896, 1200) is None


@pytest.mark.skipif(not cached("detector"), reason="Grounding DINO is not in the Hugging Face cache")
def test_real_tokenizer_spans_cover_each_phrase():
    tok = AutoTokenizer.from_pretrained(str(snapshot("detector")))
    text, spans = grounder.prompt(["neon light", "food delivery worker", "chinese characters"])
    enc = tok(text, return_offsets_mapping=True)
    tokens = grounder.token_spans(enc["offset_mapping"], spans)
    decoded = [tok.decode([enc["input_ids"][t] for t in ts]) for ts in tokens]
    assert decoded == ["neon light", "food delivery worker", "chinese characters"]


# ---------- RAM++ ----------


def test_tag_ids():
    assert tagger.tag_id("Neon Light") == "tag:neon-light"


@pytest.mark.skipif(not (cached("tagger") and cached("tagTokenizer")), reason="RAM++ is not in the Hugging Face cache")
def test_kept_tags_equal_generate_tag_on_a_still():
    model = tagger.load(snapshot("tagger") / LOCK["tagger"]["weights"], snapshot("tagTokenizer"), CONFIG["tagSize"])
    image = Image.open(ROOT / "stills" / "01.jpeg").convert("RGB")
    tags = tagger.tag_image(model, image, CONFIG["tagSize"])
    with torch.no_grad():
        names, names_zh = model.generate_tag(tagger.transform(CONFIG["tagSize"])(image).unsqueeze(0))
    assert {t.name for t in tags} == set(names[0].split(" | "))
    assert {t.name_zh for t in tags} == set(names_zh[0].split(" | "))
    assert all(0 < t.score <= 1 for t in tags)


# ---------- the committed run ----------


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_committed_run_names_the_locked_revisions():
    run = json.loads((VIEW / "tags.json").read_text())["run"]
    assert run["D_Tagger"] == f"{LOCK['tagger']['repo']}@{LOCK['tagger']['revision']}:{LOCK['tagger']['weights']}"
    assert run["D_TagCode"] == f"xinyu1205/recognize-anything@{LOCK['tagCode']['revision']}"
    assert run["D_TagTok"] == f"{LOCK['tagTokenizer']['repo']}@{LOCK['tagTokenizer']['revision']}"
    assert run["D_Detector"] == f"{LOCK['detector']['repo']}@{LOCK['detector']['revision']}:{LOCK['detector']['weights']}"
    assert (run["D_BoxThr"], run["D_TextThr"], run["D_NmsIou"], run["D_MaxArea"], run["D_Distract"]) == (
        CONFIG["boxThreshold"],
        CONFIG["textThreshold"],
        CONFIG["nmsIou"],
        CONFIG["maxBoxArea"],
        CONFIG["distractors"],
    )
    assert run["D_TagSize"] == CONFIG["tagSize"]


def test_distractors_belong_to_count_labels():
    counts = {label["L_Id"] for label in json.loads((VIEW / "stats.json").read_text())["statLabels"]}
    assert set(CONFIG["distractors"]) <= counts


def test_the_committed_run_boxed_every_count_label_with_its_phrase():
    run = json.loads((VIEW / "tags.json").read_text())["run"]
    labels = json.loads((VIEW / "stats.json").read_text())["statLabels"]
    assert run["D_Prompts"] == {label["L_Id"]: label["L_Prompt"] for label in labels if label["L_Kind"] == "count"}


def test_no_count_phrase_is_a_tag_phrase():
    # run.py grounds a phrase that is both only in the count pass, which would take boxes out of the tag pass.
    counts = {label["L_Prompt"] for label in json.loads((VIEW / "stats.json").read_text())["statLabels"]}
    tags = {label["L_Prompt"] for label in json.loads((VIEW / "tags.json").read_text())["statLabels"]}
    assert not counts & tags


def test_committed_frame_tags_ran_on_the_committed_stills():
    view = json.loads((VIEW / "view.json").read_text())
    reviewed = view.get("V_ReviewedRounds", view["V_Rounds"])
    tags = json.loads((VIEW / "tags.json").read_text())
    assert 0 <= reviewed <= view["V_Rounds"]
    assert bool(view.get("V_AnalysisPending")) == (reviewed < view["V_Rounds"])
    assert [f["E_At"] for f in tags["frameTags"]] == [f"R{r:02d}" for r in range(1, reviewed + 1)]
    for f in tags["frameTags"]:
        assert f["E_Hash"] == sha256(ROOT / "stills" / f"{f['E_At'][1:]}.jpeg"), f["E_At"]


def test_committed_events_are_inside_the_frame_and_resolve():
    tags = json.loads((VIEW / "tags.json").read_text())
    stats = json.loads((VIEW / "stats.json").read_text())
    assert "fixture" not in stats
    labels = {label["L_Id"]: label for label in tags["statLabels"] + stats["statLabels"]}
    for label in stats["statLabels"]:
        assert label["L_Kind"] == "count" and label["L_Prompt"]
    for label in tags["statLabels"]:
        assert (label["L_Kind"], label["L_Src"]) == ("tag", "ram")
    for f in tags["frameTags"]:
        for t in f["E_Tags"]:
            assert t["id"] in labels and 0 <= t["score"] <= 1
    for e in tags["stats"] + stats["stats"]:
        assert e["S_Label"] in labels
        assert re.fullmatch(r"R\d\d", e["S_At"])
        b = e["S_Box"]
        assert 0 <= b["x"] and 0 <= b["y"] and b["w"] > 0 and b["h"] > 0
        assert b["x"] + b["w"] <= 1 + 1e-9 and b["y"] + b["h"] <= 1 + 1e-9
        assert b["w"] * b["h"] <= CONFIG["maxBoxArea"]
        if e["S_Src"] != "hand":
            assert CONFIG["boxThreshold"] <= e.get("S_Conf", e.get("S_FromConf")) <= 1
    assert all(e["S_Src"] == "gdino" for e in tags["stats"])
    assert all(e["S_Src"] in ("gdino", "review", "hand") for e in stats["stats"])
