# Kosha working agreements

Build a personal shopping budget agent. Preserve required quantities and explicit preferences. Ask before changing them.

For every iteration append to docs/iterations.md and explain the changes to Mohit in plain language. Include what changed, why, how, baseline and measured result, tests, limitations, next step and cumulative API spend. Label simulated data and avoid unmeasured claims.

Mindcase has a lifetime Kosha ceiling of INR 200 across all environments. Keep offline by default. Before enabling paid traffic, verify billing and require one durable shared ledger. Reserve the worst-case charge before each attempt including retries. Fail closed if the ledger is missing after initial provisioning or the charge is uncertain. Never reset spend between iterations. Keep keys, private previews, user receipts and raw API responses out of Git.

Run python -m unittest discover -s tests -v before each commit.
