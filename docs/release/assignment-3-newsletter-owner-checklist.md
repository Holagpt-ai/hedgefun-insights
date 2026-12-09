# ISS-064 — Newsletter delivery owner configuration checklist

Engineering containment and Edge signup path are complete (ledger **92**). Delivery remains **disabled**.

1. **Resend** — Replace rejected `RESEND_API_KEY` in Lovable Cloud secrets; verify API key status in Resend dashboard.
2. **Operator secret** — Set `NEWSLETTER_DELIVERY_OPERATOR_SECRET` (never commit); restrict invoke to operator tooling.
3. **Sender domain** — Verify Stocksist sending domain in Resend (SPF/DKIM as required).
4. **Consent** — Record zero production consenting subscribers for automated dispatch; do not fabricate consent or send to legacy list without verified opt-in.
5. **Dry run** — After secrets + domain, run controlled `newsletter-welcome` / edition assembly in dry-run mode before enabling `NEWSLETTER_DELIVERY_*` gates.
6. **Containment** — Keep visitor INSERT denial on `newsletter_subscribers` until policy approves broad capture.