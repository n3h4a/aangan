# Aangan on your home screen

[← Project overview](../README.md) · [Release checklist](ROADMAP.md)

This guide covers the standalone sample household. The [shared dashboards](../README.md#try-it-locally) run on a local server. An open dashboard can show the last plan during an outage, but reopening it requires a connection. A pending retry lasts only while the tab stays open.

Open the production build on a secure connection. Tap your portrait, then **Install Aangan**. In Ma’s Hindi view, choose **आँगन इंस्टॉल करें**. Look for **Ready for offline reading** before disconnecting.

<p align="center">
  <img src="install.png" width="38%" alt="Installation instructions for Aangan in the app">
  &nbsp;
  <img src="reading.png" width="38%" alt="Aangan in read-only offline mode with task actions disabled">
</p>

## On a phone

The current preview runs locally on the development computer. A phone needs its own reachable HTTPS address for the production build. The public preview is planned for phase 18. The standalone HTML file, the GitHub code page and a computer’s loopback address won’t install this app on a phone.

- **Android** — In Chrome, use the menu beside the address bar. Choose the home screen or installation option and confirm. [Chrome instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)
- **iPhone** — In Safari, use Share, choose Add to Home Screen and enable Open as Web App if offered. Confirm with Add. [Apple instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

Open the sunrise icon while connected the first time. A home-screen app may have its own local data. All names, tasks and notes are for demonstration. Use fictional information only.

## On a computer

From a checkout with Node.js 24, run these commands.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4190 --strictPort
```

Visit [the local preview](http://127.0.0.1:4190/) in a standard Chrome or Edge profile. Use **Install now** if offered, or check your browser's installation menu. The development server skips the offline worker to keep edits fresh.

## When the network drops

The saved task list, journal and profile switcher remain available. Requests, new notes, handoffs, task changes and reactions are disabled while the browser reports it is offline. There is no outgoing queue. Reconnect before trying an action again. Even when online, this preview has no messaging service.

The worker caches a fixed list of public files. Household changes stay in local browser storage. Clearing site data can remove the demo and its offline copy. After a new release, close all Aangan windows and reopen online so the updated worker can take over.

## Device acceptance checks

Run these steps on Android with Chrome and iPhone with Safari. Record the OS and browser versions with the result.

- [ ] Open the HTTPS preview and confirm that the installation guide is readable in both languages.
- [ ] Install, launch from the icon and check the screen edges, keyboard and bottom navigation.
- [ ] Complete a task in the installed app, close it, switch on airplane mode and reopen. Confirm the saved plan and artwork appear.
- [ ] Check that Ma cannot issue a call request offline, including from an already open dialog.
- [ ] Reconnect and confirm that editing returns without replaying a request.
- [ ] Remove the home-screen app after testing.
