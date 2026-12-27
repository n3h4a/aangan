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

**Local simulation only.** The local adapter trusts a caller-selected `X-Demo-User` header. Anyone using this adapter can select any profile. Never publish it or enter real family information. It sends no invitations, notifications or calls outside the process. Restarting clears all data. The PWA still runs its own separate sample household.

## First request

Start the API in one terminal. In a second terminal, use PowerShell to create a household and add a task.

```powershell
$base = 'http://127.0.0.1:4191/api/v1'
$headers = @{ 'X-Demo-User' = 'anaya' }
$home = Invoke-RestMethod -Uri "$base/households" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"name":"The courtyard"}'
$tasks = "$base/households/$($home.id)/tasks"
Invoke-RestMethod -Uri $tasks -Method Post -Headers $headers -ContentType 'application/json' -Body '{"title":"Book a cab","time":"14:30","owner":"anaya"}'
Invoke-RestMethod -Uri $tasks -Headers $headers
```

## Contract

Paths below are relative to the base. Replace `{h}`, `{i}`, `{t}` and `{x}` with the returned household, invitation, task and transfer IDs. All POSTs require a JSON object and `Content-Type: application/json`. The maximum body is 8,192 bytes. Extra fields are rejected. Send the demo identity in the header, never as an actor in the body.

Member IDs start with a lowercase ASCII letter, followed by up to 31 lowercase letters, digits, underscores or hyphens. Names, notes and titles are trimmed, nonempty and measured in UTF-16 code units. Expiry and check-in timestamps use Unix milliseconds. Task times are local to India, in 24-hour `HH:mm` format.

### Households and invitations

| Method and path | Who | JSON body | Success |
| --- | --- | --- | --- |
| GET `/health` | Anyone | — | 200 · `{"status":"ok","storage":"memory"}` |
| GET `/households` | Demo user | — | 200 · Array of own household IDs and names |
| POST `/households` | Demo user | `{"name":"The courtyard"}` up to 60 characters | 201 · Snapshot. Creator is administrator and helper |
| GET `/households/{h}` | Member | — | 200 · Snapshot |
| POST `/households/{h}/invitations` | Administrator | `{"recipient":"ma","role":"parent"}` or role `helper` | 201 · Invitation with id, householdId, recipient, role, expires |
| POST `/invitations/{i}/accept` | Named recipient | `{}` | 200 · Snapshot |

A snapshot includes `id`, `name`, `admin`, a `members` map keyed by member ID, `tasks` and `checkIns`. Accepting adds the recipient. An invitation expires after 24 hours. Issuing another for the same recipient and household invalidates the previous one. A successful acceptance consumes the invitation.

### Tasks and handoffs

Use the prefix `/households/{h}/tasks` for the following table. A dash in the path column means the prefix itself.

| Method and suffix | Who | JSON body | Success |
| --- | --- | --- | --- |
| GET — | Member | — | 200 · Task array |
| POST — | Helper | `{"title":"Book a cab","time":"14:30","owner":"anaya"}` | 201 · Task |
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
| 400 | Malformed JSON, invalid fields, time, role or member ID |
| 401 | Missing test identity |
| 403 | Wrong role, owner, recipient or requester |
| 404 | Missing resource, unrelated household or unavailable invitation |
| 405 | Method not supported |
| 409 | State conflict such as duplicate call, closed transfer or already claimed task |
| 410 | Expired invitation presented by the intended recipient |
| 413 / 415 | Request too large or unsupported content type |
| 500 | Unexpected server error |

## Implementation boundaries

[The HTTP adapter](../api/server.ts) supplies a test identity to a [Fetch handler](../api/index.ts). The [household store](../api/households.ts) checks membership and invokes the same [task transitions](../src/family.ts) as the frontend. Requests run against one process. Verified sessions, membership removal, retry keys, task versions, database transactions and live UI updates belong to later phases.
