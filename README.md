# Aangan · आँगन

**Who’s calling Ma tonight?** Aangan helps families living apart agree on a time, share errands and see who’s responsible when plans change.

[Try the family demo](https://aangan-d38.pages.dev/demo/?start=family) · [माँ बनकर देखें](https://aangan-d38.pages.dev/demo/?start=parent&lang=hi) · [51-second walkthrough](docs/callback.mp4) · [Architecture](#from-a-tap-to-a-commit) · [API](docs/API.md) · [Results](docs/PERFORMANCE.md)

![Anaya’s dashboard with Ma’s morning note, a prescription pickup and the family plan](docs/dashboard.jpg)

**Try one call.** [Open practice](https://aangan-d38.pages.dev/demo/?pilot=practice), agree to the fictional exercise and switch between Ma and Anaya. Ma requests a call. Anaya proposes a time. Ma can agree or suggest another time. Use fictional information. The demo works without an account.

## What happens when plans change?

A chat message can start the conversation. The family plan keeps one current owner. If Anaya asks Kabir to take over a task, it stays with Anaya until he accepts. The parent sees who will call and when. Check-ins, family notes and a private book sit alongside the plan.

**In a test with 50 helpers claiming one task, one succeeded and 49 received a stale-version response.** Replaying the winner left one receipt and one version change. [Inspect the run](https://github.com/n3h4a/aangan/actions/runs/53267860486/job/164961376191) · [Read the test](scripts/coordination-bench.mjs)

## From a tap to a commit

```mermaid
flowchart LR
  A[React and TypeScript PWA] -->|token, task version, request key| B[Cloudflare Pages Functions]
  B -->|caller identity| C[Supabase Auth and PostgREST]
  C --> D[PostgreSQL transaction]
  D -->|result or conflict| B
  B -->|fresh household snapshot| A
```

1. A [task action](src/features/tasks/actions.ts) includes the version the helper saw. The [client](src/live.ts) gives that intention a unique key.
2. The [API](api/persistent.ts) checks the request. The [database function](supabase/migrations/20261227000500_handoffs.sql) checks membership and earlier receipts, locks the task, then compares versions.
3. Ownership, history and the receipt commit together. If the reply disappears, the open tab retries the same request and reconciles the plan.

**Design decisions** · [PostgreSQL](docs/ADR-001.md) · [Locks and versions](docs/ADR-002.md) · [Refresh timing](docs/ADR-003.md) · [Media limits](docs/ADR-004.md) · [Lost responses](docs/ADR-005.md)

## Evidence and limits

| Check | What it demonstrates |
| --- | --- |
| [Disposable PostgreSQL benchmark](docs/PERFORMANCE.md) | With 10,000 extra fictional notes, dashboard reads took 1.17 ms at p95 in the recorded run. Handoff acceptance took 1.29 ms at p95. These are database timings within one runner. |
| [Browser journeys](tests/sync.spec.ts) | Three isolated sessions exercise a call, handoff, lost reply, offline recovery and removal. |
| [Access and restore](docs/VERIFICATION.md) | [GitHub Actions](https://github.com/n3h4a/aangan/actions/workflows/frontend.yml) tests Auth, database access, a fictional restore, browser behaviour and the deployed revision. |

**Restricted preview.** Verification and recovery email currently reach project-team addresses only. Physical-phone notification delivery, hosted backup recovery and sustained family usage remain unverified. [Pilot plan](docs/PILOT.md) · [Privacy](docs/PRIVACY.md) · [Roadmap](docs/AANGAN-2.md)

## Run locally

For a disposable development environment with Node.js 24, run `npm ci` and `npm start` in a checkout. Use the temporary fictional accounts printed by the server at [household access](http://127.0.0.1:4191/join/). Run `npx playwright install chromium` and `npm test` for the browser suite after building.

[Full walkthrough and setup](docs/WALKTHROUGH.md) · [Database](docs/DATABASE.md) · [Phone installation](docs/INSTALL.md) · [Cloud configuration](docs/PREVIEW.md)

Built by [Neha](https://github.com/n3h4a).
