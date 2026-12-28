# Kosha

Public sample target [GitHub Pages](https://urahara0723.github.io/Kosha/). Build with `python -m kosha.export_demo`. Pages reads printed English sample lists on-device via + or paste. Public demo uses shared store cards, four preferences and local Ask actions. Compare delivery fees shows Breakfast at INR 145 including simulated fees. The split baseline costs INR 160.

Run `python -m kosha.web --preview --open` for offline examples. Start-Kosha.cmd opens the local market app. Voice and free-form plans require Sarvam. Live Mindcase prices for the selected PIN exclude checkout fees. Preserve the shared ledger and follow AGENTS.md.

- web/app.js handles the planner and web/demo.js runs sample comparisons.
- kosha/streaming.py and voice.py handle speech. shopping.py, live.py, prism.py and ranking.py handle plans and offers.
- See [work queue](TODO.md) and [iteration log](docs/iterations.md). Checkpoint 2 was submitted with the earlier recording.
Ask Kosha runs in the live shopping dialog. kosha/ask.py handles confirmed-plan proposals and advisory Gemma reviews. Use mocked services for offline checks.
Ask uses kosha/languages.py for 23 chat input choices and 11 Bulbul reply languages. Native chat audio uses /ask/<code> on the voice relay.
Mindcase reservation ceiling INR 300. Preserve prior reservations and reserve INR 1 per store attempt. Actual charges vary.
Use one server. Local normalized price cache lasts ten minutes across restarts. Existing products on edits are cache-only. Use the ledger for the current balance.
Checkpoint supersedes gross reservation sum. Use accounted(db). Three initial results per store, up to two automatic ten-result retries per basket session (one supported store per missed product), manual store search available, INR 300 ceiling. Do not remove checkpoint or original reservations.
The live planner uses delivery PIN input and kosha/locations.py with a 10 km approximate nearby fallback per store. Keep sample receipts offline.

Ask Kosha uses current offers for replacements, savings and explanations. Exclusions last for the basket session. Shopping mic requests Roman script with grocery vocabulary and raw fallback. Ask Kosha speech is unchanged. Local market grocery rows go straight to comparison with explicit quantities. Offline rows use sample packs.

The + menu offers Add a photo and Grocery list. Paste or drop one grocery image into home or Ask Kosha. Home compares on submit, Ask proposes edits. Local photo scans, automatic microphone dictation and translation require updated requirements-voice.txt. Hosted agents need separate configuration. Studio is an opt-in CLI. See README.
Check /kosha-health ceilingPaise and build to distinguish stale local servers from ledger exhaustion.

Offline CI installs requirements-voice.txt and checks voice and SDK imports before running unittest.
