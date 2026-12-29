# Kosha working agreements

Build a personal shopping budget agent. Preserve required quantities and explicit preferences. Ask before changing them.

For every iteration append to docs/iterations.md and explain the changes to Mohit in plain language. Include what changed, why, how, baseline and measured result, tests, limitations, next step and cumulative API spend. Label simulated data and avoid unmeasured claims.

Mindcase has a lifetime Kosha reservation ceiling of INR 550 across all environments, including a lifetime sublimit of INR 200 for the hosted demo. Keep offline by default. Before enabling paid traffic, verify billing and require one durable shared ledger. Reserve the worst-case charge before each attempt including retries. Fail closed if the ledger is missing after initial provisioning or the charge is uncertain. Never reset spend between iterations. Keep keys, private previews, user receipts and raw API responses out of Git.

Run python -m unittest discover -s tests -v before each commit.

## Working efficiently

- Start a fresh task with PROJECT_CONTEXT.md, the relevant TODO.md section and git status. Reuse context already known. Check the code if the notes may be stale.
- Keep each chat focused on one outcome. Use the five topic names in TODO.md for handoffs. Do not start extra agents or chats for routine subtasks.
- Read only relevant files, functions and recent changes. Search first. Inspect older iteration entries only when needed.
- Prefer local commands and available APIs. Use the browser for visual checks or actions that require it. Reuse verified assets and captures unless something relevant changed.
- Make targeted edits. Run focused tests during development and the full suite before committing. Summarize passing runs. For failures, show the command, exit status and relevant error lines, then expand only as needed.
- Keep replies brief unless detail is requested. Use the lowest sufficient reasoning effort when selectable. Preserve correctness, privacy and verification.
- At handoff, update changed facts in PROJECT_CONTEXT.md and task status in TODO.md. Keep both short. Put historical detail in docs/iterations.md.
