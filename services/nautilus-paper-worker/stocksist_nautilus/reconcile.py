from __future__ import annotations

from stocksist_nautilus.models import PaperTrade


def reconcile_run(*, cash: float, trades: list[PaperTrade], closed_pnl: float) -> tuple[list[str], bool]:
    notes: list[str] = []
    ok = True
    buy_qty = sum(t.quantity for t in trades if t.side == "BUY")
    sell_qty = sum(t.quantity for t in trades if t.side == "SELL")
    if buy_qty != sell_qty and sell_qty > 0 and buy_qty > 0 and buy_qty != sell_qty:
        notes.append("partial_exit_not_modeled_in_v1")
        ok = False

    if len(trades) >= 2:
        entry = next(t for t in trades if t.side == "BUY")
        exit_trade = next(t for t in trades if t.side == "SELL")
        expected = round((exit_trade.price - entry.price) * entry.quantity - entry.fees - exit_trade.fees, 4)
        if expected != closed_pnl:
            notes.append(f"pnl_mismatch expected={expected} closed={closed_pnl}")
            ok = False

    if cash < 0:
        notes.append("negative_cash")
        ok = False

    if not notes:
        notes.append("reconciled")
    return notes, ok