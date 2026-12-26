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
