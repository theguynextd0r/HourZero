# Devpost submission text: HourZero (copy and paste each section)

## Project name
HourZero

## Elevator pitch (max 200 characters)
Catches security incidents hidden in everyday help-desk tickets and starts the right regulator clocks from hour zero. A Forge app and Rovo agent for Jira Service Management.

## Category
Apps for Specialized Industries

## Bonus prizes
- Best Agents (Rovo): `rovo:agent` with 4 actions
- Best app with Atlassian MCP: `rovo:mcp` exposing 3 tools

## Built with (tags)
forge, jira-service-management, rovo, mcp, javascript, node.js, atlassian

## Video demo link
https://youtu.be/Gn_-rCQWsSw

## Try it out links
- Installation link: https://developer.atlassian.com/console/install/2842c393-9268-4dd7-89fa-bcdb22ff3f93?signature=AYABeKVGHjbvsLIA5%2F4ucwzCVRgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB2poWkYxXDfs3J2%2BguB7TDQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDBG2PEJAh5O7U62pFAIBEIA7Gzt%2FTZ3%2FqYhV3CJOyq4XB%2B%2Ff3SYQtjIw8eo0DarFETXa5fLn8b2%2F7j7X5kTLVyeTSymAvjc%2Bd%2F0SPLcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH9aAaSNXPOyXQJAflkIJ5dAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMNClGL4BTDyJ2Qlp%2FAgEQgDtQIFSwXgw8UWXG%2FCY0I7CPGYF4JNmzSbiQbMxl0NHT0cc3yw1Caz%2Ba1G7dXKuD3iExSphiabU8ACnAiwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYfhY3%2FuW0WzEmTRC3Sq5NAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxD473dhpFZFNgY5skCARCAO41b82dGR%2BSXDN4cMA62wYs7CYfsuIoeecCkKdpOJM%2BVqyzzGSGcaNyzOkGazBaf2WveWHzZzJM5uzJ%2FAgAAAAAMAAAQAAAAAAAAAAAAAAAAALrELi%2FgVKjEiFjL4cBQyMD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKJtzYdKmloAXZMwsfrHhC29MxlVITpulPDXWKINv%2F38yg7WN%2FCf9FECxfV0IM8cq%2BCDd79RniJro9owKc6ZfDlsmA%3D&product=jira
- Code and test data: https://github.com/theguynextd0r/hourzero

---

## About the project

### Inspiration
More than 1 in 3 personal-data breaches reported to the UK regulator, 37% of 32,541 since 2019, missed the 72-hour legal deadline (ICO data, reported by Mishcon de Reya). Many breaches don't arrive as a security alert. They arrive as an ordinary help-desk ticket, something like *"I clicked a link and typed my password"* or *"I left my laptop in a taxi"*, and wait in the queue like any printer problem while the legal clock is already running.

Tools for breach reporting already exist, but they start when someone has **already declared an incident**. I wanted to cover the hours before that: the moment the help desk first hears about it.

### What it does
HourZero runs inside Jira Service Management. When a new ticket is created, it:

1. **Spots a hidden security incident** (phishing, account takeover, malware, data leak, lost or stolen device) and explains which signals it found.
2. **Records the moment of awareness**: the ticket's creation time, which is the earliest provable time.
3. **Lists candidate regulator deadlines**, earliest first, with hours left: EU/UK GDPR (72h), EU NIS2 (24h early warning, 72h notification, 1-month final report), and Nigeria's NDPA (72h to the NDPC) and National CERT (72h).
4. **Updates the ticket**: an internal note (customers can't see it), labels, due date set to the earliest deadline, and priority raised for high or critical incidents.
5. **Gives plain-language next steps**: what to tell the reporter, plus a first-hour checklist for the responder.

Normal tickets are left alone.

The **HourZero Rovo agent** lets staff ask *"Which tickets have a regulator clock running?"*, *"Is this notifiable? …"* or *"Assess HD-12"*. It explains each decision and drafts notes for a human to review. It never contacts a regulator. The same tools are exposed through **MCP**, so other agents can call them.

Every deadline is a candidate that a person confirms. HourZero is decision support, not legal advice.

### How we built it
- **Forge trigger** on `avi:jira:created:issue`: every new ticket is assessed within about a second.
- **Deterministic detector, no AI** (`src/detector.js`): weighted signal patterns, negation handling ("not a virus") and benign-context rules ("I forgot my password", "found it in my car").
- **Clock engine** (`src/clocks.js`): plain date arithmetic for each rule pack, with the legal source on every rule. 13 unit tests with hand-calculated answers.
- **Rovo agent + 4 actions** (`assess-ticket`, `assess-text`, `list-clocks`, `stamp-ticket`). Read actions run **as the user**, so people only see tickets they already have access to.
- **`rovo:mcp`** exposes the three read-only tools.
- **No external calls and no Forge LLM calls.** Forge reports the app as eligible for *Runs on Atlassian*.
- Built solo with Claude (Anthropic's AI assistant) as a coding and research partner, using GitHub Codespaces for development.

**Why it needs Forge, Rovo and JSM:** the incident arrives in the service desk, so only an app inside JSM can see it the second it's created, with no export or integration. Rovo puts the explanation where agents already work, and MCP makes the tested logic reusable by other AI agents.

### Measured results (reproduce with `npm run eval`)
I wrote two synthetic test sets after freezing the first rules, and kept the second one sealed until the end:

| Held-out set B (60 tickets) | v1 keywords | v3 HourZero |
|---|---|---|
| Incidents caught (recall) | 60% | **73%** |
| Precision | 64% | **88%** |
| Normal tickets wrongly flagged | 10/30 | **3/30** |
| Incident type correct (when caught) | 10/18 | **22/22** |

**Live run on a real Jira site** (20 tickets through the REST API): 6/10 security tickets stamped, **0/10 normal tickets stamped**, median **about 1 second** from ticket creation to stamp. The live app made the same decisions as the offline test.

### Challenges we ran into
- **My first rules caught only 48% of incidents** on the first test set, and 20% on the held-out set. They expected exact word order ("lost my laptop") and missed natural phrasing ("laptop missing after the office move").
- **A regex bug hid ransomware**: `\b\.locked` never matches, so "files now end in .locked" scored zero.
- **A "device was found" rule cancelled a real report** because the ticket said "hasn't found it *yet*".
- **Rovo isn't included on free developer sites** (other Codegeist builders reported this), so I tested the agent on a Forge demo site, which includes Rovo.

### Accomplishments that we're proud of
- An honest evaluation: a held-out set, a weak baseline reported next to the final version, and every remaining error listed.
- Deadlines that can't be talked out of by ticket text (prompt injection), because code computes them, not AI.
- A working app on two live sites, with the result appearing on the ticket by itself.

### What we learned
Testing on data the rules were tuned on is misleading: recall was 92% on set A but 73% on held-out set B. Security tools earn trust by publishing their misses, not by hiding them.

### Limitations
About 1 in 4 incidents are still missed on the held-out set, with phishing the weakest. Only English, only the ticket summary and description. Test data is synthetic and written by one person. US SEC Form 8-K is deliberately not covered, because its clock starts at a human materiality decision.

### What's next
- **Jan 2027:** pilot with a real service desk and publish recall on real tickets; improve phishing rules.
- **Feb 2027:** a jurisdiction settings page; rule packs for Kenya, South Africa (POPIA) and India (DPDP / CERT-In); hand-off to a Confluence breach register.
- **Q2 2027:** an optional Rovo second opinion for uncertain tickets, measured separately; Marketplace listing.

---

## How HourZero meets the Forge requirement (paste into the "explanation" field)
HourZero is built entirely on Atlassian Forge (`manifest.yml`, runtime `nodejs24.x`) and integrates with **Jira Service Management** and **Rovo**:
- **Forge `trigger` module** on `avi:jira:created:issue` assesses every new JSM ticket.
- **Jira REST API** (via `@forge/api`, scopes `read:jira-work` and `write:jira-work`) writes an internal JSM comment, labels, due date, priority and an issue property.
- **`rovo:agent` module** (HourZero agent) with **4 `action` modules** for Rovo chat.
- **`rovo:mcp` module** exposing 3 of those actions as MCP tools.
- No external services and no Forge LLM calls; Forge reports it as eligible for *Runs on Atlassian*.

## Installation and testing instructions for judges (paste into the "access" field)
1. Open the installation link: https://developer.atlassian.com/console/install/2842c393-9268-4dd7-89fa-bcdb22ff3f93?signature=AYABeKVGHjbvsLIA5%2F4ucwzCVRgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB2poWkYxXDfs3J2%2BguB7TDQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDBG2PEJAh5O7U62pFAIBEIA7Gzt%2FTZ3%2FqYhV3CJOyq4XB%2B%2Ff3SYQtjIw8eo0DarFETXa5fLn8b2%2F7j7X5kTLVyeTSymAvjc%2Bd%2F0SPLcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH9aAaSNXPOyXQJAflkIJ5dAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMNClGL4BTDyJ2Qlp%2FAgEQgDtQIFSwXgw8UWXG%2FCY0I7CPGYF4JNmzSbiQbMxl0NHT0cc3yw1Caz%2Ba1G7dXKuD3iExSphiabU8ACnAiwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYfhY3%2FuW0WzEmTRC3Sq5NAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxD473dhpFZFNgY5skCARCAO41b82dGR%2BSXDN4cMA62wYs7CYfsuIoeecCkKdpOJM%2BVqyzzGSGcaNyzOkGazBaf2WveWHzZzJM5uzJ%2FAgAAAAAMAAAQAAAAAAAAAAAAAAAAALrELi%2FgVKjEiFjL4cBQyMD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKJtzYdKmloAXZMwsfrHhC29MxlVITpulPDXWKINv%2F38yg7WN%2FCf9FECxfV0IM8cq%2BCDd79RniJro9owKc6ZfDlsmA%3D&product=jira. Choose your Atlassian site and install it for **Jira** (works with Jira Service Management projects, and with Jira projects too).
2. In any service project, create a ticket with this description:
   *"I clicked a link in an email about a DHL parcel and typed my work email and password. Now colleagues say I sent them emails I never sent."*
3. Within about a minute (Forge triggers can take up to 3 minutes), open the ticket and refresh. You'll see an **internal HourZero note** with the incident type, severity, evidence and candidate regulator deadlines, plus **labels**, a **due date** set to the earliest deadline, and **priority** raised.
4. Create a normal ticket, for example *"Printer on 3rd floor is jammed"*. HourZero leaves it alone.
5. **Rovo agent** (needs a site with Rovo, for example a Forge demo site): open **Ask Rovo**, switch the agent to **HourZero**, and ask *"Which tickets have a regulator clock running?"* or *"Is this notifiable? 'I sent the payroll spreadsheet to the wrong supplier'"*. Tap **Allow** if Rovo asks for permission.
6. To reproduce the measured results: `git clone https://github.com/theguynextd0r/hourzero && cd hourzero && npm install && npm test && npm run eval -- dataset/tickets-b-holdout.json`

More sample tickets are in `dataset/tickets-b-holdout.json`.
