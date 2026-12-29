# Kosha

**Which store has your whole basket, and what will it cost?**

Type a list, speak in Hindi, English or Hinglish, or paste a photo. Kosha compares Blinkit, Zepto and Instamart, flags missing items and lets you change your list in conversation.

[**Watch the 95-second demo**](https://urahara0723.github.io/Kosha/watch.html) · [**Try Kosha**](https://urahara0723.github.io/Kosha/)

Built for the **Sarvam Year-End Hackathon**. [Download the MP4](https://urahara0723.github.io/Kosha/Kosha-Demo.mp4) · [Run locally](#run-locally) · [Sarvam integrations](#sarvam-products-used)

No login needed. The browser demo uses sample prices. The Python app adds live product searches and Sarvam services with private configuration.

[![Kosha sample shopping planner](docs/Market-Desktop.png)](https://urahara0723.github.io/Kosha/)

## Try a ₹150 breakfast

Choose **Breakfast** and **Find prices**, then ask **Why this store?** In the sample basket, Blinkit covers the list for ₹125 and Zepto costs ₹128 before fees. The cheapest individual picks total ₹120 across stores. Select **Compare delivery fees** to see why splitting an order can cost more at checkout.

![Store comparison for the sample breakfast](docs/Basket-Desktop.png)

| Build a list | Compare stores | Ask about the result |
| --- | --- | --- |
| ![Mobile shopping list](docs/Market-Mobile.png) | ![Mobile store comparison](docs/Basket-Mobile.png) | ![Ask Kosha explains the price difference](docs/Ask-Mobile.png) |

[Desktop chat](docs/Ask-Desktop.png) · [Local planner on desktop](docs/Kosha-Desktop.png) · [Local planner on mobile](docs/Kosha-Mobile.png)

The embedded screenshots show the public sample flow. The local planner links show the Python app. The walkthrough includes a 30-second tour of the website starting at 0:48.

## What runs where

| Feature | [GitHub Pages](https://urahara0723.github.io/Kosha/) | Local Python app |
| --- | --- | --- |
| Shopping | Eight sample products with simulated prices and ratings | Custom products, brands, pack sizes and delivery PIN |
| Image input | Printed English lists, processed on-device with Tesseract.js | Sarvam Document AI reads lists and receipts |
| Ask Kosha | Local commands and sample alternatives | Text, voice, photos, contextual edits and meal planning |
| Charges | No paid API calls or keys | Configured services can use credits |

On the demo, use **+ → Add a photo**, paste or drop a JPG or PNG up to 4 MB. Try a printed list with Milk 2 L, Bread 400 g and Eggs 6 on separate lines. Only supported sample packs can be compared.

## Sarvam products used

The Python app connects to Sarvam. The GitHub Pages demo runs locally in the browser with sample data. Each link below opens the implementation.

| Product | What it does in Kosha |
| --- | --- |
| [Sarvam 105B](kosha/intent.py) | Extracts items, quantities and constraints. In [Ask Kosha](kosha/ask.py), it proposes basket edits for the app to validate. |
| [Sarvam Prism](kosha/prism.py) | Helps decide whether a store listing matches the requested product. Kosha calculates pack counts and totals. |
| [Token Factory](kosha/ask.py) | Runs Gemma 4 for a second opinion when you choose **Review basket**. |
| [Saaras v4](kosha/streaming.py) | Transcribes spoken follow-ups and translates spoken shopping requests. |
| [Dictate](kosha/sarvam_tools.py) | Turns a recorded microphone clip into cleaned-up text for the shopping list. |
| [Bulbul v3](kosha/voice.py) | Reads basket summaries and conversational replies aloud. |
| [Mayura / Sarvam Translate](kosha/sarvam_tools.py) | Translates shopping lists and supports Roman script for selected languages. |
| [Document AI](kosha/sarvam_tools.py) | Extracts text from a shopping list or receipt before 105B turns it into items. |
| [Cowork via Managed Agents](kosha/setup_cowork.py) | Optional hosted agent for meal ideas and missing ingredients based on the basket. |
| [Voice Agents](kosha/sarvam_tools.py) | Optional spoken guide for general questions. Use the Ask Kosha microphone to edit your basket. |
| [Content Studio](kosha/studio.py) | Optional command-line tool for dubbing a creator's demo video. Runs separately from shopping. |

[Mindcase](kosha/products.py) supplies live store listings. Kosha compares pack sizes, prices and ratings, then explains which store fits your preferences.

## How a basket becomes a recommendation

1. **Understand the request.** Try “Pasta for two under ₹500. I already have garlic.” Kosha separates ingredients, quantities, exclusions and budget. An amount next to one product can be an item price rather than a basket limit.
2. **Find comparable listings.** Mindcase supplies store results. Kosha checks product names, variants, units and multipacks. It flags uncertain sizes and distinguishes incomplete results from confirmed matches.
3. **Rank the options.** Balanced, Cheapest, Best Value and Best Quality change how offers are ranked. Only complete single-store baskets within budget can win. Kosha Mix combines offers across stores. Separate orders can incur extra fees.
4. **Revise the basket.** A selected replacement or new search updates comparisons. Review substitutions before buying. Live totals exclude checkout fees and Kosha never places orders.

## Delivery PIN

Enter a six-digit PIN above the live planner. The browser remembers the last selected PIN. Each platform uses the exact PIN when listed, otherwise the nearest mapped service PIN within 10 km. These distances are approximate, measured between postal centres. Nearby prices may appear in comparisons, so check delivery in the store app. Limited automatic retries can use additional credits. Examples use simulated prices regardless of PIN.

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

## Ask Kosha

Open the penguin in the basket. Type or use the microphone. The **More** menu holds language, translation, the optional hosted voice guide and session checks.

| Try saying | What Kosha does |
| --- | --- |
| “Find alternatives for oil.” Then “Remove it.” | Uses the recent item to propose a removal. If the reference is unclear, asks which item. |
| “I have oil and coriander leaves, remove them.” Then “No, just oil.” | Revises the pending removal before you confirm. |
| “Make it cheaper.” | Compares the current offers and shows savings you can apply. |
| “Plan two breakfasts with my basket.” | Sends the task and basket context to the configured Managed Agent for suggestions. |
| “Review basket.” | Checks picks and quantities with a separate model. |
| “Undo.” | Restores a previous basket in the current session. |

Simple commands run locally. For more complex edits, the model can propose changes to individual rows. Kosha validates those operations together, previews changes and keeps unrelated rows. An explicit full replan can still replace the list. Check ambiguous quantities, especially when switching between pieces and weight.

With Playwright and Chrome installed, run python -m tests.ask_browser to replay simulated offers and review responses locally.

### Produce searches

Kosha recognises regional produce names including aloo, pyaaz, tamatar, nimbu and dhaniya. A vegetable list uses Coriander Leaves for plain coriander. Seeds, powders and named varieties retain their specific queries. Bunches are compared only with explicit bunch sizes. The offline replay runs with python -m tests.produce_browser using Chrome and Playwright.

### Grocery list

In the local market, open Grocery list, type a product or brand, choose an amount and unit, then press Enter to add another row. Budget is optional. Use list replaces the search field. Find prices starts comparison. Up to 15 items and 400 characters. The offline demo uses sample packs only.

On the home screen, sending a photo starts a price comparison and can use Mindcase credits. In Ask Kosha, a photo alone proposes adding groceries. Ask a question or specify changes such as "Add only the fruit". Confirm basket edits before new searches. Removing a thumbnail before sending makes no upload. Use a readable list or receipt. Unlabelled objects are outside this text-based workflow.

### Optional agent setup

**Hosted features** remain hidden until configured in your private .env file. These integrations need a live account check.

- In Ask Kosha, type or say "Cowork, compare stores" or "Cowork, make it cheaper" to use existing offers locally. Confirm savings before switching. For custom tasks, run `python -m kosha.setup_cowork` once to create and deploy a Sarvam Managed Agent and save its ID in .env, or set KOSHA_COWORK_AGENT_ID to an existing shopping agent without external tools. Restart Kosha. "Cowork, plan two breakfasts" and the meal button send basket data to Sarvam and can use credits. Each custom task starts a separate session and returns advice only.
- For Voice Agents, deploy a shopping guide that explains comparisons without claiming it can change the basket. Set the three widget IDs and the separate private KOSHA_VOICE_SERVER_KEY in .env. Only the local backend uses the key to request a signed call URL. The public demo cannot issue sessions. The separate voice guide loads on demand. Use the main chat microphone for basket edits.

**Content Studio** is a creator tool. Use your own single-speaker English recording and a preset voice. Replace PRESET_ID and JOB_ID below. The first command submits a paid job with cloning disabled. The second saves available exports under .local/studio. Check the dashboard before retrying an interrupted upload.

~~~powershell
.\.venv\Scripts\python.exe -m kosha.studio --video .local\demo.mp4 --target hi-IN --voice PRESET_ID --submit-paid
.\.venv\Scripts\python.exe -m kosha.studio --collect JOB_ID
~~~

**Privacy and costs.** Live transcription and planning send audio or text to Sarvam. Product searches send queries and location to Mindcase. Keep `.env` and `.local/` private. Live searches require the existing shared spending ledger and fail closed on a fresh clone. Never reset the ledger. Kosha reserves up to ₹3 per three-store lookup against a ₹550 project reservation ceiling with a separate ₹200 hosted-demo sublimit. After the initial three listings per store, Kosha can retry up to two missed products per basket session, one supported store per product and up to ten listings per retry. This reserves up to INR 2 extra per session. Manual deeper searches reserve up to INR 1 each. Cached searches and unsupported locations are skipped for automatic retries. Partial subtotals exclude missing items and cannot win. Results are cached for ten minutes. Reservations can exceed actual charges.

## Code map

| Path | Responsibility |
| --- | --- |
| [web](web/) | Search, list builder, store comparison, voice controls and conversation state |
| [kosha/web.py](kosha/web.py) | Local HTTP routes and session access controls |
| [kosha/ask.py](kosha/ask.py) and [kosha/brands.py](kosha/brands.py) | Edit validation, brand preferences and exclusions |
| [kosha/products.py](kosha/products.py) and [kosha/live.py](kosha/live.py) | Store queries, caching, product matching and quantity arithmetic |
| [kosha/ranking.py](kosha/ranking.py) | Offer scoring and selection |
| [kosha/sarvam_tools.py](kosha/sarvam_tools.py) | Document, translation and agent integrations |
| [evaluation](evaluation/) and [tests](tests/) | Offline queries, fixtures and regression tests |
| [Iteration notes](docs/iterations.md) | Changes, experiments and known limitations |

## Reproduce the checks

The latest offline run had 128 passing Python tests. All 150 development queries passed their assigned checks. The separate 200-query set passed 198 checks at the query level after tuning. These are component results on known fixtures. They do not measure end-to-end speech, availability or model accuracy. See the [evaluation guide](evaluation/README.md) for scope and failure analysis.

From an activated environment with Node.js available, run

~~~sh
python -m unittest discover -s tests -v
node tests/preferences.cjs
node tests/shopping_language.cjs
python -m evaluation.run --open
python -m evaluation.blind
python -m kosha.export_demo
~~~

The static export goes to `.local/kosha-site/dist`. Publish only its contents at the root of `gh-pages`. The Python backend stays local.

Built by [Mohit Trivedi](https://github.com/Urahara0723) for the Sarvam Year-End Hackathon · [Iteration log](docs/iterations.md)

[Private judge deployment guide](deploy/README.md) · VPS setup, voice, access controls and persistent spending limits.
