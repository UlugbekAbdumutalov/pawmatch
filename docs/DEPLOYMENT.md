# Deployment plan — public release authorized

Local build uses Worker static assets plus D1. The official competition requirements have been verified and the owner authorized public deployment. Cloudflare account OAuth sign-in succeeded. The isolated `pawmatch-competition` production D1 database was created under the authorized account without a billing-plan change. To reproduce the setup in a new free-capable account:

```sh
npx wrangler login
npx wrangler d1 create pawmatch-competition
```

Copy `wrangler.toml` to `wrangler.production.toml`, retain the local configuration, and replace the production Worker name with `pawmatch-competition`, the database name with `pawmatch-competition` and the database ID with the newly created remote ID. Confirm the account is on the free Workers plan. Build, migrate and deploy using that production configuration:

```sh
npm ci
npm run check
npx wrangler d1 migrations apply pawmatch-competition --remote --config wrangler.production.toml
npx wrangler deploy --config wrangler.production.toml
```

Do not run the browser mutating test suite against the public database. The narrow smoke test was validated in an isolated local environment. After deployment, set PAWMATCH_URL to the HTTPS production origin and run `npm run test:public`. It checks seven asset MIME types and cache headers, fresh matching, separate guest sessions, gift reconciliation and card redaction. It creates only one disposable fictional card. Use HTTPS; the session cookie adds Secure on HTTPS, SameSite Strict, HttpOnly and a seven-day expiration. Its verifier, not cookie value, is stored in the database. Management lasts while that private session is retained; present expiry clearly. Card links expire at 30 days, with creation of fresh cards available. Redaction revokes the guest resource. Keep the public experience alive through judging.

Confirm MIME and caching for wasm, ONNX, JPEG, PNG, fonts and JS. Check a guest deep link reload in a clean browser and noindex / no-store headers. Configure host-level rate limiting and access monitoring without marketing analytics. The implementation enforces per-session, per-minute mutation throttling, bounded list reads and origin checks. Cloudflare edge rate-limit bindings now check API traffic (240 per minute per network) and new-session creation (30 per minute per network) before writes, in addition to the D1 mutation limit per session. Rate-limit counters are approximate and location-scoped. Request IPs are hashed for the short-lived edge counter and are not written to D1 or application logs. The isolated local test admitted 30 fresh sessions, throttled five additional attempts and kept an existing session available. Do not record raw IPs in application logs.

Back up the demo DB securely before migrations and verify restoration in a separate local or staging environment. Export with Wrangler's supported D1 export command in the intended environment. Keep private data out of Git, screenshots and public artifacts. Roll back the Worker version and use backward-compatible migrations. If a database migration cannot be reversed safely, restore to a new isolated database and explicitly switch the binding after validation. Observe expiry, purge obsolete rate-window rows and expired demo rows according to a reviewed retention schedule.

Monitor requests, CPU time, D1 reads/writes/storage, errors, and uptime through judging. Static asset file limit is 25 MiB, Workers Free dynamic request limit 100,000/day and CPU budget 10 ms/invocation as checked 20 December 2026. D1 limits are listed in docs/ECONOMICS.md. Excess free quota can interrupt dynamic paths. Choose a budget only with owner authorization. Do not enable paid scaling automatically.

The Worker was deployed at https://pawmatch-competition.pawmatch-birthday-post.workers.dev using a newly created APAC D1 database and an account-specific ignored production configuration. Both migrations succeeded. Cloudflare initially required subdomain registration and certificate provisioning; the final HTTPS smoke passed four groups, with seven asset MIME and cache checks. The disposable test card was redacted and its access route returned 404. The production config and account identifiers remain private. Current plan billing could not be independently read because the subscription endpoint returned 403; no upgrade or paid feature was enabled.
