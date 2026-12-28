# Kosha

**Compare the cost of your whole shopping list across Blinkit, Zepto and Instamart.**

[Try Kosha on GitHub Pages](https://urahara0723.github.io/Kosha/) · [15-second checkpoint video](https://urahara0723.github.io/Kosha/Kosha-Story.mp4) · [Vertical video](https://urahara0723.github.io/Kosha/Kosha-Story-Vertical.mp4)

[![Kosha sample shopping planner](docs/Market-Desktop.png)](https://urahara0723.github.io/Kosha/)

## Can you get breakfast for ₹150?

Choose **Breakfast**, then **Find prices**. Explore the store cards and Ask Kosha, then select **Compare delivery fees** to see the cheapest combination with simulated delivery. Buying milk and bread wherever each is cheapest costs ₹160 after two delivery fees. Kosha finds a ₹145 basket with ₹5 left. The chart shows how the stores compare.

The comparison uses simulated prices and ratings. The delivery comparison optimises the full list again with sample fees. The public demo runs in your browser with eight sample products and needs no keys. The videos show the earlier hackathon checkpoint.

On GitHub Pages, choose **+ → Add a photo**, paste or drop one JPG or PNG up to 4 MB, then select **Find prices**. Try a printed English list with one item per line, such as Milk 2 L, Bread 400 g and Eggs 6. Try “skip eggs” or add new items through Ask Kosha. Tesseract.js downloads its recognition files from the demo site on first use. Recognition runs on-device. The photo is never uploaded. Only supported whole sample packs are compared. Handwriting, other languages and free-form image instructions need the local Sarvam app.

![Breakfast basket and store totals](docs/Basket-Desktop.png)

[Mobile planner](docs/Market-Mobile.png) · [Mobile comparison](docs/Basket-Mobile.png) · [Local app on desktop](docs/Kosha-Desktop.png) · [Local app on mobile](docs/Kosha-Mobile.png)

## What the Python app adds

Try “I want pasta for two under ₹500. I already have garlic.”

1. Type or speak. Dictate cleans shopping requests automatically. Saaras handles Ask Kosha follow-ups. Sarvam 105B turns the request into a list with quantities and a budget. Kosha can ask a yes/no question for ambiguous products such as earbuds.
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

### Ask Kosha

Open Ask Kosha beside a priced basket. Try "Keep the eggs but change the chocolate", then "option 2" or use Replace. Ask "Why is this one more expensive?" or "Undo". A budget what-if previews the effect. "Make it cheaper" shows available savings before you apply them. Store explanations compare complete store baskets separately from your current picks. Checkout fees are excluded.

"Avoid Cadbury" filters assistant alternatives and savings suggestions in this session. "Clear exclusions" restores them. The main comparison still shows the market. These shortcuts work in English. Other languages use the existing conversational model. Review basket combines the selected subtotal with a Token Factory check. AI and spoken replies may use credits.

With Playwright and Chrome installed, run python -m tests.ask_browser to replay simulated offers and review responses locally.

### Produce searches

Kosha recognises regional produce names including aloo, pyaaz, tamatar, nimbu and dhaniya. A vegetable list uses Coriander Leaves for plain coriander. Seeds, powders and named varieties retain their specific queries. Bunches are compared only with explicit bunch sizes. The offline replay runs with python -m tests.produce_browser using Chrome and Playwright.

### Grocery list

In the local market, open Grocery list, type a product or brand, choose an amount and unit, then press Enter to add another row. Budget is optional. Use list replaces the search field. Find prices starts comparison. Up to 15 items and 400 characters. The offline demo uses sample packs only.

### Sarvam shopping tools

The local app uses Saaras for speech, 105B for planning, Prism for uncertain matches, Token Factory for basket review and Bulbul for spoken replies. Install the updated requirements above and restart with Start-Kosha.cmd --fresh. These optional actions can use Sarvam credits. GitHub Pages stays on sample data.

| Where | What you can do |
| --- | --- |
| Shopping microphone | Dictate requests Roman script for all languages. If cleanup looks unreliable, the original transcript may appear. Speak, pause and review the cleaned text before searching. |
| Photos | Paste, drop or attach one JPG or PNG up to 4 MB in search or Ask Kosha. Type an optional instruction and send. Hide personal information first. Document AI reads the image and 105B interprets the extracted text with your message. |

On the home screen, sending a photo starts a price comparison and can use Mindcase credits. In Ask Kosha, a photo alone proposes adding groceries. Ask a question or specify changes such as "Add only the fruit". Confirm basket edits before new searches. Removing a thumbnail before sending makes no upload. Use a readable list or receipt. Unlabelled objects are outside this text-based workflow.

| Ask Kosha > Translate & plan | Translate the English basket using Mayura or Sarvam Translate. Romanisation is available for selected languages. The original choices and prices stay intact. |

**Hosted features** remain hidden until configured in your private .env file. These integrations need a live account check.

- For Cowork, connect a compatible deployed Managed Agent using KOSHA_COWORK_AGENT_ID. Give it no external tools. Instruct it to suggest three meals using the supplied groceries, separate missing ingredients and never place orders. Only the meal planning button sends the list to this agent.
- For Voice Agents, deploy a shopping guide that explains comparisons without claiming it can change the basket. Copy the public widget fields listed in .env.example and restrict the widget to your app origin. These fields are visible to the browser. Never enter a private key. The separate voice guide loads on demand. Use Talk to Kosha for basket edits.

**Content Studio** is a creator tool. Use your own single-speaker English recording and a preset voice. Replace PRESET_ID and JOB_ID below. The first command submits a paid job with cloning disabled. The second saves available exports under .local/studio. Check the dashboard before retrying an interrupted upload.

~~~powershell
.\.venv\Scripts\python.exe -m kosha.studio --video .local\demo.mp4 --target hi-IN --voice PRESET_ID --submit-paid
.\.venv\Scripts\python.exe -m kosha.studio --collect JOB_ID
~~~

**Privacy and costs.** Live transcription and planning send audio or text to Sarvam. Product searches send queries and location to Mindcase. Keep `.env` and `.local/` private. Live searches require the existing shared spending ledger and fail closed on a fresh clone. Never reset the ledger. Kosha reserves up to ₹3 per three-store lookup against a ₹300 reservation ceiling. After the initial three listings per store, Kosha can retry up to two missed products per basket session, one supported store per product and up to ten listings per retry. This reserves up to INR 2 extra per session. Manual deeper searches reserve up to INR 1 each. Cached searches and unsupported locations are skipped for automatic retries. Partial subtotals exclude missing items and cannot win. Results are cached for ten minutes. Reservations can exceed actual charges.

## Test and build

From an activated environment with Node.js available, run

~~~sh
python -m unittest discover -s tests -v
node tests/preferences.cjs
python -m kosha.export_demo
~~~

The static export goes to `.local/kosha-site/dist`. Publish only its contents at the root of `gh-pages`. The Python backend stays local.

Built by [Mohit Trivedi](https://github.com/Urahara0723) for the Sarvam Year-End Hackathon · [Iteration log](docs/iterations.md)
