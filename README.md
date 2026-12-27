# Kosha

**Compare the cost of your whole shopping list across Blinkit, Zepto and Instamart.**

[Try Kosha on GitHub Pages](https://urahara0723.github.io/Kosha/) · [15-second checkpoint video](https://urahara0723.github.io/Kosha/Kosha-Story.mp4) · [Vertical video](https://urahara0723.github.io/Kosha/Kosha-Story-Vertical.mp4)

[![Kosha sample shopping planner](docs/Market-Desktop.png)](https://urahara0723.github.io/Kosha/)

## Can you get breakfast for ₹150?

Choose **Breakfast**, then **Plan basket**. Buying milk and bread wherever each is cheapest costs ₹160 after two delivery fees. Kosha finds a ₹145 basket with ₹5 left. The chart shows how the stores compare.

These are simulated prices and fees. The public demo runs in your browser with eight sample products and needs no keys. The videos show the earlier hackathon checkpoint.

![Breakfast basket and store totals](docs/Basket-Desktop.png)

[Mobile planner](docs/Market-Mobile.png) · [Mobile comparison](docs/Basket-Mobile.png) · [Local app on desktop](docs/Kosha-Desktop.png) · [Local app on mobile](docs/Kosha-Mobile.png)

## What the Python app adds

Try “I want pasta for two under ₹500. I already have garlic.”

1. Type or speak. Saaras handles voice input. Sarvam 105B turns the request into a list with quantities and a budget. Kosha can ask a yes/no question for ambiguous products such as earbuds.
2. Kosha searches the three stores through Mindcase for your delivery PIN (default 110065). It checks quantities, brands and pack sizes. Sarvam Prism helps assess uncertain matches.
3. Compare by store or item. Switch between **Balanced**, **Cheapest**, **Best Value** and **Best Quality** to rank existing offers without another store search. Review alternatives and missing prices before relying on a partial total.
4. Copy the list or use Bulbul to hear it in English.

Live totals exclude checkout fees. Listings are cached for ten minutes. Ratings can be missing and stock can change. Kosha never places orders.

## Delivery PIN

Enter a six-digit PIN above the live planner. The browser remembers the last selected PIN. Each platform uses the exact PIN when listed, otherwise the nearest mapped service PIN within 10 km. These distances are approximate, measured between postal centres. Nearby prices may appear in comparisons, so check delivery in the store app. Missing products do not trigger additional paid searches. Examples use simulated prices regardless of PIN.

The local PIN index in `kosha/pins.csv` contains PIN, latitude and longitude. Coordinates are medians of [India Post GIS points from DataMeet, cleaned by Purushottam Mohanty](https://github.com/purushottammohanty/indiapost-gis), supplemented with [GeoNames India postal data](https://download.geonames.org/export/zip/IN.zip) for missing PINs. GeoNames data is used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only approximate PIN coordinates are retained.

## Run locally

Use Python 3.13. In Windows PowerShell, run the following from the repository root.

~~~powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-voice.txt
.\.venv\Scripts\python.exe -m kosha.web --preview --open
~~~

For live mode, copy the example once and fill in your own keys locally.

~~~powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
.\Start-Kosha.cmd
~~~

On other platforms, activate a virtual environment, install the voice requirements and run `python -m kosha.web --open`. Use the printed URL if another app occupies the default port.

**Balanced ranking.** Kosha compares actual whole-pack costs before checkout fees. For ranking only, each item can earn up to 4% of its cheapest price for unit savings, 4% for ratings backed by review counts and 2% for a preferred match. Excess quantity reduces the unit bonus when the requested amount is known. Missing evidence earns no bonus. Lower adjusted cost wins and the actual price determines budget eligibility. These are provisional product defaults. Expand How scores work for the formula.

**Privacy and costs.** Live transcription and planning send audio or text to Sarvam. Product searches send queries and location to Mindcase. Keep `.env` and `.local/` private. Live searches require the existing shared spending ledger and fail closed on a fresh clone. Never reset the ledger. Kosha reserves up to ₹3 per three-store lookup against a ₹250 reservation ceiling. An optional deeper search checks up to ten results at one unmatched store and reserves up to INR 1 extra. Results are cached for ten minutes. Reservations can exceed actual charges.

## Test and build

From an activated environment with Node.js available, run

~~~sh
python -m unittest discover -s tests -v
node tests/preferences.cjs
python -m kosha.export_demo
~~~

The static export goes to `.local/kosha-site/dist`. Publish only its contents at the root of `gh-pages`. The Python backend stays local.

Built by [Mohit Trivedi](https://github.com/Urahara0723) for the Sarvam Year-End Hackathon · [Iteration log](docs/iterations.md)
