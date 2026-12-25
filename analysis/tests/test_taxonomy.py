"""Verify the production run schedules the edited vocabulary without requiring model weights."""

import importlib.util
import json
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from types import ModuleType, SimpleNamespace
from unittest.mock import patch

from PIL import Image
import pytest

import batch
from ground.taxonomy import ROOT, load_taxonomy, prompts_for


def test_pilot_prompts_keep_public_labels():
    targets, _ = load_taxonomy()
    labels = {t["id"]: t["en"] for t in targets}
    prompts = dict(prompts_for(targets))
    assert labels["tram"] == "double-decker tram"
    assert prompts["tram"] == ["double-decker streetcar on rails", "minibus", "bus"]
    assert labels["red-sailed-junk"] == "red-sailed junk"
    assert prompts["red-sailed-junk"] == ["traditional chinese junk boat with red sails", "red taxi", "car"]
    assert prompts["square"] == ["square"]
    assert labels["fisherman"] == "fisherman"
    assert labels["asian-people"] == "Asian people"
    assert labels["white-people"] == "White people"
    assert labels["tv-screen"] == "TV screen"
    assert {"boat-dwelling-people", "british-governor", "british-queen", "british-people", "room", "ceiling"}.isdisjoint(labels)


def test_every_still_gets_every_current_target():
    targets, taxonomy_hash = load_taxonomy()
    additions = {
        "people-street-life": {"person", "eating-at-a-stall"},
        "screen-stage": {"movie-poster", "music-release-cover"},
        "signs-print": {"public-chinese-calligraphy", "corporate-logo"},
        "buildings-streets": {"dense-residential-facade", "metal-security-gate", "phone-booth"},
        "food-drink": {"hanging-raw-meat"},
        "everyday-objects": {"vintage-camera", "vintage-watch", "red-plastic-lampshade"},
    }
    categories = {t["id"]: t["category"] for t in targets}
    assert all(categories[tag] == category for category, tags in additions.items() for tag in tags)
    additions = set().union(*additions.values())
    assert len(targets) == 131 + len(additions)
    per_frame = len(targets)
    assert len({t['category'] for t in targets}) == 11
    seen = []
    fail_on = None
    emitted = SimpleNamespace(phrase=0, box=(0, 0, 6, 6), score=0.9)
    compare = SimpleNamespace(phrase=1, box=(6, 6, 9, 9), score=0.8)

    def detect(_processor, _model, image, phrases, *_thresholds):
        pixel = image.getpixel((0, 0))[0]
        if pixel == fail_on:
            raise RuntimeError("interrupted detector")
        seen.append((pixel, tuple(phrases)))
        return [emitted, compare] if len(phrases) > 1 else [emitted]

    def stub(name, **attrs):
        module = ModuleType(name)
        module.__dict__.update(attrs)
        return module

    @dataclass
    class Tag:
        index: int
        name: str
        name_zh: str
        score: float

    model = SimpleNamespace(to=lambda _: model)
    patches = {
        'grounder': stub('grounder', detect=detect, load=lambda *_: (None, model),
                         frame_box=lambda *_: {'x': 0, 'y': 0, 'w': 0.2, 'h': 0.2}),
        'tagger': stub('tagger', load=lambda *_: model, tag_image=lambda *_: [
            Tag(1, 'Taxi', '出租车', 0.9), Tag(2, 'unlisted cue', '未列出', 0.9),
            Tag(3, 'Double-Decker Tram', '电车', 0.8), Tag(4, 'Double-Decker Streetcar on Rails', '电车', 0.7),
            Tag(5, 'Person', '人', 0.75),
        ]),
        'huggingface_hub': stub('huggingface_hub', hf_hub_download=lambda *_: None),
        'torch': stub('torch', __version__='test', set_num_threads=lambda *_: None),
        **{name: stub(name, __version__='test') for name in ['timm', 'torchvision', 'transformers']},
    }
    path = ROOT / 'analysis/ground/run.py'
    spec = importlib.util.spec_from_file_location('test_ground_run', path)
    runner = importlib.util.module_from_spec(spec)
    with tempfile.TemporaryDirectory() as temp, patch.dict(sys.modules, patches):
        spec.loader.exec_module(runner)
        runner.ROOT = Path(temp)
        view = 'test.future'
        content = runner.ROOT / 'content' / view
        content.mkdir(parents=True)
        (content / 'view.json').write_text(json.dumps({'V_Rounds': 2}))
        stills = runner.ROOT / 'stills' / view
        stills.mkdir(parents=True)
        for i, rgb in enumerate([(0, 0, 0), (255, 255, 255)], 1):
            Image.new('RGB', (12, 12), rgb).save(stills / f'{i:02d}.jpeg')
        def run(*extra):
            with patch.object(runner, 'fetch', return_value={'vocab.txt': Path('vocab.txt'), runner.json.loads(runner.LOCK.read_text())['tagger']['weights']: Path('weights')}), patch.object(sys, 'argv', ['run.py', '--view', view, '--threads', '1', *extra]):
                runner.main()

        run()

        stats = json.loads((content / 'proposals/stats.json').read_text())
        tags = json.loads((content / 'proposals/tags.json').read_text())
        rubric = json.loads((content / 'proposals/rubric.json').read_text())
        for index, pixel in enumerate([0, 255]):
            assert seen[index * per_frame:(index + 1) * per_frame] == [
                (pixel, (target['prompt'], *target.get('compareWith', []))) for target in targets
            ]
        assert len(stats['stats']) == 2 * per_frame
        assert {event['S_Label'] for event in stats['stats']} == {t['id'] for t in targets}
        assert tags['run']['D_Taxonomy'] == taxonomy_hash
        assert {label['L_Id'] for label in tags['statLabels']} == {'tag:taxi', 'tag:tram', 'tag:person'}
        assert tags['frameTags'][0]['E_Tags'] == [
            {'id': 'tag:taxi', 'score': 0.9}, {'id': 'tag:tram', 'score': 0.8}, {'id': 'tag:person', 'score': 0.75},
        ]
        assert next(label for label in tags['statLabels'] if label['L_Id'] == 'tag:tram')['L_Prompt'] == 'double-decker streetcar on rails'
        assert set(rubric['labels']) == {t['id'] for t in targets}

        base = runner.ROOT / "base"
        prior_tags = json.loads(json.dumps(tags))
        prior_tags["run"]["D_Prompts"] = {k: v for k, v in tags["run"]["D_Prompts"].items() if k not in additions}
        prior_stats = {k: [row for row in rows if row.get("L_Id", row.get("S_Label")) not in additions]
                       for k, rows in stats.items()}
        batch.save(base / "proposals/tags.json", prior_tags)
        batch.save(base / "proposals/stats.json", prior_stats)
        extended = runner.ROOT / "extended"
        seen.clear()
        run("--extend-stage", str(base), "--out", str(extended))
        assert len(seen) == 2 * len(additions)
        assert {phrases[0] for _, phrases in seen} == {t["prompt"] for t in targets if t["id"] in additions}
        extended_rows = batch.read(extended / "stats.json")["stats"]
        assert {json.dumps(row, sort_keys=True) for row in extended_rows} == {
            json.dumps(row, sort_keys=True) for row in stats["stats"]
        }

        legacy = {path.name: path.read_bytes() for path in (content / "proposals").glob("*.json")}
        hashes = {str(r): runner.sha256(stills / f"{r:02d}.jpeg") for r in (1, 2)}
        profile = runner.batch_profile("cpu", 1)
        manifest = {"views": {view: batch.view_spec({}, view, hashes, profile)}}
        job = runner.ROOT / "job.json"
        state = runner.ROOT / "state"
        args = ("--batch", str(job), "--checkpoint-dir", str(state / "checkpoints"))
        batch.save(job, batch.spec_for(manifest, view, 1, 2))
        fail_on = 255
        seen.clear()
        with pytest.raises(RuntimeError, match="interrupted detector"):
            run(*args)
        checkpoints = batch.checkpoint_path(state, manifest, view)
        assert sorted(path.name for path in checkpoints.iterdir()) == ["boxes-001.json", "ram-001.json", "ram-002.json"]
        assert len(seen) == per_frame
        with patch.object(batch, "check_masters"):
            with pytest.raises(ValueError, match="missing boxes-002.json"):
                batch.assemble(state, manifest, runner.ROOT / "incomplete", [view])
        assert not (runner.ROOT / "incomplete").exists()

        fail_on = None
        run(*args)
        assert [pixel for pixel, _ in seen] == [0] * per_frame + [255] * per_frame
        assert {path.name: path.read_bytes() for path in (content / "proposals").glob("*.json")} == legacy
        batch.save(job, {**batch.spec_for(manifest, view, 1, 2), "first": 0})
        with pytest.raises(SystemExit) as error:
            run(*args)
        assert error.value.code == 2

        # Restore uses canonical JSON key order; the proposal bytes still match the whole-view run.
        for path in checkpoints.glob("*.json"):
            batch.save(path, batch.read(path))
        output = runner.ROOT / "assembled"
        with patch.object(batch, "check_masters"):
            batch.assemble(state, manifest, output, [view])
        for name, old in legacy.items():
            expected = json.loads(old)
            assembled_bytes = (output / view / "proposals" / name).read_bytes()
            assembled = json.loads(assembled_bytes)
            if name == "tags.json":
                del expected["run"]["D_At"], assembled["run"]["D_At"]
            else:
                assert assembled_bytes == old
            assert assembled == expected
