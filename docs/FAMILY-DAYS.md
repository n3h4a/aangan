# Chai on Sunday, a story for later

[Family calendar](https://aangan-d38.pages.dev/demo/?start=family#/calendar) · [माँ का कैलेंडर](https://aangan-d38.pages.dev/demo/?start=parent&lang=hi#/calendar) · [Memory album](https://aangan-d38.pages.dev/demo/?start=parent#/album)

Try fictional examples in the preview. In the demo, the calendar and album share a temporary shelf between profiles on the same page. Reloading or resetting the demo empties it. In a signed-in household, the server checks membership and shares saved entries across devices.

## Make a plan

1. Choose **Family calendar** on the home screen or in Plan. The date is in India time. Use the week arrows or date picker.
2. Choose **Add a plan**. Start with an evening walk, chai, groceries or a station pickup. Each suggestion has a practical question to settle together. Change the title, time, first date and repeat choice.
3. Review the audience, then share. New calendar entries are for everyone. Existing assigned tasks and calls for the selected date also appear when they are in the current dashboard. Open the original task to change its owner or hand it off.
4. Anyone in the household can mark today's occurrence done. Only the person who did so can undo the check. A tick applies to one date. Weekly plans follow the weekday of the start date. Removing a series removes every occurrence and its ticks.

The calendar does not reserve time, place calls, send reminders or sync to the phone's calendar. Use assigned tasks for commitments that need an owner. Dates with a dot have a family calendar entry. Use **Refresh** to check for changes. The list also updates while open.

## Keep a voice or photograph

Ask everyone involved first. Do not upload private documents, sensitive details or identifiable recordings during the preview.

- **Photo** accepts JPEG, PNG and WebP files up to 10 MiB. The browser draws a smaller JPEG up to 1,050 pixels on the longest side. Only that copy is submitted. The app does not ask for camera access.
- **Voice** starts after the record button and browser permission. The recorder stops after 15 seconds or when the page is hidden. Stop early to preview, then discard or keep the clip. Playback depends on browser support for WebM, MP4 or Ogg. Add a short transcript or description. If a clip is too large, try a shorter one.
- Choose a memory date up to today and a caption of up to 110 characters. Confirm the audience before sharing. Current and future household members can open the attachment. A member can keep a separate copy.
- Authors can remove their own media. Leaving or being removed clears that membership’s album entries. Calendar entries remain until the author or administrator removes them. Household deletion cascades through both. These controls cannot recall previously viewed content, separate copies or backups.

## Storage and verification

The [migration](../supabase/migrations/20270103000100_family_days.sql) stores one bounded attachment with its caption in a private PostgreSQL table. There are no public media links or browser storage keys for this shelf. Each household has room for 20 attachments of up to 192 KiB each and 64 calendar definitions. Tick history is stored separately. The caps limit the preview footprint. They do not guarantee a particular monthly cost at larger scale.

The [API](../api/persistent.ts) accepts POST requests to `/api/v1/households/{id}/days`. A list returns metadata for the requested date and never returns attachment bytes. Opening one item requires a separate authenticated lookup. Both tables deny direct client access. The usual dashboard, administrator JSON download, reminder payloads and offline shell exclude the shelf. Database backups can include it. Reconcile deletions before restoring.

The server checks size, type and container signatures. It does not scan, transcode or moderate files. Use fictional inputs until the [pilot prerequisites](PILOT.md) and media review are complete. Check cross-device playback, recording interruptions, withdrawal and assistive technology on physical phones before expanding access.

[Database checks](../supabase/checks/days.sql) · [Browser checks](../tests/days.spec.ts) · [Membership revocation](../supabase/checks/integration.test.ts)
