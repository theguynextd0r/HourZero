# HourZero demo video script (target 3:45, hard limit under 5:00)

Format: screen recording at laptop size (1920×1080) with your voice. No music, or only royalty-free music. No logos except Atlassian's own product screens.
Speak slowly. Each scene lists **SHOW** (what's on screen) and **SAY** (what you read). Word counts assume about 140 words per minute.

---

### Scene 1: The problem (0:00–0:25)
**SHOW:** Title card: "HourZero: catch the breach clock at the help desk". Then a plain slide with the number and source: "37% of 32,541 personal-data breaches reported to the UK regulator missed the 72-hour deadline (ICO data via Mishcon de Reya)".
**SAY:**
> More than one in three personal-data breaches reported to the UK regulator missed the seventy-two-hour legal deadline. One reason: breaches often don't arrive as security alerts. They arrive as ordinary help-desk tickets, like "I clicked a link and typed my password", and wait in the queue while the clock is already running. HourZero catches them at hour zero.

### Scene 2: A hidden incident arrives (0:25–1:05)
**SHOW:** Jira Service Management. Click **+ Create**, Help Desk, and type the summary "Clicked a parcel link and typed my password" and the description about the DHL email and emails the user never sent. Click Create. Open the ticket and refresh.
**SAY:**
> Here's a normal service project. An employee reports something that sounds like an everyday problem. I haven't touched anything else. HourZero is a Forge app listening for new tickets.

### Scene 3: What HourZero adds (1:05–1:50)
**SHOW:** The HourZero internal note on HD-1. Scroll slowly: red panel, signals, the deadline list, reporter guidance, responder checklist. Then the right side: labels, due date, priority.
**SAY:**
> Within about a second, HourZero adds an internal note that customers can't see. It recognises a likely account takeover: the user entered credentials, and emails were sent that they never wrote. It records the moment of awareness, then lists every regulator deadline that may have started, earliest first: the NIS2 twenty-four-hour early warning, GDPR's seventy-two hours, and Nigeria's NDPC and National CERT. Each one says what condition applies, and a person confirms it. It sets the due date to the earliest deadline, raises the priority, and gives the responder a first-hour checklist.

### Scene 4: It stays quiet on normal tickets (1:50–2:05)
**SHOW:** HD-2 "Printer on 3rd floor is jammed": no HourZero note, no labels.
**SAY:**
> And for a normal ticket, like a jammed printer, it does nothing. No noise.

### Scene 5: The Rovo agent (2:05–2:50)
**SHOW:** Ask Rovo, switch the agent to HourZero, and ask "Which tickets have a regulator clock running?" Show the answer with live hours left. Then ask "Is this notifiable? 'I sent the payroll spreadsheet to the wrong supplier'" and show the answer.
**SAY:**
> Help-desk and security staff can ask the HourZero Rovo agent which tickets have a clock running and how many hours are left. They can also paste a report that isn't a ticket yet. Rovo explains and drafts, but the deadlines come only from HourZero's tested code, never from the AI. And the same tools are exposed through MCP, so a company's own agents can call them.

### Scene 6: Why you can trust it (2:50–3:25)
**SHOW:** The GitHub README "Measured results" table, then the terminal running `npm run eval -- dataset/tickets-b-holdout.json`.
**SAY:**
> I measured it. On a held-out set of sixty tickets, the rules were never tuned on, HourZero caught seventy-three percent of incidents, with eighty-eight percent precision. In a live run on a real Jira site, it flagged zero of ten normal tickets, in about a second each. My first version only caught forty-eight percent of incidents on the tuning set and twenty percent on the held-out set. That's in the README, with every remaining miss. Phishing is the weakest area.

### Scene 7: How it's built and what's next (3:25–3:50)
**SHOW:** The README "How it works" diagram, then "Limitations" and "Roadmap".
**SAY:**
> It's built entirely on Forge: a Jira trigger, a deterministic detector, a Rovo agent and an MCP server, with no external calls. It's decision support, not legal advice. Next: a pilot with a real service desk, better phishing rules, and more countries. HourZero: catch the clock at hour zero.

---

## Recording checklist
- [ ] Browser at 100% zoom, laptop size; close other tabs, notifications off.
- [ ] Use a fresh ticket for scene 2 so the note appears live (pause the recording while waiting and cut the wait).
- [ ] Don't show the API token, email inbox or any password.
- [ ] Upload to YouTube as **Public**, title "HourZero – Codegeist 2026", and paste the link into the README and Devpost.
