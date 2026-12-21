# QT-01 isolated worker — build/test only until separately authorized to deploy.
FROM python:3.12-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends build-essential && rm -rf /var/lib/apt/lists/*
COPY services/nautilus-paper-worker /app
RUN pip install --no-cache-dir -e ".[dev]"
RUN pytest -q
CMD ["stocksist-paper-replay", "--fixture", "tests/fixtures/breakout_replay_v1.json"]