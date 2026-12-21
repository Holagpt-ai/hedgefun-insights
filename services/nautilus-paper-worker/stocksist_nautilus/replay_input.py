"""Bounded offline replay input for a single Stocksist scanner signal."""

from datetime import datetime, timedelta
from pathlib import Path
from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, TypeAdapter, model_validator

from stocksist_nautilus.models import CanonicalBar, ScannerSignalEnvelope, StrategyConfig

MAX_EXPORT_BYTES = 512 * 1024
MAX_BARS = 390
TIMEZONE_AWARE = TypeAdapter(AwareDatetime)


class ReplayExport(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    schema_version: Literal["1"]
    interval: Literal["1m"]
    symbol: str = Field(min_length=1, max_length=24)
    venue: str = Field(pattern=r"^[A-Z0-9]{4}$")
    session_close_utc_ms: int = Field(gt=0, le=253402300799999)
    bars: list[CanonicalBar] = Field(min_length=1, max_length=MAX_BARS)
    signal: ScannerSignalEnvelope
    strategy_config: StrategyConfig

    @model_validator(mode="after")
    def validate_window(self) -> "ReplayExport":
        signal = self.signal
        if (signal.symbol, signal.venue) != (self.symbol, self.venue):
            raise ValueError("Signal and bar export instrument must match")
        if signal.session != "regular" or signal.data_delay != "delayed":
            raise ValueError("Replay requires a regular-session delayed signal")
        detected: datetime = TIMEZONE_AWARE.validate_python(signal.detected_at)
        event = TIMEZONE_AWARE.validate_python(signal.event_at)
        provider = TIMEZONE_AWARE.validate_python(signal.provider_at)
        if event > detected or provider > detected:
            raise ValueError("Signal source timestamps must precede or equal detection")

        first_bar_ms = self.bars[0].utc_ms
        detected_ms = int(detected.timestamp() * 1000)
        if not first_bar_ms <= detected_ms <= self.bars[-1].utc_ms:
            raise ValueError("Signal detection must be inside the bar window")
        if not 0 <= self.session_close_utc_ms - first_bar_ms <= timedelta(hours=6, minutes=30).total_seconds() * 1000:
            raise ValueError("Replay window must fit inside one regular session")

        previous_ms = 0
        for bar in self.bars:
            if not previous_ms < bar.utc_ms <= self.session_close_utc_ms or bar.utc_ms % 60_000:
                raise ValueError("Bars must have unique, increasing minute timestamps before or at session close")
            if not 0 < bar.low <= min(bar.open, bar.close) <= max(bar.open, bar.close) <= bar.high < float("inf"):
                raise ValueError("Bar prices must be finite, positive and consistent with high and low")
            if not 0 <= bar.volume < float("inf"):
                raise ValueError("Bar volume must be finite and nonnegative")
            previous_ms = bar.utc_ms
        return self


def read_replay_export(path: Path) -> ReplayExport:
    with path.open("rb") as source:
        payload = source.read(MAX_EXPORT_BYTES + 1)
    if len(payload) > MAX_EXPORT_BYTES:
        raise ValueError(f"Replay export exceeds {MAX_EXPORT_BYTES} bytes")
    return ReplayExport.model_validate_json(payload)
