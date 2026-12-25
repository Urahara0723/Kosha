# Kosha iteration log

## 001 · 26 December 2026 · Can a cheaper item make the basket cost more?

**What and why** — Started a fresh repository and built the budget planner first. A shopper with ₹150 needs to know whether an entire basket fits after fees.

**How** — Compare store subsets with fixed fees. Keep every required item and locked brand. Report the exact shortfall if no complete basket fits. Use sample data to avoid paying for repeated tests.

**Measured result** — Cheapest eligible individual prices were ₹60 + ₹60 across two stores, plus ₹40 in fees. One store supplied both for ₹60 + ₹65 plus ₹20. The example drops from ₹160 to ₹145, saving ₹15 (9.375%). This is a synthetic demonstration, not measured customer savings.

**Verification** — Eight offline tests passed locally on Python 3.13.5. The minimum total matched exhaustive search on 100 seeded five-item, three-store cases (243 possible baskets each). Five concurrent simulated ₹100 reservations allowed two and blocked three. A separate test blocked one extra paisa after exactly ₹200.

**Spend** — Mindcase ₹0 this iteration, ₹0 cumulative, ₹200 remaining. Sarvam 0 credits used. No paid traffic. No provider-side cap configured.

**Limit and next step** — Inputs still require manually matched packs and known flat fees. Next, parse real shopping requests into confirmed constraints and measure extraction accuracy before live pricing.
