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
2. Kosha searches the three stores through Mindcase for New Delhi 110065. It checks quantities, brands and pack sizes. Sarvam Prism helps assess uncertain matches.
3. Compare by store or item. Switch between **Balanced**, **Cheapest**, **Best Value** and **Best Quality** to rank existing offers without another store search. Review alternatives and missing prices before relying on a partial total.
4. Copy the list or use Bulbul to hear it in English.

Live totals exclude checkout fees. Listings are cached for ten minutes. Ratings can be missing and stock can change. Kosha never places orders.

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

**Privacy and costs.** Live transcription and planning send audio or text to Sarvam. Product searches send queries and location to Mindcase. Keep `.env` and `.local/` private. Live searches require the existing shared spending ledger and fail closed on a fresh clone. Never reset the ledger. Kosha reserves up to ₹3 per three-store lookup against a ₹200 reservation ceiling. Reservations can exceed actual charges.

## Test and build

From an activated environment with Node.js available, run

~~~sh
python -m unittest discover -s tests -v
node tests/preferences.cjs
python -m kosha.export_demo
~~~

The static export goes to `.local/kosha-site/dist`. Publish only its contents at the root of `gh-pages`. The Python backend stays local.

Built by [Mohit Trivedi](https://github.com/Urahara0723) for the Sarvam Year-End Hackathon · [Iteration log](docs/iterations.md)
