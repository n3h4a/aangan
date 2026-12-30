# Frontend guide

[Overview](../README.md) · [Product plan](AANGAN-2.md) · [API contract](API.md)

A parent asking for a call and a sibling accepting a handoff share the same task rules. They have different controls. Keep those controls in their own views and check permissions at the API and database boundaries.

## Follow a request

1. [ParentHome](../src/features/dashboard/ParentHome.tsx) renders the call button. [Call requests](../src/features/calls/request.ts) choose the signed-in write or the demo event.
2. [The live adapter](../src/live.ts) uses server versions, keeps the retry key and refreshes the household snapshot. [The demo hook](../src/hooks/useDemoDay.ts) handles fictional browser data only.
3. [Build the plan](../src/features/tasks/plan.ts) sorts a copy of the tasks, selects a parent’s own calls and separates pending offers from ownership.
4. [Task actions](../src/features/tasks/actions.ts) handle the family response. [HandoffDialog](../src/features/handoffs/HandoffDialog.tsx) uses the existing coverage rules. Pending offers leave the original owner responsible.

## Where to change things

| Concern | Owner |
| --- | --- |
| Start React, choose shared or demo, development-only handoff lab | [main.tsx](../src/main.tsx) |
| Connect screens, household state and action handlers | [App](../src/app/App.tsx) |
| Browser history, parent routes and one-time links | [router](../src/app/router.ts), [dialogs](../src/app/dialogs.ts) |
| Focus, member portraits, status, error recovery and common layout | [components](../src/components) |
| Dialog drafts and delayed save acknowledgements | [useDialogs](../src/hooks/useDialogs.ts) |
| Task and note form validation | [forms](../src/lib/forms.ts) |
| English and Hindi interface copy | [locales](../src/locales) and the [language provider](../src/app/providers.tsx) |
| Asset packaging and installed shell | [Vite build](../vite.config.ts), [Pages build](../scripts/pages.mjs), [worker](../worker.js) |

Use the language provider for common controls and loading or error messages. Translate a saved error code when rendering it so the message follows a language change. Keep the shared installation guide separate from the fictional demo’s offline storage guidance.

Keep editorial material such as daily questions in the [memory collection](../src/memories.ts). Keep request phrases stable because existing household notes use these phrases. The standalone access page loads its own bilingual copy before the React app opens. The app catalogs use named values, so languages can put names in a different order.

## Navigation

The deployment retains separate base paths for the fictional demo and the authenticated household. This keeps relative assets and the two service worker scopes independent. The demo and authenticated views use the same page components.

| Address | Behaviour |
| --- | --- |
| `/`, `/join/` | Courtyard and account access on the configured preview |
| `/demo/` | Fictional family. Profile switching is confined to this experience. |
| `/login`, `/signup`, `/recover` | Open the corresponding [account form](ACCOUNTS.md). Provider availability determines whether registration, Google or SMS are offered. |
| `/invite/:id` | Open the existing invitation review. Generated links keep the invitation ID in the fragment. A recipient must sign in and accept. |
| `/home`, `/plan`, `/family`, `/memories` | Enter the signed-in app at the requested section. Parents retain their independent home. |
| `/settings` | Open the existing household profile and management options. |

Try the [plan](https://aangan-d38.pages.dev/demo/?start=family#/plan) or the [journal](https://aangan-d38.pages.dev/demo/?start=family#/memories). The existing [daily question](https://aangan-d38.pages.dev/demo/?start=family#memories) still opens on Home. The page addresses survive Back and refresh. One-time shortcuts such as `#letters` and `#help` open a dialog and are consumed.

## Engineering choices

- Retain React state for transient controls. The signed-in adapter already owns version checks and retry keys. Introducing a second mutation queue would risk submitting the same action twice.
- Use browser form constraints and shared TypeScript checks for these small forms. The API still validates all incoming data. Reassess dedicated form and schema libraries when onboarding grows.
- Load Plan, Family, Journal, the task editor, the calendar and the letter reader in separate chunks. The service worker prepares the public chunks for later offline reading. It does not cache private API responses.
- Keep the responsive SVG illustrations and compressed WebP portraits. Reserve the illustration space before images arrive. The handoff lab is available only through the development build.
- The [architecture tests](../tests/architecture.spec.ts) cover language parity, form boundaries, household projections, deep links and keyboard navigation. [Pages checks](../scripts/check-pages.mjs) exercise the packaged app, routes, animation controls and offline reading. See [verification](VERIFICATION.md) for the physical-device checks still required.

## Reading and navigation

A parent can ask for a call with one tap. Once the request appears, that spot links to its status. Cancellation sits separately below. A proposed time still needs the parent’s agreement. The app never dials a telephone number.

Family members see pending handoffs and callback requests at the top. Home then highlights their earliest unfinished non-call task, or an unassigned one when they have none. That item appears only once in the preview. The full Plan keeps its chronological order. A handoff changes the responsible person only after acceptance.

Parents can choose English or Hindi and increase text size. Each explicit choice is saved in this browser when storage is available. The demo and shared app keep separate reading preferences. These contain no names, messages or account identifiers. The Hindi demo link explicitly opens in Hindi. Times are in India time.

**Listen to my plan** is available only if the device reports a matching local voice. It reads the current callback, up to three open items and the remaining count. It never starts automatically. Free-form notes, past letters and completion messages are excluded. Task titles and owners can be spoken, so use it where you’re comfortable being overheard.

[Dashboard checks](../tests/reading.spec.ts) include automatic accessibility scans of the sample family and both parent languages, keyboard focus, a simulated local voice and touch controls at narrow widths. These checks cannot establish how easy the app feels on a real phone. For the pilot, ask a parent to request a call without coaching. Record whether they can find it in two taps, understand the waiting state and find the proposed time. Check TalkBack and VoiceOver, zoom, voice quality and blocked storage with fictional details.
