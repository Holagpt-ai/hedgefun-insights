PINNED_NAUTILUS_RELEASE = "1.231.0"


def assert_pinned_nautilus() -> str:
    import nautilus_trader

    installed = getattr(nautilus_trader, "__version__", None)
    if installed != PINNED_NAUTILUS_RELEASE:
        raise RuntimeError(f"Expected nautilus_trader=={PINNED_NAUTILUS_RELEASE}, got {installed!r}")
    return installed