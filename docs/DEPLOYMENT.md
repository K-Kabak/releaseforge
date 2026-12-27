# Hosting and recovery

Portfolio topology: two personal Vercel projects and a dedicated Supabase Free PostgreSQL database in Frankfurt. Review usage before provisioning replacements. Avoid enabling add-ons or paid build options.

- [Console](https://releaseforge-jet.vercel.app) · [Private workspace](https://releaseforge-jet.vercel.app/demo) · [Store](https://releaseforge-demo.vercel.app) · [API](https://releaseforge-jet.vercel.app/reference)
- [Repository](https://github.com/K-Kabak/releaseforge) · [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Database connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres)

## Provision

1. Start a dedicated database. Keep forge private, revoke PUBLIC schema access and use a schema owner for migrations. Supply MIGRATION_URL over a direct or session-mode TLS connection and run `pnpm migrate`. Run again to check the ledger. Local CI runs the same SQL on an empty PostgreSQL instance. Keep the public migration ledger unavailable to anonymous and authenticated Data API roles.
2. Create a distinct, non-owner PostgreSQL login. Grant USAGE on the private schema, sequence usage and the CRUD operations needed on the application tables. Revoke UPDATE and DELETE on audit. Deny access to the migration ledger. Verify the runtime role can read configurations, write metrics and use SELECT FOR UPDATE on its own data. Keep owner credentials off the application host.
3. Provision two Next.js projects from the same Git commit. Use Node 24, a frozen pnpm install, root for management and apps/demo for the store. Allow workspace files outside the example root. Set APP_URL and DEMO_URL to the exact HTTPS origins on both production targets. Store DATABASE_URL as sensitive only on management. Leave SDK_KEY unset in the hosted store so every preview uses its own key.
4. Use the pooler address shown by the database dashboard. The aws index varies by project. Supply DATABASE_CA as the exact PEM text from the provider. The app supplies that CA to pg with hostname validation enabled. It sets the private schema and timeout in each transaction. The migration runner uses the separate owner URL. Preview jobs should use independent disposable storage.
5. Apply the cleanup schedule from DATABASE.md. Verify that only production has production variables. Confirm main-branch CI before promoting. Vercel Git integration builds on every main push. If required, pin the previous known-good deployment until CI completes.

## Verify and recover

Open the root and store in a clean browser. An anonymous workspace request must get 401. Check that the dashboard lists only the current demo project. Open the example from the demo, switch the plan, change the sale rollout, refresh the store, restore the historical configuration, verify real analytics and inspect the console. Check two viewports. Look for redacted errors in Vercel Runtime Logs and failed database cleanup runs in cron.job_run_details.

For a feature incident use the environment stop, restore a reviewed revision and re-enable after a playground check. For a bad app build, redeploy the last compatible Git SHA. Database recovery requires a separate backup and a forward migration. A free-tier deployment has no promised availability, automated disaster recovery or contractual latency target.

## Production smoke test

Tested the main build [84836bd](https://github.com/K-Kabak/releaseforge/commit/84836bd5f60eb85ba1cdef5d804b058175539af1) on 2026-12-28. Both Vercel projects reported READY. An anonymous request to the workspace and a decision without an SDK key both returned 401. The landing page, store, Swagger UI and OpenAPI document returned 200. A Chromium run created an isolated visitor workspace, opened the store, changed delivery, observed the new server decision, restored the previous configuration, inspected targeting and analytics, then tested the theme and mobile navigation. Keyboard focus reached a link on the landing page. No browser errors appeared on the landing and reference routes.

Run `pnpm exec playwright test -c playwright.live.config.ts` from the root for the hosted visitor workflow. It runs only the isolated demo. It writes temporary demo data and generates real SDK traffic. Use the standard Playwright config for local registration and credential tests.

The separate [store](https://releaseforge-demo.vercel.app) requires a session from the [private demo](https://releaseforge-jet.vercel.app/demo). Open the store from the console to connect the selected environment. The link code expires after a minute. Supabase scheduled cleanup had three successful runs and zero failed runs when checked during delivery.

Production TLS initially failed because pg lacked the Supabase root certificate. After configuring the verified CA, choosing the pooler address for this project restored connectivity. If these symptoms recur, check the project-specific URI and the PEM supplied in DATABASE_CA. Keep certificate and host checks enabled.
