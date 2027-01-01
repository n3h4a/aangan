# Who can see my note?

[Home](../README.md) · [Database](DATABASE.md) · [Checks](https://github.com/n3h4a/aangan/actions) · [Roadmap](AANGAN-2.md)

A note is shared with the whole household, including people who join later. The administrator can save a copy. Ask before sharing someone else's news. Use fictional details during the preview.

## Before writing on a shared phone

The Family book keeps an unfinished story or recipe in this tab for up to two hours of inactivity. Select **Turn off autosave** before typing to skip this. A draft is never shared until you review and submit it. [Recovery, expiry and removal](FAMILY-BOOK.md#save-a-draft-without-sharing-it).

## Change your mind

Open **Household settings → Privacy & sharing** in a signed-in home. [English demo](https://aangan-d38.pages.dev/demo/?start=family#/settings) and [हिन्दी डेमो](https://aangan-d38.pages.dev/demo/?start=parent&lang=hi#/settings) explain what stays in the demo browser. They never send sample notes to the household service.

- **Remove a note or check-in.** In the parent view, find your own entry, choose **Remove this entry** and confirm. Use **Show older entries** to go back further. The entry and reactions are removed for the household. Other screens may need to reconnect or refresh. Call requests have their own cancellation flow.
- **Stop reminders everywhere for this home.** Check the number of registered devices and confirm removal. This leaves other people and other homes alone. An alert already in transit can still arrive. Browser permissions are separate.
- **Before leaving**, remove anything you want withdrawn. Leaving stops access and future reminders for this membership. Shared text history and calendar entries stay. Your album items and [Family book](FAMILY-BOOK.md) pages are removed. A new membership cannot manage an old membership's entries.
- **Before downloading**, ask the people whose words are included. An administrator must confirm before the app saves a household export. Deleting a home or entry cannot recall a download, screenshot, backup or message someone copied elsewhere.

## What changes on the server

The [privacy endpoint](../api/persistent.ts) accepts authenticated POST requests to `/api/v1/households/{household}/privacy`. The [database](../supabase/migrations/20270102000100_household_privacy.sql) checks the active membership on every request and derives the author from the session. The browser cannot nominate a different author.

| Request | Effect |
| --- | --- |
| `{"op":"review"}` | Up to ten personal entries, a flag for older entries and a device count. Pass the last entry ID as `id` for the next page. |
| `{"op":"remove","id":"<entry UUID>","confirm":true}` | Remove an owned note or check-in and its reactions. Clear matching retry text and keep a marker during the retry window to prevent an old save from undoing the removal. |
| `{"op":"stop","confirm":true}` | Forget the current membership's device registrations in this household. |

Related tasks and general activity notices may remain. Deleting a household removes its shared records. Account closure is a separate action. See [retention and deletion](DATABASE.md#data-lifecycle).

Row security covers fifteen household tables. Devices, push configuration, retry records, calendar entries, ticks, book pages and album data have no direct client access. [Family days](FAMILY-DAYS.md) explains membership-checked playback, removal and storage limits. The administrator download excludes the calendar, album and book.

## Check a release

- [Browser coverage](../tests/household-privacy.spec.ts) exercises both languages at 320 px. [Signed-in tests](../supabase/checks/integration.test.ts) keep a session open across membership changes. [Database checks](../supabase/checks/privacy.sql) cover author boundaries, confirmation and retry behaviour.
- A personal history index supports the date and ID cursor. Household and membership indexes cover related rows during removal. The [history exercise](../supabase/checks/history.sql) times 100 authenticated reads past the 9,000th of 10,000 fictional notes and verifies the first and last result each time. It rolls back after measurement. A fast public health response alone says little about a large family's dashboard.
- [Service checks](https://github.com/n3h4a/aangan/actions/workflows/service.yml) are scheduled every six hours and can run manually. They check the sign-in page, app framing policy, database mode, refusal of anonymous household access and email verification. The [probe](../scripts/monitor.mjs) reports paths, status and elapsed time without signing in or printing bodies. It retries transient failures. A failed run appears in Actions. Delivery of email and push alerts needs a separate device test.
- If a check fails, inspect the failing path, deployment revision and provider status. For unexpected household access, pause invitations and restrict access immediately. Reproduce with fictional households and rerun the access checks before reopening. Never post a session, private export or family response in an issue.

## Recovery drill

The [PostgreSQL 17 job](../.github/workflows/frontend.yml) streams a compressed dump of two fictional households into a fresh database. It excludes device registrations, push configuration data and write receipts. It initialises empty push configuration and reruns relationship, access and privacy checks after restore. No archive is uploaded. A separate embedded storage test restores a fictional household after deletion.

**This drill creates no recurring backup of the hosted project.** Before a pilot, choose an approved encrypted destination, named custodians, a retention period, an acceptable data loss window and a restore deadline. Follow the [Supabase backup guide](https://supabase.com/docs/guides/platform/backups). Keep private records and credentials out of public CI. A household JSON download cannot rebuild a database.

1. Restore into a separate restricted environment. Keep outbound jobs, mail and web access disabled. Never load the test authentication substitute into a hosted project.
2. Verify the migration version and account mappings. Reconcile deletions, withdrawn entries and revoked memberships since the backup. If the changes cannot be reconstructed, keep the restored data isolated.
3. Compare counts and relationships privately. Check authorised access, cross-household denial and a removed member with controlled accounts. Invalidate old invitations and sessions and require fresh device registration.
4. Record the restore date, recovery point, duration and reviewer without personal details. Reopen only after review. Re-enable reminders last and dispose of temporary copies under the retention policy.

## Hosted reminder review

Only the scheduler should dispatch reminders. Application roles cannot execute `aangan.dispatch_alerts()`. Keep `net` and `aangan` outside exposed Data API schemas and never give clients direct database access. The existing hosted project reports a public extension placement warning for [pg_net](https://supabase.com/docs/guides/database/extensions/pg_net). Its managed owner grants broad default SQL privileges under `net`. Ask the provider to review the grants before pilot use. Recheck after extension updates. Do not drop the running extension as part of a frontend deployment.
