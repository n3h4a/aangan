# One page from home

[English](https://aangan-d38.pages.dev/demo/?start=family#/book) · [हिन्दी](https://aangan-d38.pages.dev/demo/?start=parent&lang=hi#/book) · [मराठी](https://aangan-d38.pages.dev/demo/?start=parent&bookLang=mr#/book) · [বাংলা](https://aangan-d38.pages.dev/demo/?start=parent&bookLang=bn#/book)

Open **Family book** from Home, Plan or Journal. A parent can open it directly on the home screen. In the demo, try the story of the blue biscuit tin or make Nani’s nimbu paani. Only the demo includes example pages. Use fictional details throughout the preview.

## Write in your own words

- Choose **Write a story**. Start with the daily question, skip to another one or tell a different story. You never have to answer a prompt. A question stays off the saved page unless you write it there.
- Choose **Add a recipe**. Put each ingredient and each step on its own line. Use the last field for a detail that might otherwise get lost, like whose glass was filled first.
- Use the language menu above the book to change its controls and examples. **Written in** labels the language of your own page for readers and assistive technology. Aangan preserves your original text. Language support here is limited to the book. The wider app still has English and a Hindi parent experience.
- Read the sharing choice before you save. A signed-in household can keep 100 pages. Titles have room for 90 characters, stories or methods for 4,000, ingredients for 1,200 and the final note for 260. Some combined characters use more than one unit of the browser limit.

## Save a draft without sharing it

When you start typing, look for **Draft saved in this tab** and a time. You can choose **Keep for later** or refresh, then open Family book in the same tab and choose **Resume draft**. Review the recovered words before checking the sharing box again. A draft never grants permission to share. You can keep one draft at a time in the current home. Finish or delete it before beginning another.

- On a shared device, choose **Turn off autosave** before typing. Anyone with access to this tab could read its recovery copy. Turning autosave off removes the copy and keeps your current words on screen. Turn it back on to save again. The setting applies to this open book.
- **Delete draft** removes the copy after confirmation. Confirming discard or successfully saving the page also clears it. Signing out clears the signed-in draft in this tab. Each demo profile has its own copy. Reset demo clears all demo drafts here.
- Recovery uses browser session storage. It is separate from the household database, normal demo history and the offline cache. The app checks the account, household and membership again before offering a signed-in draft. Switching households can clear it. Avoid opening multiple copies of the same tab.
- The recovery window ends two hours after the last edit. A suspended browser may only remove the expired copy when the tab wakes or the app next runs. Closing the tab can lose the draft. Browser session restore can also bring tabs back. Delete a private draft explicitly before handing over a device.
- If storage is unavailable, a warning appears. Keep the page open. The browser may ask before leaving, but phones can close a tab without warning. A draft is temporary and never syncs to another device.

## Come back to it

Use the title or author search, or choose the story or recipe filter. While cooking, check off ingredients and steps in any order. **Clear checks** starts again. Checks are temporary and never change anyone else’s view.

**Make a keepsake** prepares just the open page. A dedication is optional and private to the preview. Confirm permission, then use the browser print dialog. No file is created automatically. Check the print preview on your device before printing. Copies and screenshots can outlive deletion.

## Who controls a page?

Everyone in the household, including future members, can read shared pages. Ask before writing about another person or making a copy. The author can edit or remove a page. Another person, including an administrator, cannot edit it for them. Leaving or being removed deletes the departing author’s pages. Deleting the household removes its book. A backup may still contain older copies.

The [book API](../api/persistent.ts) accepts authenticated POST requests to `/api/v1/households/{id}/book`. The [database](../supabase/migrations/20270104000100_family_book.sql) checks membership on each operation. Only the index is fetched on entry. Opening a page fetches its body separately. Updates and deletes must match the saved version. If the version has changed, reopen the page before editing again. Neither the admin JSON export nor the offline app cache includes the book. In the demo, new pages remain in tab memory and disappear on reload or reset.

## Decisions for the pilot

There is no household adoption data yet. Use the [consent procedure](PILOT.md) and ask before any additional observation. Offer the book after the core tasks. Keep the words, ingredients, recordings and printed copies out of research notes.

| Question | Evidence to seek | Current decision |
| --- | --- | --- |
| Which languages would help families? | Ask people for their preferred language before showing the choices. Check reading, typing, line breaks and screen-reader pronunciation with native speakers. | Trial Marathi and Bengali in the book alongside Hindi and English. Select further translations from requests. |
| Will families keep writing? | Ask whether someone opened a story or cooked from a recipe again without prompting. Note missing controls or reasons for stopping, with permission. | Keep both formats in one searchable book. |
| Do keepsakes help? | Observe whether people can tell what the printed page includes and who consented. Ask if they actually wanted a copy. | Keep optional browser printing. No printing service receives the book from Aangan. |
| Does a native app solve a demonstrated problem? | Compare the [installed web app](INSTALL.md) and browser on physical Android and iOS devices. Reproduce any barrier to installation, offline recovery, reminders or accessibility before choosing a platform. | Continue with one web app. Native packaging and app store releases are deferred. |
| Would any paid extra be appropriate? | Establish demand, recurring costs and affordability before considering an optional service such as mailed books. | No checkout, ads or subscriptions. Coordination, accessibility, privacy and the book stay free. |

[Access checks](../supabase/checks/book.sql) · [Touch and print tests](../tests/book.spec.ts) · [Signed-in sessions](../tests/sync.spec.ts) · [Roadmap](AANGAN-2.md)
