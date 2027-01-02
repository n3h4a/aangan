# Can Ma tell who will call?

[Roadmap](ROADMAP.md) · [Phone installation](INSTALL.md) · [Browser test](../tests/sync.spec.ts)

## What runs on GitHub

Open **Actions → Aangan checks** for the commit being evaluated. The family journey runs in **verify → npm test** with separate Chromium sessions and a disposable embedded PostgreSQL database. The **postgres** and **supabase** jobs check migrations and authenticated access separately.

| Moment | What should happen |
| --- | --- |
| Anaya creates a household | Ma and Kabir join by invitation with separate roles. |
| Ma loses connectivity | The open page disables writes and catches up on reconnect. |
| Ma asks for a call in Hindi | At 320 CSS pixels, the page fits horizontally. Enter submits one request while its reply is held back. |
| Anaya offers the call to Kabir | Ma sees Kabir’s name after acceptance. |
| A note reaches the server but its reply is lost | The retry uses the same key and creates one notification. |
| Anaya removes Kabir | His dashboard closes. Ma sees the call waiting again. |
| Anaya takes the call and finishes it | Ma can ask again. Anaya sees the completed call after reload. |
| Ma signs out offline | The household disappears, web storage is empty and the next account cannot see the household. |

The cache check inspects a populated service worker cache on the signed-in origin. It checks paths and searches for the test token, household ID, name, task and note. It does not inspect OS screenshots, browser history databases or other tabs. The standalone fictional demo has separate persistence.

**On shared phones**, signing out clears the current tab immediately. If the server cannot be reached, its session may remain valid until expiry. Close other signed-in tabs separately.

## When the person responsible changes

The [handoff reminder check](../supabase/checks/reminder_handoff.sql) runs against the restored fictional database. It sets two helper devices to zero lead time, no family updates and no quiet hours. It compares the same 8 pm India-time deadline in two ownership states. Anaya receives the selection while the offer is pending. Kabir alone qualifies after he accepts. The test also checks a minute before the deadline, a repeated acceptance, expiry and a simulated successful-send watermark. All fixture changes roll back.

This exercises selection before dispatch. If a provider request has already left the worker, the test cannot guarantee cancellation. The device checks still need to cover a handoff during delivery, network loss, provider response, actual lock screen display and the household opened on tap. No alerts are sent by this database test.

[Reproduce the performance measurements](PERFORMANCE.md) · [Read the refresh policy](ADR-003.md)

## Dates and unfinished pages

- [Activity dates](../tests/timeline.spec.ts) use India time for the day and clock, including around midnight and New Year. The recorded time belongs to the action. A promised time may be different. Older demo entries without a timestamp deliberately say “Date unavailable”.
- [Draft recovery](../tests/book.spec.ts) covers a reload, fresh sharing consent, expiry, deletion, different demo profiles and opting out. The [separate signed-in test](../tests/sync.spec.ts) checks recovery after reload and clearing the session on offline sign-out. Use fictional details only.

## Five actions on one phone

The [practice tests](../tests/pilot.spec.ts) run in Chromium and WebKit with a 320-pixel touch viewport. They follow a request through a reply, agreement, note and reaction. They also check consent, the Hindi exit, isolation from the usual demo and the two-week worksheet. The [deployment check](../scripts/check-pages.mjs) follows the link from demo settings, clears a Hindi round, checks for empty totals and verifies that the protected app still asks a signed-out visitor to sign in.

See the [facilitator guide](PILOT.md) for the separate two-phone test. Never enter an automated result as a household observation.

## Phone checks still open

Use fictional names and a fresh invitation for each run. Repeat on the website and installed app. Record the commit, device, OS, browser, text size, result and the first step that failed. Keep invitation links and private data out of reports.

- [ ] **Android with TalkBack** — Swipe from the language switch to मुझे फ़ोन करें. Double-tap once. Confirm the request, waiting state, caller’s name and cancellation control are understandable without sight.
- [ ] **iPhone with VoiceOver** — Join, open household settings and dismiss them. Check focus returns to the trigger. Follow the call through acceptance and completion using speech alone.
- [ ] **Hindi at large text sizes** — Increase system text size, use portrait and landscape, then try a long Hindi note. Check vowel marks, line endings, buttons and the caller’s name for clipping or overlap.
- [ ] **Unstable mobile data** — Drop the connection immediately after requesting a call. Restore it, check a second phone for duplicates and confirm the same owner on both screens.
- [ ] **Shared phone** — Sign out online and offline. Try Back, app switching, reopening and a second unrelated account. Fail the check if any previous household information appears.

Keep Phase 17 open until these results are recorded. A browser’s accessible names and simulated network failures only cover part of the journey.
