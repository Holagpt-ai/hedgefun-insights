# NautilusTrader LGPL-3.0 notice (QT-01)

Stocksist QT-01 uses **NautilusTrader** (`nautilus_trader`, pinned **1.231.0**) only inside the isolated Python worker at `services/nautilus-paper-worker/`. It is **not** linked from the Vercel SPA bundle.

## Obligations if this worker is distributed (Docker image, binary, or combined deployment)

1. Provide copyright and license notices for NautilusTrader (LGPL-3.0-or-later).
2. Offer corresponding source for the LGPL library version shipped in the image and document any modifications.
3. Allow user replacement of the LGPL component (dynamic linking or equivalent container practice).
4. Application source that only calls the published API may remain under the Stocksist license, but combined-work notices must stay accurate.

## Stocksist position (research / Stage A foundation)

- No production worker image is published from this checkpoint without separate owner authorization.
- No live execution client is configured.
- Paper simulation output is labeled **delayed paper simulation**.

Upstream: [NautilusTrader](https://github.com/nautechsystems/nautilus_trader) — consult that repository for the authoritative LGPL text.