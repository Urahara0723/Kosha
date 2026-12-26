# Kosha iteration log

## 001 · 26 December 2026 · Can a cheaper item make the basket cost more?

**What and why** — Started a fresh repository and built the budget planner first. A shopper with ₹150 needs to know whether an entire basket fits after fees.

**How** — Compare store subsets with fixed fees. Keep every required item and locked brand. Report the exact shortfall if no complete basket fits. Use sample data to avoid paying for repeated tests.

**Measured result** — Cheapest eligible individual prices were ₹60 + ₹60 across two stores, plus ₹40 in fees. One store supplied both for ₹60 + ₹65 plus ₹20. The example drops from ₹160 to ₹145, saving ₹15 (9.375%). This is a synthetic demonstration, not measured customer savings.

**Verification** — Eight offline tests passed locally on Python 3.13.5. The minimum total matched exhaustive search on 100 seeded five-item, three-store cases (243 possible baskets each). Five concurrent simulated ₹100 reservations allowed two and blocked three. A separate test blocked one extra paisa after exactly ₹200.

**Spend** — Mindcase ₹0 this iteration, ₹0 cumulative, ₹200 remaining. Sarvam 0 credits used. No paid traffic. No provider-side cap configured.

**Limit and next step** — Inputs still require manually matched packs and known flat fees. Next, parse real shopping requests into confirmed constraints and measure extraction accuracy before live pricing.

## 002 · 26 December 2026 · From Hinglish to a priced basket

**What and why** — Replaced manual JSON entry for shoppers with a local web interface. Kept an explicitly labelled offline example so a failed model call cannot pass as a successful live demo.

**How** — Send the typed request to Sarvam 105B through the v2 chat endpoint. Validate the JSON, match whole packs and brand locks against eight sample products, then compare the fee-inclusive optimum with picking the cheapest offer per item. The key stays on the server.

**Evidence** — A live Hinglish request for ₹150, 1 L of Amul milk and 400 g bread yielded ₹145 including delivery, versus ₹160 buying the individually cheapest items. These are simulated prices. A ₹100 English request for Coke and two packs of chips returned a ₹25 shortfall. In a Hindi test the model read six eggs as six cartons. Added an explicit count check and repeated the live test. The corrected example (2 L Amul milk and six eggs) cost ₹194 instead of the incorrect ₹444. This fixes a quantity error, not a saving.

**Checks** — 15 offline tests passed. Desktop browser recording shows the live request. A 375 px viewport check found no horizontal overflow. No broad language accuracy claim from these few cases.

**Spend** — Five successful Sarvam requests reported 1,698 total tokens (339 + 339 + 340 + 340 + 340). Credit debits unverified. Mindcase ₹0 this iteration, ₹0 cumulative, ₹200 remaining.

**Limits and next step** — Typed input only, fixed offers, no substitutions or orders. Add an editable review of quantities and constraints before live pricing. Verify the billing unit and shared spending ledger before enabling Mindcase.

## 003 · 26 December 2026 · Recover from a disconnected local server

**Failure and cause** — The browser reported a fetch failure. The workspace blocked access to api.sarvam.ai and the previous server exited. A local connection check returned Windows error 10061. The old offline button depended on that server too.

**Change** — Embed a sample quote during page load, distinguish local connection loss from an upstream error and a timeout, and provide a preview mode that cannot call Sarvam. If port 8765 is busy, the launcher opens a free loopback port. Use the new tab it opens.

**Verification** — 17 tests passed. Browser checks simulated a provider outage and then stopped a test server. The disconnected page showed restart guidance and its offline button still returned the labelled ₹145 example. Live inference could not be reverified in this workspace.

**Spend and next step** — No additional paid calls during recovery tests. Mindcase ₹0 cumulative of ₹200. Prior confirmed Sarvam usage was 1,698 tokens. Billing for the interrupted request is unknown. Verify a fresh live response on the user's machine.

## 004 · 26 December 2026 · Grocery planner redesign

**Why** — The previous preview could only show a fixed breakfast basket. A shopper needs to try a different budget and see the effect of changing quantities.

**What changed** — Added an ivory and emerald design, a custom basket illustration, a mobile layout and a receipt showing fees, locked brands and the budget difference. Three preset lists and a grocery picker submit structured packs directly to the planner. Free text in live mode still goes to Sarvam.

**Results** — 19 offline tests passed, up from 17. Browser checks covered 320, 390, 768, 900 and 1280 px without horizontal overflow. Breakfast was ₹145. Doubling the locked Amul milk quantity made it ₹205. Movie night was ₹125 and pantry staples ₹235. All prices are simulated. The preloaded breakfast example also worked after a simulated connection failure.

**Spend and limits** — No API calls for this redesign. Mindcase ₹0 of ₹200 cumulative. Prior confirmed Sarvam usage remains 1,698 tokens, with the earlier interrupted request unverified. The manual picker starts a new list when switching from free text. Next, verify live input on the redesigned page before recording a replacement demo.

## 005 · 26 December 2026 · Blue wordmark and typography

**Change and rationale** — Replaced the green lotus and serif lettering with a custom lowercase SVG wordmark. The raised o contains a shopping bag. The header, primary controls, headline accent and selected states use #0276DB sampled from the fourth reference. White surfaces and navy text keep the shopping list readable.

**Checks** — Refreshed the 1366 px and 390 px screenshots. Browser checks included five viewport widths, preset pricing, locked-brand edits and a simulated connection failure. All 19 offline tests passed. The change is visual and makes no claim about conversion or savings.

**Cost and next step** — No new API calls. Mindcase ₹0 of ₹200 cumulative. Prior confirmed Sarvam usage remains 1,698 tokens, with an earlier interrupted request unverified. Review the wordmark at header size before replacing the demo.

## 006 · 26 December 2026 · Option 04 wordmark

**Why and how** — The selected concept keeps the shopping bag on the baseline. Replaced the floating o and separate smile with a round o, a bag cutout and a continuous stroke joining s to h. Kept the azure header. Exported blue and white transparent vectors plus a framed lockup in docs.

**Checks** — Verified the header at 320, 390 and 1366 px without horizontal overflow. Updated both screenshots. No planner changes. Check the bag handle again before using this as a very small favicon.

**Spend** — No additional provider calls. Mindcase ₹0 of ₹200 cumulative. Last confirmed Sarvam usage 1,698 tokens, with one earlier interrupted request unverified.

## 007 · 26 December 2026 · Option 01 and market preview

**Decision** — Applied the selected separate-letter wordmark to both layouts and the SVG exports. Kept the split planner at / and added /market as an alternative opening screen. The market illustration frames a central action. Both layouts share the existing basket and pricing logic.

**Checks** — Compared 1366 px desktop and 390 px phone layouts. Start planning returned the ₹145 breakfast example. Adding a six-pack of eggs through Grocery list returned ₹196 including fees. These are sample prices. The extra opening click is a design trade-off, with no measured effect on user behaviour.

**Spend** — No new API requests. Mindcase ₹0 of ₹200. Last confirmed Sarvam usage 1,698 tokens with one earlier interrupted request unverified. Live inference and the demo recording were unchanged.

## 008 - 26 December 2026 - Brightpath typography

**Why and how** - Matched the Framer project's public preview at https://brightpath-wbs.framer.website/ to bring its type scale and spacing to /market. Replaced Segoe UI with locally served Bricolage Grotesque for headings and Instrument Sans for text on both layouts. Kept Kosha's logo, illustration and planner. The market headline went from 76.3 px at 1440 px to 103 px with 100% line height and -0.06em tracking. Below 1200 and 810 px it uses 62 and 50 px. Side padding is 30/30/20 px and heading word gaps are 14/10/8 px.

**Checks** - All 19 unit tests passed. Both fonts loaded at nine widths from 320 to 1440 px. The simulated breakfast basket returned INR 145 throughout, with no horizontal overflow. The phone layout uses a compact help button and narrower controls. Kosha's supporting sentence adds vertical space compared with Brightpath. Next, check the opening screen on a physical phone before recording.

**Spend** - No new paid calls. Mindcase INR 0 of 200 cumulative. Last confirmed Sarvam usage 1,698 tokens with one earlier interrupted request unverified.

## 009 - 26 December 2026 - Plan from the market page

**Change** - Replaced Start planning on /market with 01's floating list cards and 03's budget control, example and Plan basket action. The list and budget are now editable without navigating away. Reused the existing planner and moved the receipt into a dismissible dialog. The original split layout remains at /.

**Checks** - Compared nine viewport widths (320 to 1440 px) without horizontal overflow. Tested all cards at 320, 390 and 1366 px. Simulated totals including delivery were INR 145 for Breakfast, 125 for Movie night, 235 for Pantry staples and 196 for the INR 200 suggestion. Verified editing the budget to INR 100, adding a second egg pack, typing a list, closing and reopening the receipt and using the original split planner. All 19 unit tests passed.

**Limits and next step** - Offline typing accepts unique catalogue names, one pack each. Use + for specific quantities. Live Sarvam parsing was not exercised. The prototype microphone was a simulation and is omitted. Next, test the selected layout with a real Hinglish request in live mode.

**Spend** - No new paid calls. Mindcase INR 0 of 200 cumulative. Last confirmed Sarvam usage 1,698 tokens with one earlier interrupted request unverified.

## 010 - 26 December 2026 - Checkpoint 2 video

**What and why** - Replaced the older split-screen demo with a widescreen market walkthrough and a separate vertical edit for phones. Both ask whether milk and bread fit a INR 150 budget after delivery. The browser recording shows live Sarvam 105B parsing. An animated summary identifies the extracted items and budget while shortening the wait. The receipt close-up comes from the matching verification run. Sound effects and text make the demonstration usable with or without audio.

**Results** - Two live requests preserved the Amul preference and yielded INR 60 milk, INR 65 bread and INR 20 delivery. The simulated basket total was INR 145 with INR 5 left. Reviewed rendered frames, duration and audio and video streams. Both H.264 MP4 files have 450 frames at 30 fps, with AAC audio. No changes to the planner.

**Spend and limits** - Sarvam reported 339 tokens per request, 678 this iteration and 2,376 confirmed cumulative, plus one earlier interrupted request with unknown usage. Mindcase INR 0 of 200 cumulative. Prices and delivery fees are simulated. Next, verify anonymous viewing on the chosen host before submitting the link.

## 011 - 26 December 2026 - The second delivery fee

**Why and what changed** - The earlier checkpoint films jumped from a shopping request to a total without showing the alternative. The new story follows a shopper with INR 150. INR 60 milk plus INR 60 bread looks affordable until two INR 20 fees raise the bill to INR 160. Kosha finds both at one store for INR 125 plus INR 20 delivery. The simulated saving is INR 15, leaving INR 5 in the budget.

**How** - Added illustrated food, timed price reveals and an original locally synthesized instrumental after an audio transfer failed. Reused the verified live Sarvam recording and matching receipt with a shortened wait. Preserved both previous edits. Prices are simulated and the comparison is specific to this example.

**Checks and spend** - Both 15-second edits decoded with 450 video frames and AAC audio. Reviewed the story frames and ran 19 passing tests. No new Sarvam or Mindcase requests. Confirmed cumulative usage remains 2,376 Sarvam tokens plus an earlier interrupted request of unknown usage, and INR 0 of INR 200 Mindcase spend. Next, verify anonymous viewing before submitting the selected video.

## 012 - 26 December 2026 - Short project handoffs

Previously, resuming a topic meant finding decisions in the conversation and historical log. Added a compact project overview and five topic queues, plus guidance for targeted reads and concise test output. The planner and its safeguards are unchanged. Check the handoff against the next task before assuming token savings. No provider requests. Mindcase INR 0 of 200 and Sarvam 2,376 confirmed tokens plus one earlier interrupted request of unknown usage.

## 013 - 26 December 2026 - Public sample planner

Previously a judge needed Python to try custom baskets. Exported only public assets and sample offers, with a browser calculator comparing all seven nonempty store subsets. Browser and Python totals, baseline, remaining budget and shortfall matched across 500 seeded baskets. The local export returned INR 145, 125 and 235 for the cards at 390 and 1366 px. Published the public build and submitted its URL for review. Free-form AI remains in the Python app. Next, test the deployed link with a first-time shopper. No new API calls to providers. Mindcase INR 0 of 200, Sarvam 2,376 confirmed tokens plus one earlier uncertain request.

## 014 - 26 December 2026 - Voice list entry

The local market planner previously required typing or selecting packs. Added a 15-second recorder with explicit upload to Saaras v4 and editable text before replacing the shopping list. Tested WebM capture with a synthetic audio stream and mocked transcript at 320, 390 and 1366 px. Preview rejected /voice. The initial fake microphone did not start. Hardware and provider accuracy remain unverified. Next, try one short real request. No new provider calls. Mindcase INR 0 of 200 and Sarvam 2,376 confirmed tokens plus one earlier unverified request.

## 015 - 26 December 2026 - Voice recovery and live product search

The local server had stopped and the launcher opened the split planner. It now opens /market. Added audio file fallback, recorder format selection and confirmation for spoken budget conflicts. Real Saaras calls accepted synthetic WAV and WebM speech. A 390 px browser upload produced the expected milk and bread transcript and a simulated INR 145 quote via Sarvam 105B. Physical microphone access remains unverified.

The eight-item catalogue cannot cover arbitrary products. Added separate local Mindcase search with explicit submission, ten-minute cache, stock flags, name grouping and pack labels. Diet Coke and KitKat returned five rows per store across three stores in 110065. Name overlap is not proof of product equivalence. Next, verify exact variants before using live offers in baskets. 24 unit tests passed.

Verified per-row USD 0.0002 pricing, no negotiated rates, max five rows per call. Six live calls reported USD 0.006 total. Conservative ledger reservations INR 6 of 200. No automatic retries. Sarvam 105B cumulative confirmed 3,036 tokens plus one earlier interrupted request. Three short Saaras calls, credit cost unverified.
## 016 — 27 December 2026 · Voice, live comparisons and Pages

The previous build required individual store searches. The local planner now searches basket items concurrently, checks pack compatibility, offers alternatives and reranks existing results across four preferences. Streaming speech and product clarification reduce manual steps. Live totals still exclude fees.

Root-relative URLs broke project subpaths. The exporter now uses relative assets and bundles the checkpoint videos. Refreshed six screenshots. Chrome at 1440 and 390 px showed three store comparisons and the same simulated ₹145 Breakfast total versus ₹160 split. All 57 Python tests and Node preference checks passed. Physical microphone and paid services were not retested. Next, verify the deployed Pages URL and test a physical phone.

No paid calls for release checks. Cumulative Mindcase reservations ₹60 of ₹200. Actual cumulative billing and Sarvam usage are unverified.
