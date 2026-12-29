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

## 017 — Store comparison

The previous live view hid store comparisons in a collapsed panel. A shared table now compares three full baskets by price, highlights a winner or tie and lets shoppers apply complete live offers. Partial results never win. Sample prices include fees, live prices exclude them. Chrome at 390 and 1440 px showed Blinkit ₹145 vs Zepto ₹148 with Instamart unavailable. Mock store selection changed ₹55 to ₹60. Tested ties, one full basket and none. 57 Python tests and Node preference checks passed. No paid calls. Last known reservations ₹60/₹200, actual cumulative charges unverified. Next check physical mobile interaction before deployment.

## 018 — Counted chocolates

A screenshot showed a 68 g gift pack as a complete five-piece order. The original full title was unavailable. Counted chocolates now require exact pack arithmetic and exclude gift assortments unless requested. Alternatives cannot win. Over-budget results have no winner. The receipt shows piece counts and per-piece cost. In fixtures five ₹25 bars cost ₹125 and a five-pack costs ₹110. All 58 tests passed and mocked Chrome checks verified counts at 390 and 1440 px. Single bars may still be inferred from product names. Next verify real listings. No paid checks, last known Mindcase reservation ₹60/₹200, actual cumulative charges unknown.

## 019 — Preference winners

The banner previously compared cheapest baskets for every mode. Each store now optimizes the same item scores under the budget before comparing complete baskets. Missing value or rating data falls back to price. On desktop and mobile, one mocked search produced Blinkit for Cheapest, Zepto for Value and Balanced, and Instamart for Quality. No additional searches on switching. Node tests and 58 Python tests passed. Ratings are proxies. Next verify on real vegetables. No paid calls, last recorded Mindcase reservations INR 60/200, actual billing unknown.

## 020 — Ask Kosha

Previously, follow-ups required a new plan. The local shopping dialog now keeps the last 24 conversation entries, sends up to six recent entries for edits, and retains up to eight undo snapshots. Sarvam 105B proposes edits. Gemma 4 reviews current picks through Token Factory on request. Neither model supplies checkout prices. A local simulator compares cached options, proposes swaps and offers budget changes for confirmation. Session checks show missing items, unverified packs, budget, feedback, latency, product requests and reported Ask tokens. Feedback measures perceived helpfulness, not ground-truth accuracy.

In mocked Chrome tests at 390 and 1440 px, starting with milk and adding bread required two product requests total through removal, budget adjustment, undo and simulation. 62 Python tests passed and Node preference tests passed. No paid calls. Last observed Mindcase reservation INR 60/200. Cumulative billing unknown. Live Gemma access and real-world recommendation quality remain unverified. Next compare reviewed and unreviewed baskets against labelled cases.

## 021 — Visible Ask Kosha

Moved the chat from below the basket to immediately after the result heading. Sample receipts previously skipped chat entirely and now answer three local questions. The launcher checks frontend changes too. Chrome found the input 215 px from the desktop top and 191 px on mobile. Mocked edit, undo and review checks, 62 Python tests and Node preference tests passed. No paid requests. Last known Mindcase reservations INR 60/200, actual billing unknown. Next verify live AI replies. Public deployment unchanged.

## 022 — Multilingual Ask Kosha

Previously free-form questions were treated as edits and microphone input was always translated to English. Ask now separates replies from proposed edits, sends recent turns, selected prices and store context, and supports automatic or explicit reply language. Chat speech uses native transcription. The original shopping search retains English translation. A shared list exposes 23 language choices and restricts read-aloud to 11 supported codes. UI controls and store searches stay English.

65 offline Python tests and Node preference checks passed. Mocked desktop and mobile Chrome checks verified switching Hindi, Urdu and Tamil without changing the subtotal. No paid requests. Last known Mindcase reservations INR 60/200 and actual billing unknown. Next evaluate live transcription, conversation quality and speech across speakers and scripts.

## 023 — Mindcase reservation ceiling

Read-only inspection found 200 reservations of INR 1, reaching INR 200/200. Actual charges unknown. A cache-first ledger check prevents metadata calls at the cap. The UI replaces repeated stock errors with a single notice and hides retry. All 66 tests and desktop/mobile oil basket checks passed with provider calls blocked. No new charges. Reconcile authorized provider billing before considering any changes to the spending controls.

## 024 — Reservation ceiling

Raised the user-requested reservation ceiling from INR 200 to INR 2,000 without changing INR 1 per store attempt. Read-only check confirmed INR 200 reserved and INR 1,800 available. User reported INR 20 billed so far. Actual billing may vary. All 66 tests passed including concurrent reservation enforcement. No paid calls. Restart the local server to load the new limit.

## 025 — Talk to Kosha and basket confirmations

Previously the mic filled a text field and only a button applied a proposed list. A separate opt-in voice loop now submits completed turns, shows text, plays supported replies and resumes listening. Proposals survive follow-ups and accept yes/no. Direct cached removals and budget edits have undo. New lookups still require confirmation. Chrome desktop and mobile tests with simulated speech and listings verified a second listening turn, stop, adding bread with yes and removing it. All 68 Python tests and Node checks passed. No paid calls. Last known reservations INR 200/2000, user reported INR 20 billed. Physical audio and live speech latency remain to be verified. Applied-list confirmations use English.

## 026 — Voice handoff

The voice relay sent the final transcript before releasing the shared request slot. Release now precedes the browser notification, and chat and speech allow a short handoff window. Polite exact-name removals use local matching. 69 Python tests and Node checks passed. Simulated voice in Chrome at 390 and 1440 px removed olive oil, kept mustard oil, made no extra product requests and resumed listening. Live microphone and provider timing remain untested. No paid calls. Last known INR 200/2000 reserved and user-reported INR 20 billed.

## 027 — Reuse price searches

Restarting lost in-memory listings and edits could refresh previously searched products. Normalized prices now have a private ten-minute disk cache. Existing search terms use cache-only requests on automatic basket edits, including undo. Missing prices require manual retry. New product searches retain the original three-store comparison and INR 1 reservation per attempt. Read-only ledger check found INR 296/2000 reserved, actual cumulative billing unknown. No paid tests. 70 Python tests, Node checks and simulated Chrome desktop/mobile removal passed. Next verify cache hits in normal usage. Separate simultaneous server processes can still race on a first lookup.

## 028 — Restore INR 200 reservation ceiling

Reduced the ceiling from INR 2,000 to 200 by request. Existing INR 296 reserved remains intact. Actual billing unknown. No paid calls. Kept three-store comparisons, cached prices and cache-only edits. All 71 Python tests and Node checks passed, including an over-limit ledger test that confirmed zero network calls. Restart existing servers for the new limit. Reconcile billing before resuming paid searches.

## 029 — Multi-item removal

Single-name matching previously passed compound removals to the conversational model. Resolve named removals against the current list as one edit, cancel stale proposals and derive the receipt from actual changes. Ambiguous items require clarification. Replayed the two reported turns with simulated voice and listings on desktop and mobile. Eggs remained, spices, salt and cooking oil stayed removed, and neither turn needed more product requests. Node checks and 71 Python tests passed. Live audio and other language variants remain unverified. No paid tests. Last ledger reading INR 296 reserved against INR 200, actual billing unknown.

## 030 — Restore live comparisons within INR 200

All three pricing metadata endpoints confirmed USD 0.0002 per record. Reduced the limit from five to three listings per store (15 to 9 maximum rows per product, 40% less). Fewer variants may match. Retained all 296 original reservation rows. Recorded the user-reported INR 20 for the first 200 attempts and kept INR 96 in full reservations for the rest. INR 84 of reservation capacity remains, actual cumulative billing unknown. 72 Python tests and Node checks passed. Mock store calls passed the real ledger preflight. No paid search performed. Next reconcile later attempts against the provider dashboard.

## 031 — Location-aware comparisons

Replaced fixed Delhi 110065 with a saved delivery PIN. Compare each platform against its expanded Mindcase coverage directory. Prefer exact coverage, then nearest mapped PIN centre within 10 km. Label estimated locations and skip distant platforms. No additional paid fallback attempts. Checked live metadata for Delhi, Patna, Bengaluru and Roorkee. 75 Python tests, Node checks and desktop/mobile Chrome tests passed with mocked product responses. Directory contains 18,909 postal coordinates. Real delivery coverage and product availability remain unverified. No paid searches. Last accounted INR 116 of INR 200, actual cumulative charges unknown. Next verify a user-selected location in a normal shopping session.

## 032 - Explain partial store matches

A partial store total hid which items were missing. Added per-store exact, alternative and unavailable details. Generic cold drinks, chips and chocolate requests can match common product titles locally. Review substitutes before adding them. They never qualify for store wins. All 78 Python tests and Node checks passed. Mocked desktop and mobile checks confirmed a manual INR 48 substitute kept the INR 50 exact winner. No new paid calls. Last accounted INR 116 of INR 200, actual billing unknown. Next verify current availability in Roorkee during a normal search.

## 033 - Apply conversational edits to the shared basket

A repeated word and filler bypassed local removal. The model could claim success without returning a revised plan. Normalize spoken commands, resolve direct edits against the shared list, rebuild store comparisons, then acknowledge the change. Guard against text-only edit claims and keep confirmation for new searches. Support emptying, undoing and refilling a list.

79 Python tests and Node checks passed. Simulated desktop and mobile Chrome sessions replayed the Parmesan transcript through the voice callback, resumed listening, removed the row across stores and handled the repeated request. Two initial product requests, zero extra for removal and one after approving chips. Real audio, live model responses and billing unverified. No paid calls. Last accounted INR 116 of INR 200, actual cumulative charges unknown. Next check a spoken edit with the real microphone.

## 034 - Short names, confirmed swaps and generic cold drinks

A unique cold drink previously required a full name and the mixed remove/add command failed. Resolve unique category references directly, confirm uncertain references and check the proposed replacement before committing. Keep quantities and exclude the old variant from the store rows. Keep unbranded soft drink requests generic and list recognized brands in the offer menu hint.

81 Python tests and Node checks passed. Simulated desktop and mobile Chrome replays removed the drink without a search. One new product request after confirmation replaced Marie on desktop and preserved it when no mobile result was returned. Offline tests matched Coke, Pepsi and Sprite. Live stock and microphone transcription remain unverified. No new API spend. Last accounted INR 116 of INR 200, actual cumulative billing unknown. Next verify the offer menu during a normal live search.

## 035 - Basket first, Ask Kosha in the corner

Increased the results width cap from 820 to 1160 CSS pixels and moved the inline chat into a right panel with a bottom-right launcher. The hint disappears after first use per basket. Compact screens switch views. Closing chat retains history and cancels speech. Corrected the PIN alignment and wrapped shortcuts.

Mocked Chrome checks at 1440 and 390 px passed without horizontal overflow, including Escape, reopening, edits and simulated microphone cancellation. Node checks passed. One suite run reported an error, then all 81 Python tests passed twice. No paid calls. Last accounted INR 116 of INR 200, actual cumulative billing unknown. Next check physical phone keyboard and microphone behaviour.

## 036 - Store badges

Replaced the small dots and plain store labels with branded wordmark badges using the existing text and fonts. The shared comparison uses 132 by 48 px badges on large screens and 40 px high badges on phones. Mocked Chrome checks showed all three marks without horizontal overflow at 1440 and 390 px. Node checks passed. These are styled labels, not official artwork. No paid calls. Last accounted INR 116 of INR 200, actual billing unknown. Next verify with live inventory during normal use.

## 037 - Increase the Mindcase ceiling by INR 50

Raised the project reservation ceiling from INR 200 to INR 250 at user request. Updated the pause message, documentation and boundary checks. Read-only verification found 380 existing rows, INR 200 accounted and INR 50 available. All 81 Python tests passed including refusal above the new cap. No paid requests. Actual billing unknown. Next reconcile against the provider statement.

## 038 - Targeted extended search

The initial three Blinkit listings missed the requested plain Country Delight protein milk. Added a user-triggered ten-result search per unmatched store, alternate terms, flavour checks, deduplication and a ten-minute cache. Preserve other stores when applying a deeper result. Cap the additional reservation at INR 1 per selected store, with no automatic paid retries.

Offline replay kept the Zepto milk match. Simulated extension found Blinkit with one additional lookup and zero more after a cache reload. Desktop and mobile Chrome tests passed with mock listings, plus 83 Python tests and Node checks. No paid traffic during testing. Ledger shows INR 206 accounted, INR 44 available of INR 250, actual spend unknown. Next verify coverage in a normal live session. The provider may still omit a phone listing.

## 039 - Store decision cards and Kosha Mix

The comparison table left the price difference unexplained. Replaced it with responsive cards, animated scores relative to the best item scores, a local recommendation using the selected preference, and an actionable cheapest mix. Missing listings stay out of complete totals. Mix compares against the cheapest possible single-store combination before fees.

Mocked Chrome at 390, 1024 and 1440 px verified Zepto at INR 471 for Balanced, Blinkit at INR 406 for Cheapest and a two-store mix at INR 365. No additional requests for switching choices. Sample export checked on desktop and mobile. All 83 Python tests and Node checks passed. No paid test calls. Ledger now shows INR 215 of 250 accounted, actual spend unknown. Next compare live checkout fees when available.

## 040 - Balanced ranking based on whole-pack spending

Previously each line had equal influence and missing ratings became 3.5. Compare whole-pack totals with ranking credits capped at 4% for unit savings scaled by quantity fit, 4% for review-adjusted ratings and 2% for preferred matches, based on each line minimum. Enforce the real budget. The simulated INR 406 vs 471 basket moved from Zepto to Blinkit, saving INR 65 before fees. INR 102 still beat INR 100 with strong review evidence. 84 Python tests, Node checks and simulated Chrome checks at three widths passed. No paid calls. Ledger INR 217 of 250 accounted, actual billing unknown. Thresholds are provisional. Next validate against shoppers choosing between real baskets.

## 041 - Recalculate after price retries

A cached miss could repeat and a manual selection could freeze automatic ranking for the whole list. Explicit missing-price retries now bypass cached misses for missing items. Both retry paths finish with the same recalculation. Preserve individual choices and recalculate the remaining basket, store scores, budget and Mix.

Mocked desktop and mobile replay moved the winner from Zepto to Blinkit, selected total INR 110 to 80 and Mix INR 90 to 60. Only milk was retried. 84 Python tests and Node checks passed. No paid test calls. Ledger INR 217 of 250 accounted, actual billing unknown. Explicit retries may reserve INR 3 per missing product or INR 1 per extended store. Next verify with normal live use.

## 042 - Optional Sarvam tools

Five services covered planning, matching, review, speech and playback. Added clean dictation, photo drafts and translation so shoppers can reuse lists without automatically spending on another price search. Added a preset-voice dubbing CLI and optional adapters for a Voice Agents guide and a Managed Agent meal planner intended for Cowork.

Python suite grew from 84 to 95 passing tests. Node checks passed. Desktop and mobile browser tests used simulated scan and translation responses and confirmed hidden paid controls in the static sample. No paid calls this iteration. Last Mindcase ledger reading INR 217 of 250 accounted. Actual cumulative billing and Sarvam usage unknown. Next verify provider access and hosted deployments before claiming live support.

## 043 - Attach photos from the composer

Replaced the standalone tools panel and opt-in checkbox with a + menu and automatic Dictate on the shopping mic. Ask Kosha stays on Saaras. Preview and remove locally before an explicit scan to avoid accidental uploads. Review the draft before searching.

Desktop and mobile browser checks recorded zero scan requests on attachment/removal and one mocked request on Scan photo. Static demo, Node and 95 Python tests passed. One JPG or PNG up to 4 MB per scan. Next verify real microphone accuracy and provider access. No paid tests. Last ledger INR 217 of 250 accounted, cumulative actual billing unknown.

## 044 - Editable grocery list

Replaced fixed pack counters with product rows so shoppers can specify any product and exact amounts. Added quick additions, Enter for another row, duplicate checks and an optional local budget. Pass structured rows directly to comparison to preserve amounts. Offline demo retains sample pack limits.

Desktop and mobile Chrome checks preserved 1.5 L milk and 250 g peas through reopening and a simulated comparison handoff. Both offline layouts accepted two sample milk packs. All 95 Python tests and Node checks passed. No paid requests. Last ledger INR 217 of 250 accounted, actual cumulative billing unknown. Local market limit 15 products and 400 characters. Next check real store pack coverage.
## 045 - Simplify the + menu

Removed the standalone language button and its handler to keep the menu focused on adding items. Three actions became two. Desktop and mobile browser checks confirmed both labels, grocery list opening, photo removal, simulated scan and translation. JavaScript syntax passed. Backend unchanged. No paid calls. Last ledger INR 217 of 250 accounted, actual billing unknown. Next verify on a physical phone.

## 045a - Roman shopping dictation

Default script and three vocabulary hints produced a reported Hindi kheer error. Request translit in the same Dictate call with grocery hints and guard cleanup against changed words in Roman text and selected quantities, brands and negations in mixed scripts. Prefer raw on conflict. Ask Kosha unchanged.

95 to 98 passing tests including simulated kheer, kheera, budget and quantity cases. No paid calls. Last ledger INR 217 of 250 accounted. Actual billing unknown. Initial recognition errors remain possible. Roman mode applies to all shopping mic languages. Next repeat the original utterance with a real microphone.

## 046 - Ask Kosha and the selected basket

The chat previously reported a proposed subtotal and a separate store winner without explaining the difference. Use the current picks, exact candidate offers and ranking data for savings, store trade-offs, proactive advice and review breakdowns. Action cards update the same selections as manual choices. Added numbered follow-ups, budget previews, session brand exclusions and undo. Refined 105B and Gemma instructions. Reuse existing Prism matching and Bulbul speech.

Simulated desktop and mobile replay changed INR 80 to 100, applied savings to 80, restored 100 and selected a different brand for 84. Two mocked initial product requests per device, zero additional lookups. Retry replay, Node checks and 98 Python tests passed. English shortcuts only. Exclusions apply to assistant suggestions, not store rankings. No live provider or microphone test. Next verify multilingual follow-ups on device. No paid test calls. Last Mindcase ledger INR 217 of 250 accounted. Actual cumulative billing unknown.

## 047 - Send photos in the composer

Removed Scan photo and Use this list from the local UI. Paste, drop or select a single photo, optionally add instructions, then submit once. Document AI text and user instructions are separate fields for 105B. Home opens comparisons directly. Ask Kosha uses current picks, answers questions or proposes edits. Images stay local until submit.

100 Python tests passed, up from 98. Node checks and simulated desktop and mobile browser replays passed for paste, removal, image-only defaults, caption handling, failure recovery and existing chat. One JPG/PNG up to 4 MB. Intended for text on lists and receipts. Next verify live recognition and physical clipboard behaviour. No paid test calls. Last Mindcase ledger INR 217 of 250 accounted. Actual cumulative billing unknown.

## 048 - Mindcase reservation increase

The user requested INR 50 more after the shared ledger reached INR 250. Raised the project ceiling and pause message to INR 300. Read-only ledger checks before and after showed INR 250 accounted, leaving INR 50 for future reservations. No changes to caching, retries or billing checkpoint. All 100 tests passed including concurrent reservations and boundary checks. No paid test calls. Provider balance and actual charges unverified. Next check the provider statement before further increases.

## 049 - Distinguish stale price servers

Older server on 8767, current ledger INR 250 accounted despite an INR 300 warning. The page previously hardcoded the newest limit even for older processes. Display the ceiling reported by the responding backend, flag older responses, distinguish permission errors and avoid caching blocked results. Health now reports the active cap. 100 tests passed. Verified fresh server and ledger offline. INR 50 reservation room, actual billing unknown. No paid calls. Next verify normal usage on the new tab.

## 050 - Produce search and partial store comparisons

The 842002 example had two of five matches at Blinkit, none at Zepto and three at Instamart. Normalise standalone regional produce names, refine coriander in vegetable contexts, compare bunches separately and reject unrelated variants. Label unsupported coverage, no results, unconfirmed stock and irrelevant products. Show matched subtotals without letting partial stores win. Automatically expand up to two eligible uncached misses per basket session, once per product at a single supported store. Reserve at most INR 2 extra for those automatic attempts.

Simulated Muzaffarpur replay used ten initial store queries and two targeted retries. Instamart reached five of five for INR 100, Blinkit showed INR 55 for two, Zepto had no product requests. Repeat used cached rows only. Desktop and mobile produce, retry and assistant checks, Node checks and 101 Python tests passed. No paid testing. Ledger unchanged at INR 262 of 300, actual billing unknown. Real stock and provider coverage still need live verification next.

## 051 - Bring the current comparison to Pages

Published HTML, JS and CSS matched branch 8c5a0c2, but that export still opened the old receipt. Feed sample offers into the real store comparison and local Ask Kosha actions. Keep the fee optimiser accessible separately. Block network connections through the static page policy and version CSS/JS URLs to avoid stale assets.

Desktop and mobile local export checks opened three store cards, four preferences, the INR 145 fee comparison, replacements, adding eggs and reviewing the updated basket. Zero browser API requests. No paid calls. Last ledger INR 262 of 300, actual spend unknown. Voice, uploads, AI and live store data remain local. Next verify after publishing.

## 052 - Restore photos in the public demo

The deployed 870436c files matched GitHub but the preview flag skipped the attachment menu. Restored the home and Ask controls. Load bundled English OCR on demand and recognise supported sample packs locally. Static CSP still blocks page connections. The Python app retains the full Sarvam flow.

Chrome desktop and mobile replay opened the menu, read a printed three-item image, skipped eggs, then added them from chat. No remote image transfers or paid calls. 101 Python tests and Node checks passed. Last Mindcase ledger INR 262 of 300, actual charges unknown. Sample OCR is limited to printed English and eight products. Next verify the published menu after push.

## 053 - Restore offline CI
The runner started tests without dependencies. Reproducing that setup gave one missing websockets error and three SDK skips in 101 tests. Install requirements-voice.txt, check imports and update checkout and setup-python for the runtime warning. All 101 passed locally in a fresh environment and in a tracked-file export. No paid calls. Next verify the hosted Ubuntu run after pushing.

## 054 - Shopping penguin
Replaced the generic 52px chat button with a 62px launcher featuring a pixel SVG inspired by option 03 to make shopping help recognizable. Reused it in Ask headings with reduced-motion support for the launcher greeting. Exported demo opened and closed Ask at 390 and 1200px. All 101 offline tests passed. Voice remains local and untested this round. Next review the mascot with users. No paid requests. Mindcase reservations INR 262 of 300, actual billing unverified.

## 055 - Compare selected replacements
Alternatives changed subtotals but store scoring ignored them. Scope comparison to the chosen pack and show the quantity change. Offline desktop and mobile replay passed for mixed INR 120, Instamart INR 177, Zepto INR 142 and clearing. Two mocked initial queries, zero extra. No paid calls, INR 262/300 reserved, actual billing unknown. No live stock verified. Next verify other pack types.

## 056 - Independent store comparisons
Filtering to a chosen store hid two products at both competitors. Use same-size quantity alternatives or original offers and label pack differences. Desktop/mobile mock replay restored 3/5 to 5/5 at both, preserving INR 156 until the user applies a change. 101 unit tests passed. No paid calls, INR 262/300 reserved, billing unverified. Pack labels must match except spacing and case. Next consider equivalent unit conversions.

## 057 - Evaluation queries
Added 150 synthetic utterances for 50 paired scenarios to compare language handling. Verified distinct IDs and queries, Hindi script, CSV and JSONL query parity. 42 context-dependent cases. No model baseline measured. Next score against mocked responses. No API usage, INR 262/300 reserved per last check, actual billing unknown.

## 058 - Offline evaluation dashboard
Previously 150 fixtures with no runner. Run browser helpers through Node plus synthetic Python matcher and fee tests. First baseline 324 checks, failures on 79/150 rows. Budget detector 16/42. 39 rows have only a budget check. No live model claims. Model adapter smoke-tested separately with a stub. 106 offline tests passed. Verified dashboard filtering at 390 and 1280px. Next address amount parsing and pack structure. No API calls. Last known reservations INR 262/300, actual billing unknown.

## 059-063 - Offline improvement series
Each step reran all 150 development examples. Prior baseline 242/324 with 79 affected queries.
- 059. Parse amount words, script digits and conflicts. Budget 16/42 to 42/42 and negative checks 107/108 to 108/108. 55 affected queries.
- 060. Distinguish increments, absolute edits, removals, swaps and pending replies. Preserve unrelated items. Correct K045 expected eggs, which did not change baseline scores. Edited baskets 0/6 to 6/6. 29 affected queries.
- 061. Distinguish containers and enforce explicit multipacks. Pack counts 78/93 to 93/93, rejections 21/27 to 27/27. 8 affected queries.
- 062. Prioritize unit-value phrases and multilingual price/rating signals. Preference 7/15 to 15/15. 0 affected queries.
- 063. Exclude derivatives and accessories, normalize bread and earbud terms. Separate 24-case name suite 14 to 24 correct. Core unchanged at 324/324.
Seven local reports in .local/progress. Python 110 tests passed, both Node suites passed, desktop/mobile edit and store replays and history links verified. Offline fixtures repeat and were used in development. No live model, stock or speech claims. Next use blind examples. No spend at any step, last known Mindcase reserved INR 262/300, actual billing unknown.

## 064 - Second benchmark
Original development suite was saturated. Froze independent wording and labels before scoring. No product changes. 105/200 component checks passed including 20/60 basket edits, 49/75 budget cases, 27/45 preferences and 9/20 direct matches. Original multi-check baseline is not directly comparable. Verified report filtering at 390 and 1280 pixels. Known implementation and synthetic data limit generalization. Next prioritize wrong budget overrides and test fallback with saved responses. No paid calls. Last known reservations INR 262/300, actual billing unknown.

## 065-070 - Safer amounts, product identity and basket actions
Frozen 200 first run 105. Each iteration retained a separate local report.
- 065. Tokenized amounts, Indian fractions, decimal thousands and price history exclusions. 129/200.
- 066. Additional amount cues and product aliases, accessory and derivative exclusions before ranking. 142/200, product cases 9 to 20 correct.
- 067. Preference patterns and local command resolution for multilingual edits. 194/200. Found a regression in a compound edit on the original 150.
- 068. Repaired compound edits, checked prior counts on corrections. 197/200 and original 324/324 restored.
- 069. Ask for confirmation on ambiguous removals. 197/200 with one English unit regression and one Hinglish addition fixed.
- 070. Corrected kilo normalization. 198/200. Remaining two request confirmation, manually verified both decisions with simulated listings on desktop and mobile. 110 Python tests and both Node suites passed. Original 150 still passes.
These are retests after inspecting failures. The updated model prompt, store availability and speech have not been tested live. Next collect independent cases. No API spend in these iterations. Last known Mindcase reservation INR 262/300, actual billing unknown.

## 071 - Water and Fanta
Original report had 0/2 and a mistaken INR 20 basket limit. Parse item price scope, disambiguate bottled water, verify PET and bottle labels, and offer optional over-limit packs. Desktop and mobile replays with mocked extraction and supplied prices selected INR 30 Bisleri only, then INR 58 after explicitly choosing the INR 28 Fanta. 113 Python tests passed. No live listings or model responses verified. No spend. Last recorded reservations INR 262/300. Next check additional price phrasing.

## 072 - Additional Mindcase allowance
Raised lifetime reservation ceiling from INR 300 to INR 350 at user request. Read-only ledger check before and after showed INR 300 accounted, leaving INR 50. Prior reservations, retries and per-store limits unchanged. Updated boundary tests and docs. All 113 tests passed. No API calls. Actual billing unverified. Restart the local server to load the new limit.

## 073 - Verified brand changes
The prior chat repeated confirmation, duplicated a milk brand and lost context after a missed bar. Normalize heard brand names, validate one-line proposals, check same-PIN cached results before paid lookup, and update only with a verified listing. Preserve rejected variants through alternate-brand searches. Report matches from the basket rather than infer inventory. Cowork weekly planning unchanged. The 105B structured response was simulated.
All 117 Python tests passed. Both JS suites and three simulated HTTP/browser flows passed: cached RiteBite, confirmed Instamart recheck, and another brand excluding SuperYou. No repeat milk lookup. The 150 development suite and 198/200 retest retained prior scores. No live inventory, microphone or provider calls. INR 0 added. Ledger and INR 350 ceiling unchanged. Next test independent brand requests with saved model replies.

## 074 - Cowork commands
Previously only a fixed meal button reached a Managed Agent. Ask Kosha now routes spoken and typed commands to local comparison, savings proposals and alternatives, or sends a bounded planning task with basket context to a configured Sarvam Managed Agent. Added an explicit deployment CLI. 119 Python tests and both JS suites passed. Three mocked browser flows passed on desktop/mobile without added store searches. No live deployment, speech or provider tests. INR 0 added, INR 350 ceiling unchanged. Next verify a live breakfast task after deployment.

## 075 - Live planning and voice handoff
Deployed the shopping Managed Agent and verified a live milk and oats breakfast response. Previously needed an explicit prefix. Common meal planning commands now route directly. Moved the optional hosted guide beside Talk to Kosha and cancel pending launches on mode switches. Three desktop/mobile simulations passed with a mock widget. Live Voice Agents credentials and microphone test pending. Mindcase INR 307 reserved of 350, no new calls. Sarvam cost unknown. Next verify dashboard deployment.

## 076 - Hosted voice guide
Created and committed Kosha Shopping Guide v1. Standard API credential returned 401. Added server-only voice credential and a same-origin session route fixed to the configured agent. Pinned widget 1.0.0 ignores base-url, so the integrity-checked loader supplies it at call creation. 120 Python tests passed. Chromium with a simulated microphone and pinned SDK returned 200 and live connected state. No spoken exchange evaluated. INR 307 reserved of 350 unchanged, actual Sarvam cost unknown. Next verify human speech and authenticated hosting.

## 077 - One Ask Kosha composer
Previously two voice buttons, a dictation mic and six suggestions competed for space. One mic now starts the basket conversation. Typed and spoken meal commands route to Cowork. Three shortcuts remain. Secondary guide, translation, language and diagnostics moved into settings. Three mocked desktop/mobile flows passed including simulated speech to Cowork and closing the guide. Both JS suites passed. No live microphone or paid calls this iteration. Mindcase INR 307 reserved of 350, Sarvam cumulative unknown. Next verify human voice on mobile.

## 078 - Ownership and removal
Previously the model inverted a two-item exclusion and removed seven unrelated items. Parse ownership plus removal locally, ask for unclear pronouns, show the deletion preview and reject unverified multi-item model removals. Both JS suites passed. Three simulated browser replays of the reported nine-item basket retained seven items after yes with no chat model call. No live voice test. INR 0 new spend, INR 307 reserved of 350, cumulative Sarvam charge unknown. Next test varied spoken references.

## 079 - Context and targeted basket edits
Earlier requests relied on full-list rewrites and lost short answers. Sarvam 105B can now propose validated row operations for additions, removals, ownership, quantities and budget. Use stable positions and reject conflicting operations together. Preserve recent user focus, handle corrections before confirmation, and preview differences. 123 Python tests, both JS suites and six mocked HTTP/browser scenarios passed including ownership, correction and reference resolution. No live audio or model evaluation this round. No measured speed or accuracy multiplier. INR 0 new spend, INR 307 reserved of 350, cumulative Sarvam billing unknown. Next evaluate independent recorded multi-turn conversations.

## 080 - Mindcase limit increase
Approved additional INR 100. Raised the cap from 350 to 450 and updated boundary and concurrency tests. Read-only ledger shows INR 350 accounted, 100 available. No paid checks, actual billing unknown. Next verify billing before live traffic.

## 081 - Release refresh
Updated eight screenshots and the setup, feature and evaluation guide. Added JS regression checks to CI and rebuilt the static sample demo. Desktop and mobile previews both explained the INR 125 Blinkit basket. Offline probes passed 150/150 development and 198/200 retest queries. No paid API requests. INR 350 last accounted of 450, actual billing unknown. Next verify deployed files.

## 2026-12-29 | Judge access and walkthrough

Pages previously offered only a static sample. Published the 95.3 second walkthrough and added a repeatable export. Prepared an authenticated nginx proxy, voice relay and single Python service for live judging. Raised the project reservation ceiling from INR 450 to INR 550 with a separate INR 200 judge counter in the same SQLite transaction. Offline concurrency testing allowed one of six requests for the last INR 1. Public video metadata loaded. No paid calls this iteration. Cumulative accounted Mindcase reservations INR 350, actual provider spend and cumulative Sarvam usage unverified. Next verify billing, move the ledger once and test HTTPS login, rate limits and voice on the VPS. Hosting is pending.

## 2026-12-29 | Submission refresh

The remote README still featured checkpoint clips. Linked the 95.3 second walkthrough, mapped all 11 Sarvam products to source and separated optional tools from sample features. Recaptured eight Playwright views from the current export and Python app. Five images changed. Desktop and mobile sample answers both showed Blinkit INR 125 vs Zepto INR 128 without browser errors. Verified relative README links. No paid requests. Cumulative Mindcase reservations INR 350, actual provider spend and Sarvam total unverified. Next check the published links and complete VPS testing separately.
