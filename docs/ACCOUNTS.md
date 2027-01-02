# Starting a family space

[Sign in](https://aangan-d38.pages.dev/login) · [Create an account](https://aangan-d38.pages.dev/signup) · [Recover a password](https://aangan-d38.pages.dev/recover)

Email registration is enabled with confirmation required. The preview uses the default Supabase sender, which delivers only to project team addresses. Google and phone sign-in are currently off. Try fictional household details. Use a login you control. The [demo](https://aangan-d38.pages.dev/demo/?start=family) needs no account.

Signup and password recovery explain the email restriction before asking for an address. Use [call practice](https://aangan-d38.pages.dev/demo/?pilot=practice) or [हिन्दी में अभ्यास](https://aangan-d38.pages.dev/demo/?pilot=practice&lang=hi) to try both roles without registering. This does not create a household or send an invitation.

An invitation link opens the invitation review directly after sign-in. Check the household, inviter, role and expiry before giving consent. For an expired link, ask the administrator for a new one. If the review fails while you are signed in, Aangan returns you to your households and displays the error.

## From an email to a household

1. Choose **Create account**. Use a password between 10 and 128 characters. If prompted, open the confirmation link on the same device and in the same browser that requested it. If the service pauses registrations the page explains that before asking you to submit.
2. Choose a household name and a name your family uses for you, such as Aai or Dadu. The optional illustrated suggestions fill the name field. Edit any part of the name before saving.
3. Pick a view. Parents can check in, ask for help and share notes. Family members can coordinate plans. The founder manages invitations and membership in either view. Each invited person chooses a display name before accepting their role. A household can have several parents.
4. **Ask to join** lets an existing account share a personal request link. The fragment contains the account ID. Send it privately to someone you trust. It identifies the account and grants no access on its own.
5. The administrator opens the request link, signs in, chooses **Manage** on the right home, confirms the sender separately and checks the prefilled recipient and role. **Create invitation** makes a second, expiring link for that account. Copy it or use the device share sheet to send it back. Revoke it if plans change. A forwarded link won’t let a different account join.
6. Open the invitation with the intended account. Check the family and role before accepting or declining. Reopen the original invitation after password recovery. The optional relationship appears as part of the name everyone sees, for example “Riya · Daughter”. Permissions come from the selected view.
7. A parent can edit and post a note. A helper can plan a call with a time in India and take responsibility for it. Both can skip straight to the dashboard. Planning creates a shared task. It does not dial a phone or send a reminder.
8. Choose **Manage household → Households → Account and security** for the authenticator app, other devices and account deletion. To remove your account, first leave each household, transfer administration when necessary, then sign in again and type DELETE. If you are the last member, confirming that you want to leave also deletes the household. Shared history remains in other households. Past messages can still contain names.

## When something goes wrong

Forgot your password? Use the recovery link above. Request one link at a time and use the latest email. Open it in the original browser. After saving your new password, sign in again. If an authenticator is enabled, keep access to that app. A password reset does not turn the authenticator off.

Signing out of other devices revokes their renewal rights. Current access tokens can remain valid until expiry. Sign out on the device itself before handing a shared phone back.

## What the release checks cover

The [browser test](../supabase/checks/integration.test.ts) uses an isolated Supabase instance and a disposable inbox on GitHub Actions. A new founder waits for confirmation, follows the email link in the same browser, creates a household as a parent and posts a first note. A second browser requests membership, reviews and accepts the invitation, then plans a call. The founder also manages the account. A second user follows a recovery link and signs in with the new password.

The [live checks](../scripts/check-pages.mjs) read the provider settings and open the forms without sending email. Before inviting families, verify both messages reach an outside test inbox you control and that each link returns to Aangan.

## Hosting checklist

Cloudflare serves `aangan-d38.pages.dev` from `phase-18-preview`. A push to `main` creates a preview deployment. After testing a release, move both branches to the same reviewed commit, preserving both histories. The live checks compare `/join/revision.txt` to the commit being tested before opening the account forms.

- Apply the account migration after the dashboard migrations. Keep the project URL and publishable key in Pages bindings. The application does not require an admin key.
- In Supabase Auth, enable the intended providers. Add `https://aangan-d38.pages.dev/join/` to the redirect allowlist. Use the preview origin as the site URL. The callback uses a one-time code and a browser-bound verifier. Retain the default confirmation link in the confirmation and recovery templates.
- Configure [email delivery](https://supabase.com/docs/guides/auth/auth-smtp) before inviting outside addresses. The default service restricts delivery to the project team. Check rate limits and abuse protection before broad release.
- Google needs an OAuth client and a configured [Google provider](https://supabase.com/docs/guides/auth/social-login/auth-google). [Phone codes](https://supabase.com/docs/guides/auth/phone-login) require a configured SMS service. Check costs and local requirements first. The UI reads provider availability. Test delivery separately.
- The dashboard keeps access credentials in tab session storage. Renewal uses a random handle and an HttpOnly cookie scoped to the account API. The cookie lasts up to seven days between renewals. Closing the tab can require a fresh login. The demo never calls the account service.
- The server checks Supabase identity and requires a second factor for enrolled accounts before household access through the Aangan API. Before a public launch, review direct database access policies, account recovery for lost authenticators, provider limits, private logs and retention. Never use the sample fixtures on a shared project.
