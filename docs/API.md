# Aangan API · v1

[Overview](../README.md) · [Build plan](ROADMAP.md) · [Contract tests](../api/contract.test.ts)

## Who’s calling Ma?

Run `npm run demo:api` from the repository with Node.js 24. The walkthrough starts its own loopback server, makes real HTTP requests and closes the server when done. It checks Ma’s view at each step.

| Action | What Ma sees |
| --- | --- |
| Ma requests a call | Unassigned |
| Anaya claims it | Anaya |
| Anaya asks Kabir to take it | Anaya |
| Kabir accepts | Kabir |
| Kabir finishes | Completed by Kabir |

For manual requests, run `npm run api`. The base is `http://127.0.0.1:4191/api/v1`. Set `PORT` before starting to change the port. Run `npm run test:api` for isolated cases with controlled time.

**Embedded mode.** The embedded server issues temporary codes for five fictional accounts. Anyone with access to the terminal can use them. Keep codes private and use fictional information. No invitation, notification or call is delivered externally. Restarting replaces local codes and sessions. PostgreSQL retains the household. Run `npm start` to build and serve the shared dashboard alongside the API. The standalone Vite preview uses a separate sample household.

## Try an invitation

<p align="center">
  <img src="signin.png" width="37%" alt="Aangan local sign-in for a family invitation">
  &nbsp;
  <img src="consent.png" width="37%" alt="The recipient reviews the role, shared information and invitation expiry before consenting">
</p>

1. Run `npm start`. Open [Household access](http://127.0.0.1:4191/join/) and paste the code printed next to `anaya`.
2. Create a household. Select `ma`, choose **Parent**, create the invitation and copy its link.
3. Open that link in a new tab on the same computer. Use Ma’s code. The link opens a preview. The recipient can decline or tick the consent box and accept.
4. In Anaya’s tab, return to **Households** and select **Manage** to see the updated list. Remove Ma, then return to Ma’s household list. The household disappears.

The invitation ID comes from the URL fragment and is cleared from the address bar. Reopen the original link to resume an unfinished invitation. Choosing **Open dashboard** saves the session and household ID in the tab’s `sessionStorage` so a refresh keeps you signed in. Until then the portal keeps the session in page memory.

## Staying in sync

The [dashboard](../src/live.ts) checks the household after a [two to twelve second foreground delay](ADR-003.md), on focus and on reconnect. The default hidden delay is thirty seconds. **Last sync** shows the latest successful read in IST. Expired sessions or lost membership send the viewer back to sign-in.

The open tab keeps the latest plan in memory and disables editing during an outage. If the server may have saved a change but the browser lost the response, the tab retries the same request with the original key and version. Refreshing or closing the tab discards that pending retry. Check the plan before repeating an action. The [browser test](../tests/sync.spec.ts) simulates both an offline tab and a lost response.

## First request

Start the API in one terminal. In a second terminal, use PowerShell 7.1 or later to create a household and add a task.

```powershell
$base = 'http://127.0.0.1:4191/api/v1'
$code = Read-Host 'Enter the local code for anaya' -MaskInput
$session = Invoke-RestMethod -Uri "$base/session" -Method Post -ContentType 'application/json' -Body (@{code=$code} | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($session.token)" }
$home = Invoke-RestMethod -Uri "$base/households" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"name":"The courtyard"}'
$tasks = "$base/households/$($home.id)/tasks"
$create = $headers + @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() }
$task = Invoke-RestMethod -Uri $tasks -Method Post -Headers $create -ContentType 'application/json' -Body (@{title='Book a cab';time='14:30';owner=$home.viewer} | ConvertTo-Json)
$finish = $headers + @{ 'Idempotency-Key' = [guid]::NewGuid().ToString(); 'If-Match' = '"{0}"' -f $task.version }
Invoke-RestMethod -Uri "$tasks/$($task.id)/actions" -Method Post -Headers $finish -ContentType 'application/json' -Body '{"action":"complete"}'
Invoke-RestMethod -Uri $tasks -Headers $headers
```

## Contract

Paths below are relative to the base. Replace `{h}`, `{i}`, `{t}` and `{x}` with the returned household, invitation, task and transfer IDs. All POSTs require a JSON object and `Content-Type: application/json`. The maximum body is 8,192 bytes. The old `X-Demo-User` header is rejected.

### Sessions

See [dashboard storage](DATABASE.md#dashboard-storage) for Supabase configuration. In that mode sign in with email and password, add `display` when creating or joining a household and invite by recipient Auth account UUID. The provider sets the expiry.

Only the health check and sign-in are public API calls. All other requests require `Authorization: Bearer <token>`. In embedded mode the test codes are reusable for the current server run. A session expires after one hour. Sign-out revokes just the presented token. Removing a member denies access to that household across all their sessions at the next request.

| Method and path | Body | Response |
| --- | --- | --- |
| POST `/session` | `{"code":"<local test code>"}` | 201 · user, token, expires |
| GET `/session` | — | 200 · user |
| DELETE `/session` | — | 200 · `{"signedOut":true}` |

Use membership UUIDs from the snapshot for owners, recipients of handoffs and administrator succession. Local test aliases are used only for invitations. Names, notes and titles are trimmed, nonempty and measured in UTF-16 code units. Expiry and check-in timestamps use Unix milliseconds. Task times are local to India, in 24-hour `HH:mm` format.

### Households and invitations

| Method and path | Who | JSON body | Success |
| --- | --- | --- | --- |
| GET `/health` | Anyone | — | 200 · `{"status":"ok","storage":"postgres","mode":"local"}` |
| GET `/households` | Signed-in user | — | 200 · Array of own household IDs and names |
| POST `/households` | Signed-in user | `{"name":"The courtyard"}` up to 60 characters | 201 · Snapshot. Creator is administrator and helper |
| GET `/households/{h}` | Member | — | 200 · Snapshot |
| GET `/households/{h}/export` | Administrator | — | 200 · Household JSON download |
| POST `/households/{h}/delete` | Administrator | `{"confirm":"The courtyard"}` matching the full name | 200 · Deleted household ID |
| POST `/households/{h}/invitations` | Administrator | `{"recipient":"ma","role":"parent"}` or role `helper` | 201 · Invitation with id, recipient, role, expires and relative link |
| GET `/households/{h}/invitations` | Administrator | — | 200 · Pending invitations |
| DELETE `/households/{h}/invitations/{i}` | Administrator | — | 200 · Revoked invitation ID |
| GET `/invitations/{i}` | Named recipient | — | 200 · Household name, admin, role and expiry only |
| POST `/invitations/{i}/accept` | Named recipient | `{"consent":true}` | 200 · Snapshot |
| POST `/invitations/{i}/decline` | Named recipient | `{}` | 200 · Decline confirmed |
| DELETE `/households/{h}/members/{memberId}` | Administrator | — | 200 · Removed member ID |
| POST `/households/{h}/leave` | Member | `{}` or `{"successor":"kabir"}` for a departing admin with other members | 200 · Household ID |

A snapshot includes `id`, `name`, `admin`, the caller’s ID in `viewer`, a `members` map keyed by member ID, `tasks`, `checkIns` and `events`. Accepting adds the recipient. An invitation expires after 24 hours. Issuing another for the same recipient and household invalidates the previous one. A successful acceptance consumes the invitation.

### Inbox and reactions

The snapshot contains the latest 100 household events, newest first. Each event includes `id`, `actor`, `text`, `at` (Unix milliseconds) and a `read` flag for the caller. The actor’s own events start as read.

| Method and path | Who | JSON body | Success |
| --- | --- | --- | --- |
| POST `/households/{h}/inbox/ack` | Member | `{"ids":["event-id"]}` | 200 · `{"acknowledged":true}` |
| POST `/households/{h}/check-ins/{id}/love` | Helper | `{}` | 200 · `{"sent":true}` |

Send 1–100 string IDs to mark matching events as read for the caller. Unknown IDs are ignored. Acknowledging the visible list leaves later arrivals unread. Helpers can react to notes and okay check-ins once each. The check-in’s `hearts` array lists helper IDs. Repeating either request is safe without a retry key.

Declining and revoking also invalidate the link. Leaving or removal unassigns open work, closes handoffs involving the departing member and removes their outstanding call requests. Completed tasks and check-in history remain. A departing administrator must pass control to another current member if one exists. This closes pending invitations. The final member leaving removes the household.

### Concurrent edits and retries

Every task starts at version 1. A successful change increments it once. Expiry of an offer and changes to ownership or offers caused by member removal also increment the version. The single-task GET returns the version in the JSON body and as a quoted `ETag` header.

| Operation | Required request headers beyond session and content type |
| --- | --- |
| Create a task or submit any check-in | `Idempotency-Key` |
| Claim, complete, reopen, offer, accept, decline, cancel a handoff or delete a call request | `Idempotency-Key` and `If-Match` |
| Read a resource | Neither |

Set `If-Match` to the quoted version the user saw, for example `"3"`. Generate a fresh key once per user action and share it between duplicate taps and network retries. Keys are 1–128 characters using ASCII letters, digits, dots, underscores, colons or hyphens. A random UUID is a good default.

If a response gets lost, resend the **same** method, path, JSON fields, version and key. An exact retry returns the original successful status and body. Its body is a historical result. Read the task again for the current state. A different payload, path, method or version under a successful key returns 409. Failed requests do not reserve keys.

If two different actions target version 3, the first successful change advances the task to version 4. The other receives 412. Fetch the latest task and show who is responsible before asking whether to try again. Never silently substitute the new version. If the task was deleted, expect 404 instead.

The server keeps up to 1,024 successful requests per membership for 24 hours. Sign-out and restart preserve receipts. Membership removal and household deletion discard them. Reconcile the state before submitting a create request again after expiry.

### Tasks and handoffs

Use the prefix `/households/{h}/tasks` for the following table. A dash in the path column means the prefix itself.

| Method and suffix | Who | JSON body | Success |
| --- | --- | --- | --- |
| GET — | Member | — | 200 · Task array |
| POST — | Helper | `{"title":"Book a cab","time":"14:30","owner":"<member UUID>"}` | 201 · Task |
| GET `/{t}` | Member | — | 200 · Task |
| POST `/{t}/actions` | Helper | `{"action":"claim"}` | 200 · Updated task |
| POST `/{t}/actions` | Current owner | `{"action":"complete"}` or `{"action":"reopen"}` | 200 · Updated task |
| POST `/{t}/transfers` | Current owner | `{"to":"kabir"}` | 201 · Task with offer and transferId |
| POST `/{t}/transfers/{x}` | Recipient | `{"action":"accept"}` or `{"action":"decline"}` | 200 · Updated task |
| POST `/{t}/transfers/{x}` | Current owner | `{"action":"cancel"}` | 200 · Updated task |
| DELETE `/{t}` | Parent who requested this call | — | 200 · `{"cancelled":"task-id"}` |

Titles are limited to 80 characters. Omit `owner` or use `null` for an unclaimed task. An assigned owner must be a helper in this household. Only an unclaimed task can be claimed. A missing `done` means the task is open.

An offer names another helper in the same household. The current owner remains responsible until acceptance. A handoff lasts one hour. Declining, cancelling, completing or reaching expiry closes the offer. A new offer gets a distinct ID, so a response to an earlier one cannot accept it.

Example response while an offer is pending, with shortened identifiers.

```json
{
  "id": "task-id",
  "version": 2,
  "title": "Book a cab",
  "time": "14:30",
  "owner": "anaya",
  "offer": { "to": "kabir", "expires": 1798353000000 },
  "transferId": "transfer-id"
}
```

### Parent check-ins

| Method and path | Who | JSON body | Success |
| --- | --- | --- | --- |
| GET `/households/{h}/check-ins` | Member | — | 200 · Check-ins, newest first |
| POST `/households/{h}/check-ins` | Parent | `{"kind":"okay"}`, `{"kind":"note","note":"मैं ठीक हूँ"}` or `{"kind":"call"}` | 201 · Check-in |

A check-in contains `id`, `actor`, `at`, `kind` and either `note` (up to 140 characters) or `taskId` when applicable. Each parent can have one open call request. Its task carries `call: true` and `requestedBy`. Cancellation removes the task and leaves the original check-in in the history. Use the task list to find outstanding calls. Completed calls cannot be reopened.

## Errors

The API returns JSON such as `{"error":"transfer_closed"}` and sets `Cache-Control: no-store`. The local HTTP adapter rejects unexpected hosts and foreign browser origins before routing.

| Status | Meaning |
| --- | --- |
| 400 | Malformed JSON, invalid fields, missing or invalid retry key, or malformed version |
| 401 | Missing, invalid, expired or signed-out session, or incorrect test code |
| 403 | Wrong role, owner, recipient or requester |
| 404 | Missing resource, unrelated household or unavailable invitation |
| 405 | Method not supported |
| 409 | Retry key reused for a different request, duplicate call, closed transfer or other state conflict |
| 410 | Expired invitation presented by the intended recipient |
| 412 | Task version changed since the client read it |
| 413 / 415 | Request too large or unsupported content type |
| 428 | Missing required `If-Match` header |
| 429 | Retry ledger full. New writes must wait for capacity |
| 500 | Unexpected server error |

## Implementation boundaries

The [dashboard API](../api/persistent.ts) uses the [storage adapter](../api/storage.ts) for embedded PostgreSQL or Supabase. The isolated memory adapter is available to contract tests and the scripted walkthrough only.

## Hosted accounts

See [account setup](ACCOUNTS.md). The household portal uses same-origin JSON POST requests under `/api/v1/account/`. Public actions are options, signup, login, recover, google, exchange, phone and sms. The session endpoints are renew, logout and others. Authenticated actions include password, security, enroll, verify and remove-factor. The dashboard also understands older short-lived sessions. A signed-in POST to `/api/v1/close-account` requires explicit confirmation and a recent session with no active household membership. Only disposable fixtures exercise deletion in CI.

## Callback times

The shared dashboard uses `POST /api/v1/households/{h}/tasks/{id}/callback` on an open call request. Include the quoted current version in `If-Match` and a new `Idempotency-Key` for each action. Repeat the exact body, key and version on a network retry. A successful write returns the new version. Refresh the snapshot before the next action.

| Action | Who can do it | Result |
| --- | --- | --- |
| `promise` with `at` in epoch milliseconds | A helper on an unassigned call or its current owner | Sets the owner and a future minute within 24 hours. Moving the time cancels a pending transfer and asks the parent again. |
| `confirm` | The requesting parent | Confirms the proposed time while it is still in the future. |
| `change` | The requesting parent | Asks for another time. The owner remains responsible. |
| `finish` with an optional `note` of up to 140 characters | The current owner | Closes the call and any open handoff. The note is shared with the household. |

A request with no `callbackState` has no promised time. After a promise, `scheduledAt` is the callback instant. The UI uses India time and shows the date for another day. A missed time remains visible until someone acts. Handoffs expire after an hour and preserve the original owner until accepted. Accepting keeps the time. Two open items for one person in the same household cannot start in the same minute if either is a promised call. This check does not infer durations or inspect private calendars.

Completion notes appear in the family plan on the India date of completion and remain in the household export. They are omitted from the group message summary. Use fictional information during the preview.

## Device reminders

Send an authenticated POST to `/api/v1/households/{h}/alerts`. Active members manage only their own device settings. Keep subscription URLs out of logs and query strings.

| Operation | Body fields in addition to `op` | Result |
| --- | --- | --- |
| `status` | Optional `endpoint` | Public application key and this member’s matching preferences. A null key means delivery is unavailable. |
| `enable` | `endpoint`, IANA `zone`, `start` and `end` in HH:MM, `lead` in minutes and boolean `updates` | Register or replace this endpoint, up to five per membership. |
| `disable` | `endpoint` | Remove the current membership’s matching registration. |

Allowed lead times are 0, 5, 10, 15 and 30. Responses include `enabled` and never echo the endpoint. On a lost response check status before showing success. The standalone demo never registers a device.
