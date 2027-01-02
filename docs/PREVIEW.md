# Aangan preview

Use a dedicated free Pages project and a separate free Supabase project. Keep this environment invite-only and use fictional information. The [public demo](https://aangan-d38.pages.dev/demo/) uses fictional data stored in the browser. The root opens this demo until both preview bindings are present at build time, then opens household access. Never enter real family information into the demo.

## Connect the two projects

1. Create an empty Supabase preview project. Apply only [the migrations](../supabase/migrations) in filename order. Skip the seed, Auth substitute and checks. Disable public sign-ups and create two confirmed test users with separate credentials.
2. Connect Cloudflare Pages to this repository. Select `phase-18-preview` as the production branch **of the preview project**. Disable builds for other branches. Use Node 24, the repository root, build command `npm run build:pages` and output directory `pages-dist`. Use a Functions compatibility date of 2026-01-01 or later. Keep the API fail-closed if its quota is exhausted.
3. In this project's runtime bindings set `PREVIEW_SUPABASE_URL` to the preview project's HTTPS origin without a trailing slash and `PREVIEW_SUPABASE_PUBLISHABLE_KEY` to its publishable key. Redeploy. Never enter a service-role key, database password or account token. Keep values outside Git and Vite.
4. Set Supabase Auth's Site URL to the exact Pages HTTPS origin and allow only its `/join/` return URL. Password sign-in happens on the same origin. Invitation fragments stay in the browser. Open dashboard continues to `/app/`.

## Verify before inviting anyone

- [ ] In GitHub Actions, check the Pages emulator step. It uses fictional bindings. Health checks configuration, not database connectivity.
- [ ] Check the HTTPS certificate and redirect from HTTP. Set the GitHub Actions repository variable `PREVIEW_ORIGIN` to the assigned Pages HTTPS origin without a trailing slash and rerun Aangan checks for the preview branch to run the [live route checks](../scripts/check-pages.mjs). Confirm the sign-in page loads and the private API rejects anonymous reads.
- [ ] Sign in with each preview account, accept an invitation, request and complete a call, then sign out. Confirm the preview project alone received the records.
- [ ] Compare Workers & Pages usage and Supabase usage before and after a ten-minute session. Compare a quiet dashboard with a pending callback. [Adaptive polling](ADR-003.md) keeps a two-second delay for active calls and backs off during quiet periods. Include focus events, retries and other open tabs in the count. Stop the preview before exceeding free allowances.
- [ ] Inspect event logs with fictional data. Application errors should emit only fixed labels. Check provider request metadata separately. Never paste raw logs or invitation links into issues.
- [ ] After a second successful deployment, use Pages → Deployments → Rollback to the previous known-good production deployment of this preview project. Repeat sign-in and verify existing records still load. Redeploy the candidate and repeat. This switches the site and API code only. Plan database recovery separately before any incompatible migration.

Record the commit, deployment ID, UTC time, aggregate request counts and pass or fail for each check. Keep [device tests](VERIFICATION.md) separate.

[Pages routing](https://developers.cloudflare.com/pages/functions/routing/) · [Usage](https://developers.cloudflare.com/pages/functions/pricing/) · [Rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/)
