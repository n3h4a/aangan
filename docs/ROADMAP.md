# Aangan · 20 phases to launch

[← Project overview](../README.md) · [Current ten-phase plan](AANGAN-2.md)

This is the original development record. The Aangan 2.0 plan supersedes its phase numbers and pilot targets.

**Phase 18 · Free preview** · [Deployment and rollback](PREVIEW.md) are ready for a dedicated preview environment. Live checks and the [physical phone checks](VERIFICATION.md) are still open.

**Release goal** — A parent and two relatives in different cities can coordinate a call and transfer a task using a website or its installed phone app.

**Delivery order** — Product brief → frontend → backend → database → pilot → public release. Each phase ends with something we can demonstrate. Check a box only when its test passes.

## 01–03 · Define the product

- [x] **01 · Write the README and launch plan.** Explain the family problem, show one handoff, choose a proposed stack and document free-tier constraints. Verify the illustration and roadmap links.
- [ ] **02 · Interview five families.** Include parents and relatives who coordinate care from another city. Ask about the last time a task fell through, what they used and what they would keep private. Record anonymised patterns with permission. Choose one recurring problem or revise the brief.
- [ ] **03 · Design the two views.** Sketch the parent’s home screen and family dashboard. Walk through a call request, a declined handoff and leaving a household. Test the wording with Hindi and English speakers before coding.

## 04–09 · Frontend and installable app

- [ ] **04 · Set up the frontend.** Start a Vite, React and TypeScript project. Add linting, type checks and tests to CI. A clean checkout must start using the README instructions.
- [ ] **05 · Build accessible components.** Create buttons, forms, status messages, navigation and language controls. Verify keyboard use, screen-reader labels, high contrast, large touch targets and 200% zoom at narrow widths.
- [ ] **06 · Build the parent view.** Show today’s plans, the responsible relative and two large check-in actions in Hindi and English. Test that a parent can ask for a call and undo a mistaken request using fictional data.
- [ ] **07 · Build the family dashboard.** Show unclaimed work, my tasks, incoming requests and recent activity. Add creation, claiming, completion and filtering. Demonstrate empty, loading, failure and retry states.
- [x] **08 · Prototype the handoff.** Use a mock data adapter to play both relatives. Show pending, accepted, declined, cancelled and expired requests. Confirm the owner changes only on acceptance.
- [ ] **09 · Make the website installable.** Add the web manifest, icons, standalone layout, service worker and installation guide. Cache only public interface assets. Verify browser and home-screen launches on Android and iPhone. Offline actions must never claim success.

## 10–13 · Backend with temporary storage

- [x] **10 · Define the API.** Document request bodies, permissions, response codes and validation for households, invitations, tasks, transfers and check-ins. Run contract tests against an in-memory implementation.
- [x] **11 · Implement identity and invitations.** Verify session tokens on the server using a test identity provider first. Add expiring single-use invite links, consent, access revocation and exit. Reject forged identity fields, reused links and unrelated household members.
- [x] **12 · Implement task ownership.** Require an expected task version and a retry key for changes. Test simultaneous claims, double taps, stale acceptance and completion during a transfer. Exactly one competing update should succeed.
- [x] **13 · Connect both views.** Replace frontend mocks with API calls. Build an in-app inbox, acknowledgement, last-sync time and reconnect logic. Check two browser sessions converge after a dropped connection without duplicate events.

## 14–16 · Database and integration

- [x] **14 · Create the PostgreSQL schema.** Write migrations for households, memberships, invites, tasks, transfers, check-ins and events. Add constraints and indexes. Rebuild from an empty database and seed fictional families without hand edits.
- [x] **15 · Enforce access and atomic changes.** Integrate Supabase Auth, enable row-level security and execute transfers in transactions. Verify isolation with two households, a removed member and simultaneous requests from separate database connections.
- [x] **16 · Connect persistent storage.** Replace the in-memory repository, keep privileged keys off devices and test session expiry. Confirm a restart preserves accepted handoffs. Test export, deletion, retention and recovery using synthetic records.

## 17–20 · Verify, publish and ship

The [public preview](https://aangan-d38.pages.dev/demo/?start=family) is available for practice with fictional details. [Automated checks](../.github/workflows/frontend.yml) cover the browser, database and authentication. Pilot readiness still requires the operational and family checks below.

- [ ] **17 · Test the whole product.** Automate onboarding through completion. Manually test TalkBack, VoiceOver, Hindi text wrapping, weak networks and shared-device sign-out. Confirm no private household data remains in the offline cache.
- [ ] **18 · Deploy a free preview.** Publish to a Cloudflare Pages subdomain, configure API routes and sign-in redirects, isolate preview data and keep secrets out of Git. Verify HTTPS, quota usage, error reporting without personal details and rollback.
- [ ] **19 · Run a family pilot.** Invite five consenting households for a week. Measure unaided call requests, handoff completion, confusion about ownership and sync errors. Aim for at least four of five parents completing the call flow unaided. Fix every known access leak, lost update and ownership error before launch.
- [ ] **20 · Ship v1.** Publish the production URL, Android and iPhone installation instructions, privacy notice, support channel, screenshots and release notes. Tag v1.0.0. From a clean device, join by invite, install the app, accept a handoff and verify the website updates. Check costs and failures again after 48 hours.

## Pilot measurements

| Question | How to measure |
| --- | --- |
| Can parents ask for help independently? | Parents who request a call without coaching divided by parents attempting it |
| Is responsibility clear? | Ask each participant who owns the task before and after acceptance. Count wrong answers separately. |
| Do both views agree? | Measure time from a successful write to the other device displaying it. Record failed syncs separately. |
| Will families return? | Count households that coordinate a second real task on a different day. |

Report raw counts with percentages, especially for a five-family pilot. Publish only aggregated findings with consent. Keep private notes, credentials and family records out of this repository.
