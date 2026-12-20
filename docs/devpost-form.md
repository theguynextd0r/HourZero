# Devpost form answers: HourZero (copy each box)

## General info
**Project name:** HourZero
**Elevator pitch:** Catches hidden security incidents in IT help-desk tickets and starts the right regulator clocks from hour zero.
**Thumbnail:** docs/img/thumbnail.png

---

## About the project (paste everything between the lines)
---
## Inspiration
More than 1 in 3 personal-data breaches reported to the UK regulator, 37% of 32,541 since 2019, missed the 72-hour legal deadline (ICO data, reported by Mishcon de Reya). Many breaches don't arrive as a security alert. They arrive as an ordinary help-desk ticket, something like *"I clicked a link and typed my password"* or *"I left my laptop in a taxi"*, and wait in the queue like any printer problem while the legal clock is already running.

Breach-reporting tools already exist, but they start when someone has **already declared an incident**. I wanted to cover the hours before that: the moment the help desk first hears about it.

## What it does
HourZero runs inside Jira Service Management. When a new ticket is created, it:

1. **Spots a hidden security incident** (phishing, account takeover, malware, data leak, lost or stolen device) and explains which signals it found.
2. **Records the moment of awareness**: the ticket's creation time, the earliest provable time.
3. **Lists candidate regulator deadlines**, earliest first, with hours left: EU/UK GDPR (72h), EU NIS2 (24h early warning, 72h notification, 1-month final report), Nigeria's NDPA (72h to the NDPC) and National CERT (72h).
4. **Updates the ticket**: an internal note customers can't see, labels, due date set to the earliest deadline, and priority raised for high or critical incidents.
5. **Gives plain-language next steps**: what to tell the reporter, plus a first-hour checklist for the responder.

Normal tickets are left alone.

The **HourZero Rovo agent** answers *"Which tickets have a regulator clock running?"*, *"Is this notifiable? …"* or *"Assess HD-12"*. It explains each decision and drafts notes for a human to review, and never contacts a regulator. The same tools are exposed through **MCP**, so other agents can call them.

Every deadline is a candidate that a person confirms. HourZero is decision support, not legal advice.

## How we built it
- **Forge trigger** on `avi:jira:created:issue`: every new ticket is assessed within about a second.
- **Deterministic detector, no AI**: weighted signal patterns, negation handling ("not a virus") and benign-context rules ("I forgot my password", "found it in my car").
- **Clock engine**: plain date arithmetic per rule pack, with the legal source on every rule, and 13 unit tests with hand-calculated answers.
- **Rovo agent with 4 actions** (`assess-ticket`, `assess-text`, `list-clocks`, `stamp-ticket`). Read actions run **as the user**, so people only see tickets they can already access.
- **`rovo:mcp`** exposes the three read-only tools.
- **No external calls and no Forge LLM calls.** Forge reports the app as eligible for *Runs on Atlassian*.
- Built solo with Claude (Anthropic's AI assistant) as a coding and research partner, using GitHub Codespaces for development.

## Measured results (reproduce with `npm run eval`)
I wrote two synthetic test sets after freezing the first rules, and kept the second sealed until the end.

| Held-out set B (60 tickets) | v1 keywords | v3 HourZero |
|---|---|---|
| Incidents caught (recall) | 60% | **73%** |
| Precision | 64% | **88%** |
| Normal tickets wrongly flagged | 10/30 | **3/30** |
| Incident type correct (when caught) | 10/18 | **22/22** |

**Live run on a real Jira site** (20 tickets): 6/10 security tickets stamped, **0/10 normal tickets stamped**, median **about 1 second** from ticket creation to stamp. The live app made the same decisions as the offline test.

## Challenges we ran into
- **My first rules caught only 48% of incidents** on the first test set, and 20% on the held-out set. They expected exact word order ("lost my laptop") and missed natural phrasing ("laptop missing after the office move").
- **A regex bug hid ransomware**: `\b\.locked` never matches, so "files now end in .locked" scored zero.
- **A "device was found" rule cancelled a real report** because the ticket said "hasn't found it *yet*".
- **Rovo isn't included on free developer sites** (other builders reported this), so I tested the agent on a Forge demo site.

## Accomplishments that we're proud of
- An honest evaluation: a held-out set, a weak baseline reported next to the final version, and every remaining error listed.
- Deadlines that can't be talked out of by ticket text (prompt injection), because code computes them, not AI.
- A working app on two live sites, where the result appears on the ticket by itself.

## What we learned
Testing on data the rules were tuned on is misleading: recall was 92% on set A and 73% on held-out set B. Security tools earn trust by publishing their misses.

## Limitations
About 1 in 4 incidents are still missed on the held-out set, and phishing is the weakest type. English only; reads only the ticket summary and description. Test data is synthetic and written by one person. US SEC Form 8-K is deliberately not covered, because its clock starts at a human materiality decision.

## What's next
- **Jan 2027:** pilot with a real service desk and publish recall on real tickets; improve phishing rules.
- **Feb 2027:** jurisdiction settings page; Kenya, South Africa (POPIA) and India (DPDP / CERT-In) rule packs; hand-off to a Confluence breach register.
- **Q2 2027:** optional Rovo second opinion for uncertain tickets, measured separately; Marketplace listing.

Code, test data and results: https://github.com/theguynextd0r/hourzero
---

**Built with (type each, press Enter):** forge, jira-service-management, rovo, mcp, javascript, node.js, atlassian

**"Try it out" links:**
1. https://github.com/theguynextd0r/hourzero
2. (ADD ANOTHER LINK) the installation link from the "Installation link" box below

**Image gallery:** docs/img/hourzero-note.png, docs/img/normal-ticket-quiet.png, docs/img/rovo-running-clocks.png, docs/img/rovo-is-this-notifiable.png

**Demo video URL:** https://youtu.be/Gn_-rCQWsSw

---

## Additional info

**What date did you start this project?** December 19, 2026

**Is your project new, or did it exist before October 27, 2026?** New

**If it existed before, explain…:** N/A

**Installation link:** the full link from docs/devpost.md ("Try it out links"), starting `https://developer.atlassian.com/console/install/2842c393-…`

**Testing instructions or credentials:**
No credentials needed.
1. Open the installation link, choose your Atlassian site and install HourZero for Jira (works in Jira Service Management and Jira projects).
2. In any service project, create a ticket with this description: "I clicked a link in an email about a DHL parcel and typed my work email and password. Now colleagues say I sent them emails I never sent."
3. Within about a minute (Forge triggers can take up to 3 minutes), open the ticket and refresh. You'll see an internal HourZero note with the incident type, severity, evidence and candidate regulator deadlines, plus labels, a due date set to the earliest deadline, and raised priority ("More fields" may hold the labels).
4. Create a normal ticket, e.g. "Printer on 3rd floor is jammed". HourZero leaves it alone.
5. Rovo agent (needs a site with Rovo, e.g. a Forge demo site): open Ask Rovo, switch the agent to HourZero and ask "Which tickets have a regulator clock running?" or "Is this notifiable? 'I sent the payroll spreadsheet to the wrong supplier'". Tap Allow if Rovo asks for permission.
6. Reproduce the measured results: git clone https://github.com/theguynextd0r/hourzero && cd hourzero && npm install && npm test && npm run eval -- dataset/tickets-b-holdout.json
More sample tickets: dataset/tickets-b-holdout.json. Optional: forge variables set HOURZERO_PACKS GDPR,NG to choose rule packs (default GDPR, NIS2, NG).

**App ID:** ari:cloud:ecosystem::app/2842c393-9268-4dd7-89fa-bcdb22ff3f93

**Explain how your project meets the main technology requirement:**
HourZero is built entirely on Atlassian Forge (manifest.yml, runtime nodejs24.x) and uses:
- Jira Service Management / Jira: a Forge trigger on avi:jira:created:issue assesses every new ticket, and the Jira REST API (via @forge/api, scopes read:jira-work and write:jira-work) writes an internal JSM comment, labels, due date, priority and an issue property with the assessment.
- Rovo: a rovo:agent module (the HourZero agent) with 4 action modules (assess-ticket, assess-text, list-clocks, stamp-ticket), so staff can ask which tickets have a regulator clock running or whether a report is notifiable.
- Atlassian MCP: a rovo:mcp module exposes assess-ticket, assess-text and list-clocks as MCP tools for other agents.
No external services and no Forge LLM calls; Forge reports the app as eligible for Runs on Atlassian.

**Category:** Apps for Specialized Industries

**Why you chose this track:**
HourZero serves regulated industries (financial services, healthcare, critical infrastructure, telecoms and any organisation handling personal data) where a missed breach-notification deadline under GDPR, NIS2 or Nigeria's NDPA means fines and loss of trust. Its value comes from industry-specific rules: regulator deadlines, notification conditions and security playbooks, rather than general team productivity.

**Bonus prize:** Best Agents - Rovo/Assignable agents

**Best Marketplace published app URL:** leave empty

**Experience building with Forge:**
What worked well: the trigger on issue creation made "react the moment a ticket arrives" simple, and rovo:agent plus action modules turned the same functions into a Rovo agent and MCP tools with almost no extra code. forge deploy and forge install were fast, and forge lint caught manifest mistakes before deploying. Being eligible for Runs on Atlassian with no external calls was a strong trust story for a security app.
What I struggled with: Rovo isn't included on free developer sites (other builders reported this), so I used a Forge demo site to test the agent. forge register rewrote my manifest's formatting and broke the agent prompt's bullet lists, and action descriptions have a 255-character limit that is easy to hit. The new app.rovo field became required just before judging.
What I'd improve: Rovo on developer sites, a local way to test Rovo actions, clearer limits in the manifest docs, and a built-in way to measure trigger latency.

**Which AI tools did you use?**
Claude (Anthropic) as a coding, research and writing partner: it helped design and write the Forge app, the detector rules, tests, evaluation scripts and documentation, and edited the demo video. The demo narration uses Kokoro, an open-source text-to-speech model (voice af_heart). Rovo is part of the product itself (the HourZero agent). The detector and deadline engine use no AI at runtime.

**How much did this hackathon help you develop new skills?** Significantly

**How likely are you to use Forge/Atlassian again?** Very likely

**Checkboxes:** tick all three (age of majority, eligible jurisdiction, not an employee of the sponsor)
