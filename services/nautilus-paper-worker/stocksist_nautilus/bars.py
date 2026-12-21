from __future__ import annotations

from stocksist_nautilus.models import CanonicalBar


def sort_bars(bars: list[CanonicalBar]) -> list[CanonicalBar]:
    return sorted(bars, key=lambda row: row.utc_ms)


def bar_at_or_after(bars: list[CanonicalBar], utc_ms: int) -> CanonicalBar | None:
    for row in bars:
        if row.utc_ms >= utc_ms:
            return row
    return None


def bars_after(bars: list[CanonicalBar], utc_ms: int) -> list[CanonicalBar]:
    return [row for row in bars if row.utc_ms > utc_ms]