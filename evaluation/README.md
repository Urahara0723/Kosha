# Kosha evaluation

Run from the Kosha root with Python 3.10+ and Node 18+ on PATH.

    python -m evaluation.run --open

The default run is offline. It writes a self-contained dashboard and results.json under .local/evaluation. Use --out .local/baseline to preserve a snapshot. Failed checks are observations, not a failing process exit. Invalid input or a broken probe stops the run.

## Reading results

- The dataset contains 50 scenarios with three parallel utterances each. Keep all three together if splitting for tuning and validation. The JSONL file is authoritative.
- probes.cjs loads pure functions from web/app.js. Every utterance is checked by messageBudget. Selected scenarios check preference detection and basket edit helpers. These are component probes, not the whole conversation. Correct target resolution does not imply a successful basket mutation.
- fixtures.py runs kosha.live.offers_for against known English target quantities and synthetic listings. Comparison fixtures test fixed planner/ranker inputs, independently of query understanding. These repeat across languages. Do not count them as independent NLP evidence.
- Some rows have only the budget check. No model accuracy, live prices, voice, latency, or production success rate is inferred. Review free-text criteria manually. A missing local shortcut may be handled by the model.
- The default view lists queries with at least one failed check. Filter by language or component, or search a scenario ID such as K011 to compare its translations. Inspect expected and observed values and rerun after a fix.

## Model evaluation

    python -m evaluation.run --predictions saved.jsonl --out .local/replay
    python -m evaluation.run --adapter path/to/trusted_adapter.py --out .local/model

Saved predictions may cover a subset. A trusted adapter is an external Python script receiving JSONL on stdin with only id, language, query and context. Return one UTF-8 JSON object per ID on stdout. Send logs to stderr. No adapter or paid provider is invoked by default. External adapters control their own spending. Do not send private or secret data. Results include imported predictions.

Example output for one row:

    {"id":"K001-en","intent":"search","budget_inr":150,"targets":["chocolate:5 pcs"]}

Use the dataset's canonical English names and intent vocabulary. Targets describe affected products, not an entire resulting basket. Omit budget or use null when unspecified. Product names compare as case-insensitive sets, quantities use Kosha unit normalization with explicit multipack structure preserved. Scores do not establish semantic equivalence or constraint adherence. Missing model output is unscored. Expected outcomes and pass criteria are never passed to probes or adapters.

## History
Run python -m evaluation.run --label "Short description" --open to save a dated offline snapshot and view the latest details. Open .local/progress/index.html for the timeline. Ordinary offline runs append a snapshot automatically. Do not set --out to an archived directory. Imported predictions and adapter runs are excluded from automatic archiving to avoid copying private model data. Local snapshots are ignored by Git. Product checks measure direct name matches separately. The product suite began just before the matching changes. Run node tests/shopping_language.cjs and node tests/preferences.cjs for more regressions.

## Frozen 200
Run python -m evaluation.blind from the repository root. Requires the same Node and Python dependencies. Each run appends a new UTC directory under .local/blind200 with results, manifest and dashboard. Inspect the first run before tuning. One primary task per row. New synthetic wording, authored with implementation knowledge. No independent human sampling. First 180 rows test local functions with raw text. Last 20 isolate lexical matching with canonical product names. Do not compare with the original multi-check suite as an accuracy delta. After inspection this becomes a regression set.
