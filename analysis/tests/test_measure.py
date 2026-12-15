"""measure.py in analysis/.venv. Expected values come from each metric's definition, not from the code."""

import json
import math
from pathlib import Path

import numpy as np
import pytest

# analysis/ground/.venv runs this folder too, without the metrics' packages.
pytest.importorskip("lpips")
pytest.importorskip("piq")

import measure  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"


def solid(color, h=48, w=64):
    return np.full((h, w, 3), color, dtype=np.uint8)


def halves(a, b, h=48, w=64):
    image = solid(a, h, w)
    image[:, w // 2 :] = b
    return image


@pytest.mark.parametrize("v", [0, 77, 128, 255])
def test_colorfulness_is_zero_on_gray(v):
    assert measure.colorfulness(solid((v, v, v))) == 0


def test_colorfulness_follows_hasler_susstrunk():
    # Half pure red, half pure green: rg is +255 and -255 (mean 0, sd 255); yb is 127.5 everywhere (mean 127.5, sd 0).
    assert measure.colorfulness(halves((255, 0, 0), (0, 255, 0))) == pytest.approx(255 + 0.3 * 127.5)


def test_color_entropy_is_zero_on_one_color():
    assert measure.color_entropy(solid((200, 40, 90))) == 0


def test_color_entropy_is_nine_bits_on_512_equal_bins():
    levels = np.arange(8) * 32 + 16
    r, g, b = np.meshgrid(levels, levels, levels, indexing="ij")
    image = np.stack([r, g, b], axis=-1).reshape(16, 32, 3).astype(np.uint8)
    assert measure.color_entropy(image) == pytest.approx(9.0)


def test_color_entropy_bins_are_32_levels_wide():
    assert measure.color_entropy(halves((31, 0, 0), (0, 0, 0))) == 0
    assert measure.color_entropy(halves((32, 0, 0), (0, 0, 0))) == pytest.approx(1.0)


@pytest.mark.parametrize("color", [(255, 0, 0), (30, 200, 90), (40, 60, 230)])
def test_harmony_is_one_on_a_single_hue(color):
    value, _ = measure.harmony(solid(color))
    assert value == pytest.approx(1.0)


def test_harmony_is_one_on_gray():
    assert measure.harmony(solid((90, 90, 90))) == (1.0, "i")


def test_harmony_fits_complementary_hues_to_template_i_type():
    # Red (0 degrees) and cyan (180 degrees) fit the two opposite 18 degree sectors of template I exactly.
    value, fit = measure.harmony(halves((255, 0, 0), (0, 255, 255)))
    assert value == pytest.approx(1.0)
    assert fit == "I"


def test_harmony_on_a_uniform_hue_wheel_fits_template_x():
    # Every hue equally saturated: X's two 93.6 degree sectors leave two 86.4 degree gaps, 48% of the wheel, at a mean
    # distance of 86.4 / 4 = 21.6 degrees to a border, so F / sum S = 0.48 x 21.6 and harmony = 1 - 10.368 / 90.
    value, fit = measure.harmony_of(np.ones(360))
    assert fit == "X"
    assert value == pytest.approx(1 - 0.48 * 21.6 / 90, abs=1e-3)


def test_harmony_stays_in_0_1_because_template_t_bounds_distances_at_90():
    assert measure.DISTANCES["T"].max() <= 90
    rng = np.random.default_rng(7)
    for _ in range(5):
        value, fit = measure.harmony(rng.integers(0, 256, (40, 40, 3), dtype=np.uint8))
        assert 0 <= value <= 1
        assert fit in measure.TEMPLATES


def test_template_sectors_follow_cohen_or():
    widths = {name: sum(w for _, w in sectors) for name, sectors in measure.TEMPLATES.items()}
    assert widths == pytest.approx({"i": 18, "V": 93.6, "L": 97.2, "I": 36, "T": 180, "Y": 111.6, "X": 187.2})
    assert measure.TEMPLATES["L"][1][0] - measure.TEMPLATES["L"][0][0] == 90


def test_ssim_is_one_on_identical_frames():
    image = np.random.default_rng(1).random((64, 64))
    assert measure.ssim(image, image) == pytest.approx(1.0)


def test_weights_match_the_lock():
    measure.weights()


def test_weights_stop_on_a_changed_file(tmp_path):
    lock = json.loads(measure.WEIGHTS.read_text())
    lock["files"][1]["sha256"] = "0" * 64
    changed = tmp_path / "weights.lock.json"
    changed.write_text(json.dumps(lock))
    with pytest.raises(SystemExit, match="clipiqa_tokens.pt"):
        measure.weights(changed)


def test_lpips_is_zero_on_identical_frames():
    image = np.random.default_rng(2).integers(0, 256, (64, 64, 3), dtype=np.uint8)
    assert measure.Lpips()(image, image) == pytest.approx(0.0, abs=1e-6)


def test_clip_iqa_is_a_probability():
    image = np.random.default_rng(3).integers(0, 256, (224, 224, 3), dtype=np.uint8)
    assert 0 <= measure.ClipIqa()(image) <= 1


def test_luma_statistics():
    assert measure.near_black(np.array([0.0, 0.07, 0.08, 0.5])) == 0.5
    assert measure.rms_contrast(np.array([0.0, 1.0])) == 0.5


def test_red_cast_is_signed():
    assert measure.red_cast(measure.lab(solid((200, 30, 30)))) > 0
    assert measure.red_cast(measure.lab(solid((30, 200, 30)))) < 0
    # skimage's D65 white point leaves neutral gray about 0.003 off the a*b* origin.
    assert measure.chroma(measure.lab(solid((128, 128, 128)))) == pytest.approx(0, abs=0.01)


def test_quotes_reads_the_decimals_from_the_text():
    assert measure.quotes(0.1011, "0.10")
    assert not measure.quotes(0.1011, "0.11")
    assert measure.quotes(4.96, "5.0")
    assert not measure.quotes(4.94, "5.0")
    assert measure.quotes(0.1646, "0.165")
    assert not measure.quotes(0.1644, "0.165")


def test_the_narratives_figures_are_the_stored_measures():
    stored = measure.stored_values(CONTENT / "hk.nano-banana-pro" / "measures.json")
    assert measure.check_narrative(measure.stills_of("hk.nano-banana-pro"), stored, log=lambda _: None) == []


def test_the_narrative_check_names_a_moved_rupture():
    stored = measure.stored_values(CONTENT / "hk.nano-banana-pro" / "measures.json")
    stored["stepSsim"] = [*stored["stepSsim"]]
    stored["stepSsim"][49 - 1] = 0.7
    failures = measure.narrative_failures(stored, log=lambda _: None)
    assert failures[0].startswith("stepSsim R49: narrative 0.57")
    assert failures[-1].startswith("stepSsim: the lowest rounds are [37, 22, 24, 36, 31]")


def test_committed_measures_match_the_specs():
    view = json.loads((CONTENT / "hk.nano-banana-pro" / "view.json").read_text())
    measures = {m["G_Id"]: m for m in json.loads((CONTENT / "hk.nano-banana-pro" / "measures.json").read_text())["measures"]}
    specs = json.loads((CONTENT / "metrics.json").read_text())["metrics"]
    assert sorted(measures) == sorted(s["G_Id"] for s in specs)
    for tab in {s["G_Tab"] for s in specs}:
        orders = sorted(s["G_Order"] for s in specs if s["G_Tab"] == tab)
        assert orders == list(range(1, len(orders) + 1)), tab
    for m in measures.values():
        assert len(m["G_Values"]) == view["V_Rounds"]
        assert all(math.isfinite(v) for v in m["G_Values"])
    assert set(measures["harmony"]["G_Fit"]) <= set(measure.TEMPLATES)
    assert len(measures["harmony"]["G_Fit"]) == view["V_Rounds"]
    assert measures["similarity"]["G_Values"][0] == 1
    assert measures["drift"]["G_Values"][0] == 0
    assert measures["stepSsim"]["G_Values"][0] == 1
    for g_id in ("harmony", "similarity", "quality", "nearBlack", "stepSsim"):
        assert all(0 <= v <= 1 for v in measures[g_id]["G_Values"]), g_id
    assert all(0 <= v <= 9 for v in measures["colorEntropy"]["G_Values"])
