# ISS-064 — Newsletter delivery owner configuration checklist

Delivery remains **disabled**. Before using these preview requests, confirm deployment of the updated newsletter-welcome, newsletter-dispatch and newsletter-manage handlers. Older versions ignore dry_run and may perform writes or send mail.

1. **Resend** — Replace rejected `RESEND_API_KEY` in Lovable Cloud secrets; verify API key status in Resend dashboard.
2. **Operator secret** — Set `NEWSLETTER_DELIVERY_OPERATOR_SECRET` (never commit); restrict invoke to operator tooling.
3. **Sender domain** — Verify Stocksist sending domain in Resend (SPF/DKIM as required).
4. **Consent** — Record zero production consenting subscribers for automated dispatch; do not fabricate consent or send to legacy list without verified opt-in.
5. **Dry run** — From server-side operator tooling with the existing gateway credentials and x-newsletter-delivery-authorization header, POST `{"dry_run":true}` to newsletter-welcome and `{"dry_run":true,"edition_key":"<existing edition key>"}` to newsletter-dispatch. Omit recipient addresses. Keep live gates off. Require dry_run true, template_ready true, delivery_executed false, attempted and sent zero. Eligibility counts cover one batch. Provider key presence does not prove validity. The previews do not contact Resend.
6. **Containment** — Keep visitor INSERT denial on `newsletter_subscribers` until policy approves broad capture.