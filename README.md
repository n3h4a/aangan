<h1 align="center"><img src="docs/cover.jpg" alt="Aangan · आँगन — One courtyard, many cities." width="100%"></h1>

<p align="center">
  <strong>A family journal for sharing the work of caring for ageing parents.</strong>
</p>
<p align="center">
  <a href="#a-morning-in-lucknow">Meet the family</a>　·　
  <a href="#try-it-locally">Run the demo</a>　·　
  <a href="docs/INSTALL.md">Install Aangan</a>　·　
  <a href="docs/API.md">API guide</a>　·　
  <a href="#how-a-handoff-works">Explore the code</a>　·　
  <a href="docs/ROADMAP.md">Roadmap</a>
</p>

## A morning in Lucknow

> Had my chai on the terrace. The jasmine is blooming again!<br>
> — Ma, 8:45 am

Anaya reads the note in Pune. Riya has already dropped off flowers. Kabir is booking a cab for Ma’s eye appointment. And there’s one thing nobody has picked up yet. The weekly groceries are still up for grabs.

**Aangan** means courtyard. In this one, Ma gets to start the conversation. Her family can see what needs doing and who has promised to do it.

![Anaya’s dashboard with the day’s plan, a handwritten postcard from Ma, and family updates](docs/today.jpg)

## Two ways into the same day

<p align="center">
  <img src="docs/ma.png" width="38%" alt="Ma’s Hindi view with large buttons to check in, request a call or write a note">
  &nbsp;
  <img src="docs/phone.png" width="38%" alt="Anaya’s phone showing the family task list and owners">
</p>

**For Ma** · She can write a note, ask someone to call or simply say *मैं ठीक हूँ*. English and Hindi controls are a tap apart. Messages stay in the language she writes them in.

**For the family** · Pick up an open task, ask someone to take over or send a little love back to Ma. The journal keeps a record of what changed.

<sub>Artwork inspired by Indian linocut prints and the striped edges of airmail envelopes. Set in Fraunces, DM Sans and Kalam.</sub>

## Try it locally

The frontend uses a fictional household in one browser. You can play every part without an account. Use **Node.js 24** and npm.

```sh
git clone https://github.com/n3h4a/aangan.git
cd aangan
npm ci
npm run dev
```

Open the local address Vite prints. Try this short walkthrough.

1. As **Anaya**, open *Pick up the prescriptions*. Choose **Hand off → Ask Kabir**.
2. Open the portrait menu and switch to **Kabir**. Accept the request and mark the task done.
3. Switch to **Ma**, tap **हिन्दी** and choose **मुझे फ़ोन करें**.
4. Switch to **Riya** and take the call request. Return to Ma’s view to see who will call.

**Reset demo** restores the sample day. Refreshing keeps local changes and returns to Anaya’s profile.

For the installable version, build the production preview and follow the [home-screen guide](docs/INSTALL.md). You can read the saved plan offline. Changes stay disabled until the browser reconnects.

> This is a frontend preview. Profiles simulate family members on a single device. There are no real calls, push notifications, accounts or shared database yet. Use fictional information only. Aangan does not monitor emergencies.

## How a handoff works

**The original owner keeps the task until the recipient accepts.** Someone asking for help can still finish the job while they wait.

| What happens | Who owns the task afterwards? |
| --- | --- |
| Anaya asks Kabir | Anaya |
| Kabir accepts within one hour | Kabir |
| Kabir declines, Anaya cancels or the hour passes | Anaya |
| Anaya finishes before Kabir answers | Anaya, with the task marked complete |

The [task rules](src/family.ts) are separate from the [React views](src/main.tsx). The [test suite](tests/family.spec.ts) checks transfers, local persistence, task filters, Hindi call requests and layouts from 320 to 1440 pixels wide.

### See it from Ma’s side

Run `npm run demo:api` to watch Anaya and Kabir share one call request over a local HTTP server. Anaya’s claim arrives twice. Both copies return the same result and the task advances one version. After each step, the demo asks the server who Ma sees as responsible.

When two relatives act on the same task version, only one change can succeed. The [concurrency tests](api/ownership.test.ts) cover simultaneous claims, duplicate taps and a handoff accepted while the original owner marks the task done. See [how clients resolve conflicts](docs/API.md#concurrent-edits-and-retries).

### Invite someone into the courtyard

Run `npm run api` and open [Household access](http://127.0.0.1:4191/join/). Use Anaya’s temporary terminal code to create a household. Invite Ma, then open her link in a second tab with her own code. She can review what the family will share and accept or decline.

The [invitation walkthrough](docs/API.md#try-an-invitation) also covers removing access and leaving a household. This local portal uses test accounts. Sessions expire after an hour and restarting the server clears all data. The main dashboard remains independent until Phase 13.

<details>
<summary><strong>Build and run the checks</strong></summary>

```sh
npm run lint
npm run test:api
npm run build
npx playwright install chromium
npm test
```

The build runs TypeScript checks and writes the site to `dist/`. Playwright runs against the production preview. Set `EDGE=1` to use an installed Microsoft Edge browser instead of the bundled Chromium build.

</details>

## Beyond the demo

The next product test is simple. After a handoff, ask two relatives and the parent separately who is arranging the ride. Do all three give the same answer?

The [20-phase roadmap](docs/ROADMAP.md) covers interviews, accessibility testing, installation on phones, authentication, private households and a family pilot. The proposed hosting budget is **₹0 for the pilot**, subject to [Cloudflare](https://developers.cloudflare.com/pages/functions/pricing/) and [Supabase](https://supabase.com/pricing) free-tier limits.

<p align="center"><img src="public/sun.svg" width="42" alt=""><br>Built by <a href="https://github.com/n3h4a">Neha</a></p>
