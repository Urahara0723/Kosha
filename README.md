# Kosha

A personal budget agent for everyday shopping. Tell Kosha what you need, what you can spend and which preferences it must respect.

**Save More Money · Sarvam Year-End Hackathon**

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
- [Spending guard](kosha/mindcase_budget.py) records worst-case reservations in SQLite. Live calls are disabled. All future requests and retries must share one durable ledger. Unknown upper bounds block requests. The ₹200 limit applies across the whole project. This local guard cannot enforce a provider account limit across independent deployments.
- [Tests](tests/test_kosha.py) compare the planner with exhaustive search and check concurrent reservations. GitHub Actions is configured to run them on pushes and pull requests.

## Next iterations

1. Convert a spoken or typed Hindi or English request into editable quantities, budget and brand locks using Sarvam. Confirm ambiguous requirements.
2. Verify Mindcase billing, then add cached price retrieval and pack-size matching. Keep offline demo data visibly labelled.
3. Show a basket and explain shortfalls. Require approval for substitutions. Benchmark real requests and publish a demo.

Current scope excludes live inventory, varying checkout fees, promotions, ordering and speech. See the [iteration log](docs/iterations.md) for evidence and limits.
