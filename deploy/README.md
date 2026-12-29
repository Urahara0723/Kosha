# Private judge deployment

Use one Linux VPS with nginx, systemd, Python 3.12 and persistent local storage. Keep the public Pages export independent.

1. Point a dedicated hostname at the VPS and provision HTTPS. Install the repository at /opt/kosha, create a virtual environment named .venv there and install requirements-voice.txt. Use a dedicated unprivileged kosha account.
2. Stop all other paid Kosha processes. Verify Mindcase billing and the original ledger balance before enabling requests. Transfer a consistent SQLite backup over SSH to /var/lib/kosha/mindcase.sqlite3. Give kosha exclusive access to this directory and file. Keep local copies offline. Never run two independent ledgers.
3. From /opt/kosha as kosha, run `.venv/bin/python -m kosha.provision_judges` once against the transferred database. It preserves the project balance and refuses repeat initialization. Keep this database through deploys and restarts. Reconcile any lost writes before disaster recovery.
4. Set KOSHA_DOMAIN (bare hostname), MINDCASE_API_KEY and SARVAM_API_KEY in root-only /etc/kosha/judges.env. Create the judge login interactively with `htpasswd -cB /etc/nginx/kosha.htpasswd judge` for a new file only. Make it readable by nginx and keep the code private.
5. Install kosha.service under /etc/systemd/system and replace kosha.example.org throughout kosha.conf with the actual hostname. Include the config in nginx's http context. Check certificate paths and run nginx -t before reloading. Reload systemd and start kosha.service. Keep ports 8765 and 8766 on loopback only.
6. Verify unauthenticated HTTPS requests to /, /plan and /relay/ receive 401. In a private window sign in as judge, test Breakfast, then check a small live query and voice. Confirm the reservation persists after a restart. Stop the service if accounting fails.

The proxy limits API and voice connection requests to 24/minute per IP and 60/minute overall with short bursts. Sarvam usage is rate limited without a monetary cap. Mindcase reservations stop at INR 200 for judges or INR 550 overall, whichever comes first. Share credentials privately with judges and disable the service after review.
