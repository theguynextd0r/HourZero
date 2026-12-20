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
