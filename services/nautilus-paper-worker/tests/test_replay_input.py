import json
from pathlib import Path

import pytest

from stocksist_nautilus.replay_input import MAX_EXPORT_BYTES, read_replay_export

FIXTURE = Path(__file__).parent / "fixtures" / "breakout_replay_v1.json"


@pytest.fixture
def export_payload():
    payload = json.loads(FIXTURE.read_text(encoding="utf-8"))
    return {**payload, "schema_version": "1", "interval": "1m", "symbol": "TEST", "venue": "XNAS"}


def test_reads_canonical_export(tmp_path, export_payload):
    path = tmp_path / "export.json"
    path.write_text(json.dumps(export_payload), encoding="utf-8")
    export = read_replay_export(path)
    assert export.signal.symbol == export.symbol == "TEST"
    assert len(export.bars) == 6


@pytest.mark.parametrize(
    ("mutate", "reason"),
    [
        (lambda job: job.update(symbol="OTHER"), "instrument must match"),
        (lambda job: job["signal"].update(data_delay="unknown"), "delayed signal"),
        (lambda job: job["signal"].update(detected_at="2024-06-03T14:32:00"), "timezone"),
        (lambda job: job["bars"].insert(1, job["bars"][0]), "increasing minute timestamps"),
        (lambda job: job["bars"][0].update(volume=-1), "nonnegative"),
        (lambda job: job["bars"][0].update(high=0.5), "consistent with high and low"),
    ],
)
def test_rejects_invalid_exports(tmp_path, export_payload, mutate, reason):
    mutate(export_payload)
    path = tmp_path / "export.json"
    path.write_text(json.dumps(export_payload), encoding="utf-8")
    with pytest.raises(ValueError, match=reason):
        read_replay_export(path)


def test_rejects_oversized_export(tmp_path):
    path = tmp_path / "export.json"
    path.write_bytes(b" " * (MAX_EXPORT_BYTES + 1))
    with pytest.raises(ValueError, match="exceeds"):
        read_replay_export(path)
