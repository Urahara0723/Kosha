# Kosha

[Try Kosha online](https://kosha-basket.dewyadage32.chatgpt.site) with simulated prices. Pick Breakfast and select Plan basket. The public version runs in your browser. Use the Python app for Sarvam-powered free text.

A personal budget agent for everyday shopping. Tell Kosha what you need, what you can spend and which preferences it must respect.

**Save More Money · Sarvam Year-End Hackathon**

## Plan a basket

Try the [market interface](http://127.0.0.1:8765/market) after starting the server below. For an offline demo, run `python -m kosha.web --preview` and select Breakfast, then Plan basket.

[Watch the 15-second checkpoint recording](https://raw.githubusercontent.com/Urahara0723/Kosha/main/docs/Kosha-Story.mp4) · [Vertical demo](https://raw.githubusercontent.com/Urahara0723/Kosha/main/docs/Kosha-Story-Vertical.mp4)

![Kosha market planner](docs/Market-Desktop.png)

> ₹150 mein 1 litre Amul doodh aur 400g bread chahiye.

Use Python 3.11 or newer. On Windows, double-click **Start-Kosha.cmd**. On any platform, run the following from the repository root.

```sh
python -m kosha.web --open
```

Open [localhost](http://127.0.0.1:8765/) if your browser does not open automatically. Choose **Breakfast** for a fixed example without credentials. To use **Plan my basket**, set SARVAM_API_KEY in the server environment or a local .env file. Keep that file private. Free-text submissions send the text to Sarvam and consume credits. Stop the local server with Ctrl+C.

**What is real?** Sarvam 105B reads a typed request via the [chat API](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2). Python checks the returned fields, filters brand choices and minimises the basket cost. The eight grocery products, store offers and flat fees are illustrative. Basket totals remain simulated. Local live product search is separate. The browser receives the quote and never receives your key.

**What to check** — Verify the inferred items and quantities. One pack is the default if unspecified. The number of people is context only. The model can miss details. Explicitly request whole packs of milk (1 L), bread (400 g), eggs (6), paneer (200 g), chips (50 g), cola (1 L), atta (1 kg) or rice (1 kg). The demo asks for clarification on unsupported requests when the model flags them. It never places orders.

## Try the offline planner

Use Python 3.11+ from the repository root. No keys or third-party packages required.

```sh
python -m kosha examples/breakfast.json
python -m unittest discover -s tests -v
```

The synthetic example locks milk to Amul and sets a ₹150 budget. Kosha selects one store and spends ₹145 including fees. Change the budget to 12000 paise to see a ₹25 shortfall.

## How it works

- [Example input](examples/breakfast.json) contains approved, quantity-equivalent offers. All money is integer paise. Fees are fixed once per store.
- [Planner](kosha/planner.py) filters unavailable offers and respects locked brands. It tries every nonempty subset of up to three stores, at most seven combinations. For each subset it picks the cheapest eligible offer per line and charges only stores used. This finds the minimum for fixed nonnegative fees because the optimal store subset is among those tested.
- [Spending guard](kosha/mindcase_budget.py) records worst-case reservations in SQLite. Mindcase calls are disabled. All future requests and retries must share one durable ledger. Unknown upper bounds block requests. The ₹200 limit applies across the whole project. This local guard cannot enforce a provider account limit across independent deployments.
- [Tests](tests/test_kosha.py) compare the planner with exhaustive search and check concurrent reservations. GitHub Actions is configured to run them on pushes and pull requests.

## Voice input

Run python -m kosha.web and open /market on the printed local address in a browser supporting MediaRecorder. Press the mic, record up to 15 seconds and stop. Transcribe sends the audio to Saaras v4 and consumes credits. Review the text before using it. Plan basket sends the reviewed text to Sarvam 105B separately. Preview mode disables voice.

## Local product search

Open /market in live mode. Search live prices checks one product across Blinkit, Zepto and Instamart in New Delhi 110065. The search sends the product and location to Mindcase. Compare pack sizes manually. Delivery fees are excluded. A failed store is not evidence of missing inventory. The public demo never calls Mindcase.

Requires MINDCASE_API_KEY in the private server environment or .env and the original persistent local project ledger. Never recreate a missing ledger or enable another deployment against a separate ledger. Each attempt reserves INR 1 per store without refunds, including on timeouts. Results are cached in memory for ten minutes.

## Next iterations

1. Test voice input on hardware and add editable constraint confirmation.
2. Match pack sizes before using live listings in basket totals. Keep offline demo data visibly labelled.
3. Offer substitutions with explicit approval and benchmark on a larger multilingual set.

Current scope excludes live inventory, varying checkout fees, promotions, ordering and speech in the public demo. See the [iteration log](docs/iterations.md) for evidence and limits.

## Recovering from a connection error

Open Start-Kosha.cmd from the repository folder, leave its terminal running and use the new tab it opens. The port can change if another local server is running. A browser tab alone cannot run the Python backend. To run without provider access, use `python -m kosha.web --preview --open`. The offline example is a fixed basket stored in the loaded page. It never substitutes for a live result.

## Interface

[Desktop preview](docs/Kosha-Desktop.png) · [Mobile preview](docs/Kosha-Mobile.png)

Choose Breakfast, Movie night or Pantry staples, then Plan my basket. Use Grocery list to change pack counts or budget. The manual picker starts a fresh list when switching from free text. Only typing a custom request in live mode sends text to Sarvam. The earlier checkpoint recording shows the previous interface.
