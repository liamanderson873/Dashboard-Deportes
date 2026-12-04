import json

import pandas as pd
import pytest

from sports_dashboard.football.export_shots import export_shot_model
from sports_dashboard.football.features import SHOT_FEATURES
from sports_dashboard.football.models import _shot_model


def test_export_contains_fitted_parameters_and_sklearn_reference(tmp_path):
    frame = pd.DataFrame([dict(distance=8+i, angle=.8-i*.01, lateral=i*.2,
        minute=None if i == 0 else i*3, home=i%2, body='head' if i%2 else 'right-foot',
        situation='regular') for i in range(30)])
    model = _shot_model('logistic').fit(frame[SHOT_FEATURES], [i%2 for i in range(30)])
    destination = tmp_path / 'model.json'
    payload = export_shot_model(model, destination, season=2026, artifact_sha256='test')
    assert payload['coefficients'] == model.steps[-1][1].coef_[0].tolist()
    assert payload['medians'] == model.steps[0][1].named_transformers_['numbers'].steps[0][1].statistics_.tolist()
    assert json.loads(destination.read_text()) == payload
    references = json.loads(destination.with_name('football-xg-reference.json').read_text())
    assert len(references) == 7
    assert references[0]['expected'] == references[1]['expected']
    assert all(0 < r['expected'] < 1 for r in references)


def test_export_rejects_non_logistic_instead_of_silently_serving_wrong_model(tmp_path):
    frame = pd.DataFrame([dict(distance=10, angle=.3, lateral=2, minute=20, home=1,
                              body='head', situation='regular') for _ in range(100)])
    model = _shot_model('boosting').fit(frame[SHOT_FEATURES], [i%2 for i in range(100)])
    with pytest.raises(ValueError, match='requires'):
        export_shot_model(model, tmp_path / 'model.json', season=2026, artifact_sha256='test')
    assert not (tmp_path / 'model.json').exists()
