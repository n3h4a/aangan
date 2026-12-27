![Aangan — One courtyard, wherever you live.](docs/courtyard.svg)

# Aangan

**A shared place for families to plan care for ageing parents across cities.**

[20-phase roadmap](docs/ROADMAP.md) · [First release](#first-release) · [Engineering plan](#engineering-plan) · [Launch budget](#launch-budget)

> **Phase 01 of 20 · Planning**
>
> This repository contains the product brief and build plan. The website and installable app are still to come.

## Who’s taking Ma to her appointment?

Anaya in Pune arranged the ride. Her meeting runs late, so she asks Kabir in Lucknow to take over. Kabir is driving and hasn’t seen the message. Who’s still responsible?

In Aangan, **Anaya keeps the task until Kabir accepts.** Ma can see who is coming without reading a family chat. If Kabir declines or the request expires, Anaya still owns the ride.

| Anaya sees | Kabir sees | Ma sees |
| --- | --- | --- |
| Waiting for Kabir. You’re still responsible. | Can you arrange the ride at 4 pm? | Anaya is arranging your ride. |
| Kabir accepted at 2:15 pm. | You’re arranging the ride. | Kabir is arranging your ride. |

## First release

| For parents | For the family |
| --- | --- |
| Choose English or Hindi and a comfortable text size. | Invite relatives into a private household. |
| Tap **I’m okay** or **Please call me**. | Acknowledge a call request and show who will call. |
| See today’s plans and the person responsible. | Claim, hand off and complete tasks with a shared history. |
| Choose what to share and leave at any time. | See when updates were last synced and retry failed changes. |

Aangan means courtyard. The design takes its cue from a place where people can gather, ask for help and share the work.

### Boundaries

Check-ins are voluntary. Silence does not tell us whether someone is safe. Aangan will not provide medical advice, monitor emergencies or store medical records in the first release. Early demos will use fictional families.

## Engineering plan

One responsive website will also be an [installable progressive web app](https://web.dev/learn/pwa/installation/). Families can open a link on a laptop or add Aangan to a supported phone’s home screen.

```mermaid
flowchart LR
  A[Website] --> C[React + TypeScript]
  B[Installed PWA] --> C
  C --> D[Pages Functions API]
  C --> E[Supabase Auth]
  D -->|User session| F[(PostgreSQL)]
  E -.->|Identity| D
```

The frontend starts with fictional data. The API will implement the same behaviour in memory before we add persistent storage. The database will enforce household isolation and handle competing updates in a single transaction.

**The test that matters most** — If Anaya completes a task at the same moment Kabir accepts it, only one change can win. Both devices must show the same result after syncing.

## Launch budget

Target **₹0 for a small pilot** using a provider subdomain and free tiers.

| Component | Proposed choice | Limit to watch |
| --- | --- | --- |
| Website and API | [Cloudflare Pages and Functions](https://developers.cloudflare.com/pages/functions/pricing/) | Static assets are free. Dynamic requests share the Workers Free quota. |
| Accounts and data | [Supabase Free](https://supabase.com/pricing) | Database size, inactivity pauses, authentication and bandwidth limits |
| Phone app | Browser installation | Installation steps and capabilities vary by device. |
| Updates | In-app inbox | No paid SMS, WhatsApp API or guaranteed delivery. |

We’ll recheck quotas before launch. A custom domain and native store distribution are outside this budget. The first pilot will use an invite link and a free sign-in option, with no paid messaging dependency.

[Follow the build from first interview to launch →](docs/ROADMAP.md)

---

Built by [Neha](https://github.com/n3h4a)
