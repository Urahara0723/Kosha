# Kosha

Solo project for the Sarvam Year-End Hackathon, Save More Money track. A shopper states a grocery list and budget. Kosha compares complete baskets including delivery fees while preserving quantities and requested brands.

## Start here

Public sample demo https://kosha-basket.dewyadage32.chatgpt.site uses web/demo.js. Run python -m kosha.export_demo to rebuild. The project and first Day 2 post are pending review.

- Run `python -m kosha.web --preview` from the repo. Append `market` to the printed URL. The default port is 8765 and may change. The root URL serves the split planner.
- Select Breakfast and Plan basket. Expected sample total is INR 145 on a budget of INR 150. Buying the cheapest items separately costs INR 160 after two fees.
- Preview uses sample data. On /market, type unique catalogue names for one pack each or use + to set quantities. Live mode uses `python -m kosha.web` and a local SARVAM_API_KEY for custom text.

## Where to work

| Area | Relevant files and decisions |
| --- | --- |
| Request handling | kosha/web.py serves both layouts. /plan uses Sarvam 105B. /basket prices a structured list locally. |
| Grocery logic | kosha/intent.py extracts and validates requests, including brand and pack constraints. kosha/planner.py compares store combinations with delivery fees. Eight products and three stores use simulated offers. |
| Budget | kosha/mindcase_budget.py contains spend controls. No live commerce integration. Follow AGENTS.md before enabling paid traffic. |
| Interface | web/index.html and web/app.js share controls. web/style.css is shared and web/market.css styles /market. Keep the selected bag wordmark, #0276DB, Bricolage Grotesque and Instrument Sans. |
| Evidence | tests/ covers intent, planning, budget and recovery. docs/iterations.md records results. Reuse docs/Kosha-Story.mp4 and docs/Kosha-Story-Vertical.mp4 for the current 15-second demo. |

## Verified on 26 December 2026

Checkpoint 2 was submitted through Tally. Public GitHub commit 2cf5b1c includes the demo and README. The live recording uses Sarvam for text extraction with simulated prices. Voice input is local only via /voice and kosha/voice.py, tested with a mock. No live inventory or ordering. Confirmed Sarvam usage was 2,376 tokens plus an earlier interrupted request of unknown usage. Mindcase spend was INR 0 of 200.

See [TODO.md](TODO.md) for open work. Check external status before repeating a submission.
