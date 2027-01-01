# Aangan · PostgreSQL

[Overview](../README.md) · [API](API.md) · [Roadmap](ROADMAP.md)

The [migrations](../supabase/migrations) define a private `aangan` schema. The dashboard and signed-in handoffs use PostgreSQL. Use fictional information only.

## Rebuild from an empty database

From a checkout with Node.js 24, run the following commands.

```sh
npm ci
npm run test:db
```

The [test runner](../supabase/checks/schema.test.ts) starts two separate, empty PGlite instances in sequence. Each run loads a [test substitute for Auth](../supabase/checks/auth.sql), applies the migrations, loads the [fictional seed](../supabase/seed.sql) and runs [integrity](../supabase/checks/schema.sql) and [access](../supabase/checks/access.sql) checks. The [CI workflow](../.github/workflows/frontend.yml) repeats these checks on PostgreSQL 17. **Never install the Auth substitute in Supabase.** The separate integration test uses the real local Auth service.

To inspect the fixtures with `psql`, use an isolated, disposable PostgreSQL cluster with permission to create roles. The fixture creates cluster-wide roles named `anon` and `authenticated`. Run these commands in Bash from the repository root. Never run the seed or checks on a shared database.

```bash
set -e
createdb aangan_sandbox
for file in supabase/checks/auth.sql supabase/migrations/*.sql supabase/seed.sql; do
  psql -X -v ON_ERROR_STOP=1 -1 -d aangan_sandbox -f "$file"
done
psql -X -v ON_ERROR_STOP=1 -d aangan_sandbox -f supabase/checks/schema.sql
psql -X -v ON_ERROR_STOP=1 -d aangan_sandbox -f supabase/checks/access.sql
```

The checks roll back their changes. The two seeded households remain available to inspect.

## Who will call Ma?

In **The courtyard**, Anaya asked Kabir to call Ma. She still owns the call. Kabir has already accepted a separate task to bring jasmine. In **Mango House**, Appa checked in and a task to pick up his glasses is still unassigned.

```sql
select h.name, t.title, owner.display_name as responsible,
       recipient.display_name as waiting_for
from aangan.tasks t
join aangan.households h on h.id = t.household_id
left join aangan.memberships owner
  on (owner.household_id, owner.id) = (t.household_id, t.owner_id)
left join aangan.transfers f
  on (f.household_id, f.task_id) = (t.household_id, t.id)
  and f.status = 'pending' and f.expires_at > now()
left join aangan.memberships recipient
  on (recipient.household_id, recipient.id) = (f.household_id, f.recipient_id)
where t.status = 'open'
order by h.name, t.title;
```

## What the database protects

```mermaid
erDiagram
  HOUSEHOLDS ||--|{ MEMBERSHIPS : includes
  HOUSEHOLDS ||--o{ INVITATIONS : issues
  HOUSEHOLDS ||--o{ TASKS : plans
  TASKS ||--o{ TRANSFERS : tracks
  TASKS o|--o| CHECK_INS : call
  CHECK_INS ||--o{ REACTIONS : receives
  MEMBERSHIPS ||--o{ CHECK_INS : writes
  MEMBERSHIPS ||--o{ EVENTS : creates
  EVENTS ||--o{ EVENT_READS : records
  MEMBERSHIPS ||--o{ EVENT_READS : acknowledges
  MEMBERSHIPS ||--o{ WRITE_RECEIPTS : retries
```

- **Family membership.** A user UUID identifies an account. A membership UUID identifies one stay in a household. Composite foreign keys keep references inside that household. A partial unique index allows one active membership per user per household. Create the household and its administrator membership together. PostgreSQL checks the administrator at commit.
- **Leaving.** Close pending offers, reassign open work, cancel outstanding calls from a departing parent and clear that member’s retry receipts before setting `left_at`. Revoke outstanding invitations before changing administrators. Completed tasks and journal entries retain their original membership references.
- **Call requests.** Insert the task first and its check-in in the same transaction. The parent must match and can have only one open call. Cancellation keeps both rows for history. The API adapter will need to omit cancelled tasks from the plan.
- **Handoffs.** A pending transfer must start from the open task’s current helper and target a different active helper. Close the offer before updating the owner. A pending offer expires after one hour and an invitation after 24 hours. Elapsed time never updates a row automatically. The writer must close expired rows before creating replacements.
- **Time and inbox.** Store timestamps with time zones. Calculate daily plan boundaries in `Asia/Kolkata`. Query events by household, newest timestamp and ID first, with a limit of 100. Store one acknowledgement per member and event. The writer records the actor’s own read at creation.
- **Retries.** A key belongs to one membership. The task function saves the request signature and successful response with the change. It checks signatures before replay, clears expired receipts on the next write and limits each member to 1,024 live receipts for 24 hours.

## Signed-in handoffs

<img align="right" src="household-signin.png" width="206" alt="Aangan household sign-in on a 360-pixel phone screen">

Use Docker, Node.js 24 and the Supabase CLI on your PATH. CI uses CLI 2.122.1. Start from a fresh disposable local stack with `supabase start` in this checkout. The fixture needs the default local ports 54321 and 54322 and starts Vite on 5173. Choose one run per empty stack.

- `npm run demo:auth` creates six fictional accounts and prints a random local test password. Visit [Family handoffs](http://127.0.0.1:5173/handoffs). The password stays valid in this disposable project until changed or the accounts are removed. Keep it private.
- `npx playwright install chromium` followed by `npm run test:auth` runs the [full integration check](../supabase/checks/integration.test.ts). The test changes ownership and removes a member. It does not print the password.

The [fixture](../supabase/checks/fixture.ts) uses local Supabase Auth sign-up before loading the seed. The disposable inbox captures the fictional accounts’ confirmation emails. The browser opens the founder’s verification link before creating a household and tests password recovery separately. No messages leave the test environment. Stop the local stack with `supabase stop` when finished. This retains local data. Use a fresh environment for another run.

The [client](../src/supabase.ts) signs in with email and password and verifies the account with [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser). The session lives in tab memory. Reloading requires sign-in. On a configured Vite server, the screen uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Keep database credentials and privileged keys out of Vite. The fixture supplies both public settings automatically.

<br clear="right">

### Read and write access

The [access migration](../supabase/migrations/20261227000400_access.sql) enables [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) on the original ten tables. The device migration adds two tables and [family days](FAMILY-DAYS.md) adds two more. The [book](FAMILY-BOOK.md) brings the total to fifteen, all with row security. Only `public` is exposed to the Data API. The public handoff functions run as the caller. Private functions pin their search path and derive the user from `auth.uid()`. Active membership is checked even for an existing signed-in session.

| Operation | Who can use it |
| --- | --- |
| `aangan_plans()` | Signed-in users see their active households, current roster and tasks. An account with no memberships receives an empty list. |
| `aangan_change_task(...)` | Active helpers can claim open work. Owners can complete, reopen eligible tasks, offer or cancel. Only the addressed helper can accept or decline. |
| Direct table changes and retry receipt reads | No client role |

The [task transaction](../supabase/migrations/20261227000500_handoffs.sql) locks the acting membership and then the task. It checks the version after acquiring the task lock. Success records one new version, one event, the actor’s acknowledgement and a receipt together. An expired pending offer closes and advances the version without applying the attempted action. Review the refreshed plan before retrying.

The integration test holds a task lock until PostgreSQL reports two waiting connections. It races Kabir’s acceptance against Anaya’s completion, checks one winner and one stale response, then replays the winner. It removes Kabir while his browser remains signed in and checks the next read and write. Removal goes through the dashboard API using Anaya’s authenticated session. The test also creates and deletes another household through that API.

## Dashboard storage

The [HTTP adapter](../api/persistent.ts) serves the household portal and dashboard. Both modes use the same migrations and authenticated SQL procedures. The original in-memory adapter is retained for isolated contract tests and the command-line walkthrough.

| Mode | Identity and data |
| --- | --- |
| Embedded PostgreSQL | PGlite uses a directory outside the checkout. `AANGAN_DATA` overrides the default under Local AppData on Windows or the user’s home elsewhere. The server prints the directory. A single process owns it. Local identities are fictional. Restarting invalidates the codes and sessions, while the memberships and plans remain. |
| Supabase | Apply the migrations in order, configure Auth providers and set server environment variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Use the project origin without a trailing slash. The server accepts HTTPS or the local Supabase test endpoint. Configuring just one setting fails startup. |

For Supabase, see [account setup](ACCOUNTS.md). Sign in at `/join/` or use `/signup` when registration is enabled. The new household creator can pick either view. Share your account ID with the inviting administrator. The invitation is bound to that account. Each person supplies a display name when creating or joining a household. The dashboard uses membership IDs for updates. A new membership after rejoining has its own ID.

The server forwards the user's access token to the Supabase Data API. It needs no service key or database password. The local Auth substitute is for disposable tests and the fictional embedded demo only. Do not apply it to Supabase. Use a private environment and synthetic data for integration checks.

### Data lifecycle

- **Export.** Administrators can download household JSON in Manage household. It includes names, tasks, handoffs, check-ins, reactions, recent events and the administrator’s own read status. It omits calendar, book and album data, credentials, account IDs, invitation links, other members’ read flags and retry bodies. Treat downloads as private.
- **Retention.** The inbox keeps 100 events per household. The dashboard reads up to 100 check-ins. Authors can withdraw their own notes and check-ins under [Privacy & sharing](PRIVACY.md). Tasks, handoffs and remaining entries persist until household deletion. Receipts are replayable for 24 hours. Expired receipts are collected on the member’s next eligible write. Removing a member discards their receipts and ends access while preserving shared history.
- **Deletion.** Administrators must type the household name to delete it. The last member leaving also deletes the household. This cascades through the household tables. Other households, Auth accounts, previous exports and separate backups are unaffected.
- **Recovery.** The JSON export is for people. For a database recovery drill, `npm run test:storage` creates a compressed PGlite backup from synthetic records, deletes the test household and restores into a new directory. It verifies the accepted handoff and journal. The backup stays in memory during the drill. CI also [restores two households on PostgreSQL 17](PRIVACY.md#recovery-drill). Neither test schedules hosted backups. Recover into an isolated environment and reconcile deletions before making any restored data available.

## Phase 4

[Callback promises](../supabase/migrations/20261231000100_callback_promises.sql) adds time agreement and closure fields to existing requests. Apply it before releasing the dashboard. The private write function locks the active member and task, checks versions, records a retry receipt and creates a family event in one transaction. A trigger serialises bookings per household and owner so a concurrent task, handoff acceptance or callback cannot double-book the same minute. Unscheduled requests, closed tasks and unassigned work do not reserve a minute. The public wrapper runs with caller permissions.

## Background reminders

Apply the [device migration](../supabase/migrations/20270101000100_device_alerts.sql) before deploying the API. The two private tables use row security and deny client table access. The member function checks active membership. Device addresses never enter the household snapshot. Leaving the household removes registrations.

For hosted Supabase, deploy [aangan-reminders](../supabase/functions/aangan-reminders/index.ts) with its own ticket authentication and gateway JWT verification disabled for this function only. Configure the project URL in [the hosted schedule](../supabase/hosted/alerts.sql) and run it once. This needs Vault, pg_net and pg_cron. The first run creates a Web Push signing key in Vault. The client only receives the public key. Never copy the private key into frontend configuration.

Every minute the scheduler checks current assignments and unread events. If work is due, it issues a single-use ticket valid for 50 seconds. The sender leases up to 30 eligible devices for three minutes. A successful provider response advances the watermark. Expired subscriptions are removed on 404 or 410. Rate limits defer delivery for an hour. The push is empty and the service worker supplies the text. Provider acceptance cannot confirm that a person read a reminder.

Check cron history and the last non-empty run via `aangan.push_config.last_run`. Idle checks skip the network. Pause dispatch with `select cron.alter_job(jobid, active := false) from cron.job where jobname = 'aangan-reminders'`. Leave the hosted schedule out of disposable test databases.
