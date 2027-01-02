# Aangan on your home screen

[← Project overview](../README.md) · [Release checklist](ROADMAP.md)

Choose the [sample family](https://aangan-d38.pages.dev/demo/?start=family) or [sign in to a household](https://aangan-d38.pages.dev/login). Their home-screen apps are separate. Verification emails are currently limited to project team addresses. Use fictional data during this preview.

Open the production build on a secure connection. Tap your portrait, then **Install Aangan**. In Ma’s Hindi view, choose **आँगन इंस्टॉल करें**. Look for **Ready for offline reading** before disconnecting.

<p align="center">
  <img src="install.png" width="38%" alt="Installation instructions for Aangan in the app">
  &nbsp;
  <img src="reading.png" width="38%" alt="Aangan in read-only offline mode with task actions disabled">
</p>

## On a phone

Open the link on your phone. For a shared household, open the dashboard before installing.

- **Android** — In Chrome, use the menu beside the address bar. Choose the home screen or installation option and confirm. [Chrome instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)
- **iPhone** — In Safari, use Share, choose Add to Home Screen and enable Open as Web App if offered. Confirm with Add. [Apple instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

Open the sunrise icon while connected the first time. A home-screen app may have its own local data. The app may ask you to sign in again.

## Device reminders

In a shared dashboard, tap the bell, open **Device reminders**, then choose **Turn on reminders** and allow notifications. On iPhone, open Aangan from the Home Screen first. The [demo](https://aangan-d38.pages.dev/demo/?start=family#/notifications) lets you explore the controls without granting permission.

- Pick the scheduled time or 5, 10, 15 or 30 minutes before a task or planned call. Uncheck the family updates option if you only want timed reminders.
- Quiet hours begin at 10 pm and end at 7 am by default. Equal times turn the pause off. Quiet hours use the device time zone saved with the settings. Save again after changing zones. Family plans still use India time.
- The service checks every minute. An unread update can wait up to 12 hours. A timed reminder expires five minutes after the planned time. The lock screen shows a fixed message without names or notes. Tap it to open the inbox. You may need to sign in first.
- The browser and operating system control delivery. A reminder can arrive late or be missed, including when offline. For anything urgent, call directly.
- Each browser subscription follows one household at a time. Choose **Turn off reminders** before lending a device to someone else. Signing out also tries to unsubscribe that browser. Removing a household member stops future reminders for that membership.

## On a computer

From a checkout with Node.js 24, run these commands.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4190 --strictPort
```

Visit [the local preview](http://127.0.0.1:4190/) in a standard Chrome or Edge profile. Use **Install now** if offered, or check your browser's installation menu. The development server skips the offline worker to keep edits fresh.

## When the network drops

**Shared home** — Keep the tab open. The last plan stays visible in read-only mode. A change that was sent but lost its reply is marked unconfirmed. The tab retries with the same request ID when the connection returns. Closing the tab discards that retry. Reopen online and check the plan before trying again. Visible dashboards check about every two seconds during a call or handoff. Quiet dashboards gradually slow to twelve seconds. Focus and reconnection trigger a fresh check. [Refresh timing](ADR-003.md).

**Demo** — After setup, the sample household can be reopened offline. Editing requires a connection. Demo changes stay on this device.

The worker caches a fixed list of public files. The shared plan, credentials and device addresses are excluded from the offline cache. Clearing site data can remove the demo and its offline copy. After a new release, close all Aangan windows and reopen online so the updated worker can take over.

## Device acceptance checks

Run these steps on Android with Chrome and iPhone with Safari. Record the OS and browser versions with the result.

- [ ] Open the HTTPS preview and confirm that the installation guide is readable in both languages.
- [ ] Install, launch from the icon and check the screen edges, keyboard and bottom navigation.
- [ ] Complete a task in the installed demo, close it, switch on airplane mode and reopen. Confirm the saved plan and artwork appear.
- [ ] Check that Ma cannot issue a call request offline, including from an already open dialog.
- [ ] Reconnect and confirm that editing returns without replaying a request.
- [ ] On a consenting test device in the shared preview, enable reminders, schedule a fictional call outside quiet hours and close the app. Verify a generic alert opens the inbox. Test a handoff, quiet hours, blocked permission and opt-out.
- [ ] Remove the home-screen app after testing.
