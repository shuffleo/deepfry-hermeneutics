"""Verify the production run schedules the edited vocabulary without requiring model weights."""

import importlib.util
import json
import sys
import tempfile
from pathlib import Path
from types import ModuleType, SimpleNamespace
from unittest.mock import patch

from PIL import Image

from ground.taxonomy import ROOT, load_taxonomy


def test_every_still_gets_every_current_target():
    targets, taxonomy_hash = load_taxonomy()
    assert len(targets) == 132
    assert len({t['category'] for t in targets}) == 11
    seen = []
    emitted = SimpleNamespace(phrase=0, box=(0, 0, 6, 6), score=0.9)
    compare = SimpleNamespace(phrase=1, box=(6, 6, 9, 9), score=0.8)

    def detect(_processor, _model, image, phrases, *_thresholds):
        seen.append((image.getpixel((0, 0))[0], tuple(phrases)))
        return [emitted, compare] if len(phrases) > 1 else [emitted]

    def stub(name, **attrs):
        module = ModuleType(name)
        module.__dict__.update(attrs)
        return module

    patches = {
        'grounder': stub('grounder', detect=detect, load=lambda *_: (None, None), clean=str.lower,
                         frame_box=lambda *_: {'x': 0, 'y': 0, 'w': 0.2, 'h': 0.2}),
        'tagger': stub('tagger', load=lambda *_: None, tag_image=lambda *_: [
            SimpleNamespace(name='Taxi', name_zh='出租车', score=0.9),
            SimpleNamespace(name='unlisted cue', name_zh='未列出', score=0.9),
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
        with patch.object(runner, 'fetch', return_value={'vocab.txt': Path('vocab.txt'), runner.json.loads(runner.LOCK.read_text())['tagger']['weights']: Path('weights')}), patch.object(sys, 'argv', ['run.py', '--view', view]):
            runner.main()

        stats = json.loads((content / 'proposals/stats.json').read_text())
        tags = json.loads((content / 'proposals/tags.json').read_text())
        rubric = json.loads((content / 'proposals/rubric.json').read_text())
        for index, pixel in enumerate([0, 255]):
            assert seen[index * 132:(index + 1) * 132] == [
                (pixel, (target['prompt'], *target.get('compareWith', []))) for target in targets
            ]
        assert len(stats['stats']) == 264
        assert {event['S_Label'] for event in stats['stats']} == {t['id'] for t in targets}
        assert tags['run']['D_Taxonomy'] == taxonomy_hash
        assert {label['L_Id'] for label in tags['statLabels']} == {'tag:taxi'}
        assert set(rubric['labels']) == {t['id'] for t in targets}
