"""Map Stocksist identifiers to Nautilus instrument ids (no live trading)."""

from __future__ import annotations

from stocksist_nautilus.models import CanonicalBar


def equity_instrument_id(symbol: str, venue: str = "XNAS") -> str:
    return f"{symbol.upper()}.{venue}.EQUITY"


def validate_nautilus_bar_types(symbol: str, sample: CanonicalBar) -> str:
    """Import check: Nautilus Bar types construct from Stocksist OHLCV."""
    from nautilus_trader.model.data import Bar, BarType
    from nautilus_trader.model.identifiers import InstrumentId
    from nautilus_trader.model.objects import Price, Quantity

    instrument = InstrumentId.from_str(equity_instrument_id(symbol, "XNAS"))
    bar_type = BarType.from_str(f"{instrument}-1-MINUTE-LAST-EXTERNAL")
    Bar(
        bar_type=bar_type,
        open=Price.from_str(f"{sample.open:.4f}"),
        high=Price.from_str(f"{sample.high:.4f}"),
        low=Price.from_str(f"{sample.low:.4f}"),
        close=Price.from_str(f"{sample.close:.4f}"),
        volume=Quantity.from_int(int(sample.volume)),
        ts_event=sample.utc_ms * 1_000_000,
        ts_init=sample.utc_ms * 1_000_000,
    )
    return bar_type.to_str()