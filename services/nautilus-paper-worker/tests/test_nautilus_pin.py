import pytest

pytest.importorskip("nautilus_trader")

from stocksist_nautilus.nautilus_map import validate_nautilus_bar_types
from stocksist_nautilus.models import CanonicalBar
from stocksist_nautilus.version import assert_pinned_nautilus, PINNED_NAUTILUS_RELEASE


def test_pinned_release():
    assert PINNED_NAUTILUS_RELEASE == "1.231.0"
    assert assert_pinned_nautilus() == "1.231.0"


def test_bar_type_mapping():
    sample = CanonicalBar(utcMs=1, open=1, high=2, low=0.5, close=1.5, volume=100)
    bar_type = validate_nautilus_bar_types("TEST", sample)
    assert "TEST" in bar_type