# Aangan · PostgreSQL

[Overview](../README.md) · [API](API.md) · [Roadmap](ROADMAP.md)

The [migrations](../supabase/migrations) define a private `aangan` schema. The running API still uses its in-memory store. Keep database development separate from real family information.

## Rebuild from an empty database

From a checkout with Node.js 24, run the following commands.

```sh
npm ci
npm run test:db
```

The [test runner](../supabase/checks/schema.test.ts) starts two separate, empty PGlite instances in sequence. Each run applies the migrations in filename order, loads the [fictional seed](../supabase/seed.sql), runs the [integrity checks](../supabase/checks/schema.sql) and closes the database. This requires no Docker daemon, network credentials or existing database. The [CI workflow](../.github/workflows/frontend.yml) also runs the same SQL on PostgreSQL 17.

To inspect the fixtures with `psql`, create a new disposable database and run these commands in Bash from the repository root. Stop if the name is already in use. Never run the seed or checks on a shared database.

```bash
set -e
createdb aangan_sandbox
for file in supabase/migrations/*.sql supabase/seed.sql; do
  psql -X -v ON_ERROR_STOP=1 -1 -d aangan_sandbox -f "$file"
done
psql -X -v ON_ERROR_STOP=1 -d aangan_sandbox -f supabase/checks/schema.sql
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
- **Retries.** A key belongs to one membership. Save the request signature and successful response in the same transaction as the change. Expire receipts after 24 hours. The adapter must still enforce the 1,024-receipt limit and compare signatures before replay.

## Integration boundary

The schema grants no public access. These constraints validate relationships. Caller identity still needs separate verification. Phase 15 connects user IDs to Supabase Auth, adds row-level policies and implements transactional writes with version checks. Phase 16 switches the API to persistent storage and verifies restart, retention and recovery. Keep the schema outside exposed API schemas until those controls are tested.
