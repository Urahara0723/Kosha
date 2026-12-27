# Kosha

Public sample target [GitHub Pages](https://urahara0723.github.io/Kosha/). Build with `python -m kosha.export_demo`. Breakfast costs INR 145 including simulated fees. The split baseline costs INR 160.

Run `python -m kosha.web --preview --open` for offline examples. Start-Kosha.cmd opens the local market app. Voice and free-form plans require Sarvam. Live Mindcase prices for the selected PIN exclude checkout fees. Preserve the shared ledger and follow AGENTS.md.

- web/app.js handles the planner and web/demo.js runs sample comparisons.
- kosha/streaming.py and voice.py handle speech. shopping.py, live.py, prism.py and ranking.py handle plans and offers.
- See [work queue](TODO.md) and [iteration log](docs/iterations.md). Checkpoint 2 was submitted with the earlier recording.
Ask Kosha runs in the live shopping dialog. kosha/ask.py handles confirmed-plan proposals and advisory Gemma reviews. Use mocked services for offline checks.
Ask uses kosha/languages.py for 23 chat input choices and 11 Bulbul reply languages. Native chat audio uses /ask/<code> on the voice relay.
Mindcase reservation ceiling INR 250. Preserve prior reservations and reserve INR 1 per store attempt. Actual charges vary.
Use one server. Local normalized price cache lasts ten minutes across restarts. Existing products on edits are cache-only. Use the ledger for the current balance.
Checkpoint supersedes gross reservation sum. Use accounted(db). Three initial results per store, optional ten-result search for one unmatched store per click, INR 250 ceiling. Do not remove checkpoint or original reservations.
The live planner uses delivery PIN input and kosha/locations.py with a 10 km approximate nearby fallback per store. Keep sample receipts offline.
