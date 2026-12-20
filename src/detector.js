// HourZero detector: deterministic, rule-based. No AI, no network calls.
// Given the text of a help-desk ticket, decide:
//   - is it a likely security incident?
//   - which type (phishing, account_takeover, malware, data_leak, lost_device)?
//   - is personal data likely / possibly / not involved?
//   - how severe is it?
// The same input always gives the same output, so results are testable and reproducible.

export const TYPES = ['phishing', 'account_takeover', 'malware', 'data_leak', 'lost_device'];

// ---------------------------------------------------------------------------
// v2 signals: weighted patterns per incident type.
// ---------------------------------------------------------------------------
const SIGNALS = {
  phishing: [
    [/\b(from|by) (someone|somebody|a person|a company|an address) (i|we) (don'?t|do not|didn'?t) (know|recogni[sz]e|deal with)/, 2, 'sender the user does not know'],
    [/\b(attachment|attached|file)\b.{0,60}\.(html?|zip|iso|exe|js|scr|img|svg)\b|\.(html?|zip|iso|scr)\b.{0,40}\b(attachment|file|inside)/, 3, 'risky attachment type'],
    [/\b(log ?in|sign[- ]?in) page\b/, 2, 'sent to a login page'],
    [/\b(verify|confirm|validate|re-?activate|unlock|update)\b.{0,40}\b(via|through|using|at|on) (a|the|this) link\b|\bto (verify|confirm|claim)\b.{0,30}\b(bvn|account|login|details|password|identity|prize)/, 3, 'asks to verify details via a link'],
    [/\b(keep (it|this) (confidential|secret|quiet|between us))\b/, 2, 'secrecy request'],
    [/\b(won|winner|raffle|claim your|free iphone)\b/, 2, 'prize lure'],
    [/\b(link|url|domain|address)\b.{0,50}\b(weird|strange|different|fake|look-?alike|misspel\w*|suspicious|\.xyz|\.top|\.ru)\b|\bhover\w*\b.{0,40}\b(goes|points|leads) to\b/, 3, 'link goes to a strange domain'],
    [/\busing (the |our |my )?(ceo|md|boss|director|manager|chairman)'?s? (photo|picture|name|number)/, 3, 'impersonating a leader'],
    [/\b(qr code)\b.{0,60}\b(log ?in|sign[- ]?in|password|scan)/, 2, 'QR code to a login'],
    [/\b(external|outside)\b.{0,30}\b(account|contact|user)\b.{0,40}\b(named|called|pretending|claiming)\b.{0,30}\b(it|helpdesk|help desk|support|admin)/, 3, 'external account posing as IT'],
    [/\b(phish\w*|spoof\w*)/, 3, 'phishing wording'],
    [/\b(suspicious|strange|weird|fake|odd|dodgy|funny[- ]looking|scam)\b.{0,20}\b(e-?mail|message|mail|sms|text|link|invoice)/, 3, 'suspicious message'],
    [/\bclick(ed)?\b.{0,25}\blink\b/, 3, 'clicked a link'],
    [/\b(asked|asking|wants?|requested|told)\b.{0,30}\b(verify|confirm|update|validate|re-?enter)\b.{0,30}\b(account|password|details|bank|login|credentials|identity)/, 3, 'request to verify account details'],
    [/\bgift ?cards?\b/, 3, 'gift card request'],
    [/\b(change|update)\w*\b.{0,20}\b(bank|account|payment)\b.{0,10}\b(details|number|info)/, 3, 'payment details change request'],
    [/\b(pretend\w*|impersonat\w*|claim\w* to be|looked like it (came )?from|posing as)\b/, 3, 'impersonation'],
    [/\b(fake|unexpected|strange)\b.{0,15}\b(invoice|attachment|document|docusign|voicemail)/, 3, 'unexpected attachment or invoice'],
    [/\b(unknown|unfamiliar|external|strange) sender\b/, 2, 'unknown sender'],
    [/\b(urgent|urgently|immediately|asap)\b.{0,40}\b(payment|transfer|wire|pay)\b/, 2, 'urgent payment pressure'],
    [/\b(text|sms|whatsapp)\b.{0,40}\blink\b/, 2, 'link in text message'],
    [/\b(called|phoned|rang)\b.{0,40}\b(code|otp|password|pin)\b/, 3, 'phone call asking for a code'],
    [/\b(prize|lottery|you have won|you've won)\b/, 2, 'prize lure'],
  ],
  account_takeover: [
    [/\b(signed|logged|sign|log)[- ]?(in|on)(to)?\b.{0,60}\b(wasn'?t me|not me|i was asleep|i'?m in|i am in|i only use|i was in)/, 4, 'sign-in the user did not make'],
    [/\b(signed|logged)[- ]?in(to)?\b.{0,20}\bfrom\b.{0,30}\b(somewhere|another|different|unknown|foreign|russia|china|romania|ukraine|nigeria|brazil)/, 3, 'sign-in from an unusual place'],
    [/\b(sign-?ins?|log-?ins?)\b.{0,40}\bfrom\b.{0,40}\b(and|same hour|both)\b/, 2, 'sign-ins from several places'],
    [/\b(new|unknown|unrecogni[sz]ed)\b.{0,20}\bdevice\b.{0,40}\b(signed|logged|sign|log)/, 3, 'unknown device signed in'],
    [/\b(wasn'?t me|it was not me|that was not me)\b/, 3, 'user says it was not them'],
    [/\b(keep|keeps|kept) (getting|receiving)\b.{0,30}\b(codes?|otp|mfa|2fa|prompts?|approval|verification)/, 4, 'repeated codes or prompts'],
    [/\b(not|wasn'?t|never) (trying to |even )?(log|sign)\w*[- ]?(in|on)\b/, 2, 'not signing in'],
    [/\b(rule|filter)\b.{0,40}\bforward\w*|\bforward\w*\b.{0,60}\b(external|outside|unknown) (address|email|account)/, 4, 'mail forwarded to an outside address'],
    [/\b(nobody|no one|none of us|no-one)\b.{0,30}\b(sent|did it|changed|wrote|made)/, 4, 'nobody on the team did it'],
    [/\b(someone|somebody|some one|an unknown person)\b.{0,30}\b(logged|accessed|is using|using my|has access|got into|in my|changed|added)\b/, 4, 'someone else using the account'],
    [/\b(sent|sending|sent out)\b.{0,20}\b\d{2,}\b.{0,20}\b(e-?mails?|messages?)\b.{0,60}\b(meeting|away|asleep|off|wasn'?t|didn'?t)/, 4, 'mass mail the user did not send'],
    [/\b(messages?|e-?mails?)\b.{0,20}\b(being sent|are sent|going out)\b.{0,60}\b(off|away|asleep|not using|while)/, 4, 'messages sent while the user was away'],
    [/\b(signed|logged) in with (my )?(details|password|credentials|email|office ?365|microsoft)/, 2, 'credentials entered'],
    [/\b(e-?mail|address|password|phone number|recovery)\b.{0,20}\b(was |has been )?changed\b.{0,40}\b(i )?(didn'?t|did not|never|none of us)/, 4, 'account details changed by someone else'],
    [/\b(log ?in|sign[- ]?in|logon)\b.{0,60}\b(didn'?t|did not|wasn'?t me|not me|don'?t recogni[sz]e|unknown|unfamiliar)/, 4, 'unrecognised sign-in'],
    [/\b(wasn'?t me|not me)\b/, 2, '"wasn\'t me"'],
    [/\bpassword\b.{0,30}\b(changed|reset)\b.{0,40}\b(didn'?t|did not|without me|not me|by someone)/, 4, 'password changed by someone else'],
    [/\b(didn'?t|did not|never)\b.{0,30}\b(change|reset)\b.{0,15}\bpassword/, 4, 'password changed without user'],
    [/\b(mfa|2fa|otp|one[- ]time|verification code|authenticator|approval request|push notifications?)\b.{0,50}\b(didn'?t|did not|keep getting|keeps? (popping|coming)|not requested|unexpected|again and again|over and over)/, 4, 'unexpected MFA or code prompts'],
    [/\b(e-?mails?|messages?)\b.{0,30}\b(i )?(didn'?t|did not|never)\b.{0,10}\b(send|sent|write)/, 4, 'messages the user did not send'],
    [/\b(sent from|sending from|went out from) my (account|e-?mail|mailbox)/, 3, 'messages sent from user account'],
    [/\b(forwarding rule|auto-?forward\w*|inbox rules?)\b/, 3, 'mailbox forwarding rule'],
    [/\bsomeone\b.{0,20}\b(logged|accessed|is using|using my|has access|got into|in my)\b/, 4, 'someone else using the account'],
    [/\b(hacked|compromised|taken over|hijacked)\b/, 3, 'hacked / compromised'],
    [/\b(new|unknown|unrecogni[sz]ed) (device|phone|browser|location)\b/, 2, 'unknown device or location'],
    [/\bfrom (another|a different|a foreign) (country|city|location)\b|\b(in|from) (russia|china|north korea|brazil|vietnam|romania)\b/, 2, 'sign-in from unusual location'],
    [/\b(entered|typed|put in|gave|shared|provided|submitted)\b.{0,20}\b(my )?(password|login|credentials|otp|code|pin|details)\b/, 2, 'credentials entered'],
  ],
  malware: [
    [/\.locked\b|\.crypt\b|\.encrypted\b/, 5, 'ransomware file extension'],
    [/\b(encrypted|scrambled)\b.{0,60}\b(note|demand\w*|pay\w*|ransom|bitcoin)|\b(bitcoin|crypto(currency)?)\b.{0,40}\b(pay|demand\w*|ransom|readme|note)|\bpay\b.{0,20}\b(in|with) (bitcoin|crypto)/, 5, 'files locked with a payment demand'],
    [/\bfiles?\b.{0,40}\b(renamed|random (letters|characters|names))\b|\b(won'?t|can'?t|cannot) open\b.{0,40}\b(renamed|encrypted|extension)/, 3, 'files renamed or unreadable'],
    [/\b(exe|executable|installer|setup file)\b.{0,60}\b(ran|run|opened|installed|clicked)\b/, 3, 'ran an executable'],
    [/\b(didn'?t|did not|never)\b.{0,15}\b(install|add|download)\w*\b|\b(install|add|download)\w*\b.{0,15}\b(i )?(didn'?t|did not|never)\b/, 3, 'software the user did not install'],
    [/\b(browser|homepage|search engine|chrome|edge)\b.{0,30}\b(redirect\w*|hijack\w*)/, 3, 'browser redirecting'],
    [/\b(antivirus|anti-virus|defender|security tool)\b.{0,40}\b(turned off|disabled|switched off|won'?t turn on|complain\w*|flag\w*)/, 3, 'security tool disabled or alerting'],
    [/\b(edr|xdr|siem|security tool)\b.{0,30}\b(flag\w*|alert\w*|detect\w*)/, 3, 'EDR alert'],
    [/\b(credential dumping|mimikatz|cobalt strike|backdoor|rootkit|botnet|cryptominer|miner)\b/, 4, 'attacker tool named'],
    [/\b(free vpn|cracked|pirated|torrent)\b/, 2, 'untrusted software source'],
    [/\b(cmd|command prompt|powershell) window\b.{0,30}\b(flash\w*|opens?|pops?)/, 3, 'command windows flashing'],
    [/\bextension\b.{0,40}\b(never|didn'?t|did not|read all|access all)/, 3, 'unknown browser extension'],
    [/\b(ransom\w*|decrypt\w*|\.locked\b|files? (are |were |got )?encrypted|encrypted (all )?(my |our )?files)/, 5, 'ransomware signs'],
    [/\b(virus|malware|trojan|worm|spyware|keylogger|infected|infection)\b/, 3, 'malware wording'],
    [/\b(antivirus|anti-virus|defender|av)\b.{0,30}\b(alert|warning|detected|found|quarantin\w*|threat)/, 3, 'antivirus alert'],
    [/\b(pop-?ups?)\b/, 2, 'pop-ups'],
    [/\b(enable(d)? (content|editing|macros?)|macros?)\b/, 3, 'macro / enable content'],
    [/\b(usb|flash drive|pen drive|memory stick)\b.{0,30}\b(found|picked up|plugged)/, 3, 'unknown USB device'],
    [/\b(found|picked up)\b.{0,30}\b(usb|flash drive|pen drive|memory stick)\b/, 3, 'unknown USB device'],
    [/\b(downloaded|installed|ran|opened|run)\b.{0,40}\b(crack\w*|keygen|free version|\.exe|\.zip|\.iso|\.js|\.scr|attachment|program from)/, 3, 'ran untrusted file'],
    [/\b(mouse|cursor)\b.{0,20}\b(moving|moves|moved)\b.{0,20}\b(itself|on its own|by itself)/, 4, 'remote control signs'],
    [/\b(unknown|strange|new|weird) (program|app|application|icon|toolbar|extension|process)/, 2, 'unknown program'],
    [/\b(browser|homepage|search engine)\b.{0,30}\b(redirect\w*|changed|hijack\w*)/, 2, 'browser hijack'],
  ],
  data_leak: [
    [/\b(sent|emailed|forwarded|mailed|posted|attached|gave)\b.{0,80}\binstead of\b/, 4, 'sent to someone instead of the intended person'],
    [/\b(by mistake|accidentally|by accident|in error|mistakenly)\b|\bwrong (file|attachment|document)\b/, 3, 'sent or shared by mistake'],
    [/\b(meant|intended)\b for\b.{0,80}\b(sent|went|to)\b.{0,30}\b(another|different|other|wrong)\b|\bto (a |the )?(different|another|other|wrong) (customer|client|employee|patient|person|recipient)/, 4, 'went to the wrong person'],
    [/\b(left|forgot|lost|dropped)\b.{0,40}\b(printed|print-?outs?|papers?|documents?|folder|list)\b.{0,50}\b(bus|taxi|train|cafe|restaurant|car|plane|airport|reception|public)/, 4, 'papers left in public'],
    [/\b(see|seeing|can see|shows?|showing|view\w*)\b.{0,40}\b(another|other|someone else'?s|different) (customer|client|user|patient|person|employee)'?s?/, 4, 'one person can see another person\'s data'],
    [/\b(pushed|committed|published|uploaded)\b.{0,60}\b(public|github|gitlab|pastebin)\b/, 4, 'published to a public site'],
    [/\b(set to|made|is|was|are) public\b|\bpublic(ly)? (read|readable|accessible|access|browsable)\b|\b(anyone|everyone) on the internet\b|\bpublic (repo|repository|bucket|board|site)\b/, 4, 'publicly accessible'],
    [/\bshar(ed|ing) my screen\b/, 3, 'screen share exposure'],
    [/\b(uploaded|pasted|posted|put|copied|saved)\b.{0,80}\b(chatgpt|personal (drive|e-?mail|dropbox|laptop)|dropbox|gmail|yahoo|google drive)\b/, 4, 'data put on a personal or outside service'],
    [/\b(journalist|reporter|blogger|someone outside)\b.{0,40}\b(has|have|got|obtained)\b.{0,20}\b(a )?cop(y|ies)\b/, 5, 'outsider has a copy of internal data'],
    [/\baccess\w*\b.{0,60}\b(shouldn'?t|should not|not supposed to|without permission|wasn'?t allowed|aren'?t allowed)/, 3, 'access they should not have'],
    [/\b(sent|send|emailed|e-mailed|forwarded|shared|attached)\b.{0,60}\bwrong (person|people|email|e-mail|recipient|customer|client|address|contact|group|vendor|supplier)/, 5, 'sent to the wrong recipient'],
    [/\b(reply[- ]all|replied (to )?all)\b/, 2, 'reply-all'],
    [/\b(shared|share|sharing)\b.{0,30}\b(publicly|with everyone|externally|outside the company|anyone with the link)|\bpublic (link|folder|bucket)\b|\banyone with the link\b/, 4, 'shared publicly'],
    [/\b(exposed|leaked|leak|leaking|visible to (everyone|the public|anyone|all staff))\b/, 3, 'exposed / leaked'],
    [/\b(uploaded|pasted|posted|put)\b.{0,40}\b(chatgpt|public|personal (drive|e-?mail|dropbox)|gmail|yahoo|github|social media|facebook|twitter)\b/, 4, 'data put on an outside service'],
    [/\bforwarded\b.{0,40}\b(personal|gmail|yahoo|outlook\.com|home)\b/, 4, 'forwarded to personal account'],
    [/\b(printed|print-?outs?|documents?|files)\b.{0,40}\b(left|forgot|lying)\b.{0,30}\b(printer|taxi|train|cafe|restaurant|bus|reception)/, 3, 'documents left in public'],
    [/\b(access(ed)?|see|seeing|open(ed)?|view(ed)?)\b.{0,40}\b(shouldn'?t|should not|not supposed to|without permission|wasn'?t allowed)/, 3, 'access they should not have'],
    [/\b(unauthori[sz]ed)\b.{0,20}\b(access|download|copy|export)/, 4, 'unauthorised access or export'],
    [/\b(downloaded|copied|exported)\b.{0,30}\b(all|entire|whole)\b.{0,20}\b(customer|client|database|records|contacts)/, 3, 'bulk data export'],
  ],
  lost_device: [
    [/\b(?:laptop|phone|mobile|tablet|ipad|macbook|usb|flash drive|hard drive|work device|device|notebook computer)s?\b(?!\s?(?:numbers?|charger|cable|adapter|case|sleeve|stand|line|extension|calls?|bill|book|column|screen protector)).{0,40}\b(missing|gone|unaccounted for|disappeared|went missing|taken)\b/, 5, 'device missing'],
    [/\b(never arrived|didn'?t arrive|not delivered|went missing in (transit|delivery))\b/, 3, 'device lost in transit'],
    [/\b(broken into|break into|burgled|burglary)\b/, 3, 'break-in'],
    [/\b(dropped|lost)\b.{0,20}\b(my |the |our )?(work )?(?:laptop|phone|mobile|tablet|ipad|macbook|usb|flash drive|hard drive|work device|device|notebook computer)\b(?!\s?(?:numbers?|charger|cable|adapter|case|sleeve|stand|line|extension|calls?|bill|book|column|screen protector))/, 5, 'lost device'],
    [/\b(lost|misplaced|left|forgot|can'?t find|cannot find|missing)\b.{0,40}\b(laptop|phone|mobile|tablet|ipad|macbook|usb|flash drive|hard drive|work device|device|notebook computer)\b(?!\s?(?:numbers?|charger|cable|adapter|case|sleeve|stand|line|extension|calls?|bill|book|column|screen protector))/, 5, 'lost device'],
    [/\b(laptop|phone|mobile|tablet|ipad|macbook|bag|backpack|device|car)\b.{0,30}\b(stolen|was taken|got taken|snatched|robbed|broken into)/, 5, 'stolen device'],
    [/\b(stolen|stole|snatched|robbed|robbery|theft|pickpocket\w*|break-?in|burglar\w*)\b/, 3, 'theft'],
  ],
};

// Benign context: phrases that make an apparent signal much less likely to be an incident.
const DAMPENERS = [
  [/\b(please|can you|could you|i want to|need to|we need to|kindly)\b.{0,15}\bshare\b/, 'data_leak', 4, 'request to share, not a leak'],
  [/\b(meant to be|supposed to be|should be) (visible|shared|available)\b/, 'data_leak', 4, 'intended sharing'],
  [/\b(just|only) the (lunch|menu|agenda|newsletter|meeting invite)\b|\bignore\b/, 'data_leak', 3, 'harmless content'],
  [/\b(precaution\w*|routine|no issues|nothing (found|wrong|seen))\b|\b(run|do|schedule|change the schedule)\b.{0,15}\b(a |the )?(virus|malware|antivirus) scan/, 'malware', 4, 'routine scan request'],
  [/\b(where|how) (do|can|should) (i|we) report\b|\b(just asking|asking for the future|for future reference|nothing happened|policy question|just a question)\b/, '*', 4, 'question, not an incident'],
  [/\b(that'?s me|it was me|it'?s me|that was me)\b/, 'account_takeover', 4, 'user confirms it was them'],
  [/\b(caps lock|typed the wrong password|wrong password too many|too many (attempts|tries))\b/, 'account_takeover', 3, 'own failed logins'],
  [/\b(left|forgot) my (laptop|phone) at home\b|\bloaner\b/, 'lost_device', 5, 'device at home'],
  [/\b(still have|i have|i still own) (my |the )?old (phone|laptop|device)\b/, 'lost_device', 3, 'old device still held'],
  [/\b(forgot|forgotten|can'?t remember|cannot remember)\b.{0,20}\bpassword\b/, 'account_takeover', 3, 'forgot own password'],
  [/\bpassword\b.{0,20}\b(expired|expiring|expires)\b/, 'account_takeover', 3, 'password expired'],
  [/(?<!(hasn'?t|haven'?t|not|never|didn'?t|nobody|no one|yet to) )\b(found (my|the|it)|turned up|was in my (bag|car|drawer|boot))\b(?! yet)/, 'lost_device', 5, 'device was found'],
  [/\b(need|request\w*|order\w*|get|want)\b.{0,20}\b(new|replacement|second|spare|another)\b.{0,15}\b(laptop|phone|monitor|charger|mouse|keyboard|device)\b/, 'lost_device', 3, 'equipment request'],
  [/\b(phishing|security|awareness)\b.{0,15}\b(training|course|simulation|quiz|module|test)\b/, 'phishing', 4, 'about training, not an incident'],
  [/\bspam\b(?!.{0,40}\b(click|link|password|attachment))/, 'phishing', 1, 'plain spam'],
  [/\b(install|update|upgrade|renew)\w*\b.{0,20}\b(antivirus|anti-virus|defender)\b/, 'malware', 3, 'antivirus maintenance request'],
  [/\b(pop-?ups?)\b.{0,40}\b(teams|outlook|update|calendar|reminder|notification)\b/, 'malware', 2, 'normal app pop-ups'],
];

// Words that can be negated ("not a virus", "no suspicious emails").
const NEGATABLE = /\b(suspicious|phish\w*|virus|malware|hacked|compromised|infected|leaked|stolen|lost|scam)\b/g;
const NEGATORS = /\b(not|no|isn'?t|wasn'?t|aren'?t|never|without|nothing|don'?t think|doesn'?t look)\b/;

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// Remove negated mentions so "this is not a virus" doesn't score as malware.
function stripNegated(text) {
  return text.replace(NEGATABLE, (word, _g, offset) => {
    const before = text.slice(Math.max(0, offset - 30), offset);
    const lastWords = before.split(' ').slice(-4).join(' ');
    return NEGATORS.test(lastWords) ? '_'.repeat(word.length) : word;
  });
}

// ---------------------------------------------------------------------------
// Personal data
// ---------------------------------------------------------------------------
const PERSONAL_DATA = [
  /\bpersonal (data|info\w*|details)\b/,
  /\b(customer|client|patient|member|student|employee|staff|user|applicant|candidate)s?'?\b.{0,15}\b(data|details|records?|list|info\w*|files?|database|spreadsheet|names|emails|addresses|numbers)\b/,
  /\b(payroll|salar(y|ies)|payslips?|pay slips?|hr (files?|records?|folder)|personnel files?)\b/,
  /\b(medical|health|patient) (records?|data|info\w*|files?|results?)\b/,
  /\b(passport|national id|nin\b|bvn\b|ssn\b|social security|date of birth|dob\b|driver'?s licen[cs]e)/,
  /\b(bank (details|account numbers?)|card (numbers|details)|credit cards?|debit cards?|iban)\b/,
  /\b(home addresses|phone numbers|email addresses|contact (list|details))\b/,
  /\b(cvs|resumes|job applications)\b/,
];

const PD_POSSIBLE_TYPES = new Set(['data_leak', 'lost_device', 'account_takeover', 'malware']);

function detectPersonalData(text, type, flags) {
  const hits = PERSONAL_DATA.filter((re) => re.test(text)).length;
  if (hits > 0) return 'likely';
  if (type && PD_POSSIBLE_TYPES.has(type)) return 'possible';
  if (type === 'phishing' && flags.credentialsEntered) return 'possible';
  return 'none';
}

// ---------------------------------------------------------------------------
// Severity
// ---------------------------------------------------------------------------
function severityOf(type, personalData, flags) {
  if (!type) return 'none';
  if (flags.ransomware) return 'critical';
  if (type === 'data_leak' && personalData === 'likely' && flags.public) return 'critical';
  if (type === 'account_takeover' && flags.activeMisuse) return 'critical';
  if (type === 'phishing' && !flags.credentialsEntered && !flags.clicked) return 'medium';
  return 'high';
}

// ---------------------------------------------------------------------------
// v3: weighted signals + negation + benign dampeners (the production detector).
// v3 = v2 plus fixes found by running v2 on test set A (see README 'What didn't work').
// ---------------------------------------------------------------------------
export const THRESHOLD = 3;

export function detect(rawText) {
  const text = stripNegated(normalize(rawText));
  const scores = Object.fromEntries(TYPES.map((t) => [t, 0]));
  const evidence = Object.fromEntries(TYPES.map((t) => [t, []]));

  for (const type of TYPES) {
    for (const [re, weight, label] of SIGNALS[type]) {
      if (re.test(text)) {
        scores[type] += weight;
        if (!evidence[type].includes(label)) evidence[type].push(label);
      }
    }
  }
  const dampened = [];
  for (const [re, type, weight, label] of DAMPENERS) {
    if (!re.test(text)) continue;
    const targets = type === '*' ? TYPES : [type];
    for (const t of targets) {
      if (scores[t] > 0) {
        scores[t] = Math.max(0, scores[t] - weight);
        if (!dampened.includes(label)) dampened.push(label);
      }
    }
  }

  const flags = {
    credentialsEntered: /\b(entered|typed|put in|gave|shared|provided|submitted|told (him|her|them))\b.{0,25}\b(my )?(e-?mail and )?(password|login|credentials|otp|code|pin|details)\b|\b(signed|logged) in with (my )?(details|password|credentials|office ?365|microsoft)|\b(i )?(told|gave) (him|her|them) the (code|otp|pin)|\bgave it to (him|her|them)\b|\bi entered it\b/.test(text),
    clicked: /\bclick(ed)?\b/.test(text) || /\b(opened|downloaded)\b.{0,20}\b(attachment|file|link)\b/.test(text),
    ransomware: /\b(ransom\w*|files? (are |were |got )?encrypted|encrypted (all )?(my |our )?files)|\.locked\b|\.crypt\b|\b(bitcoin|crypto)\b.{0,40}\b(pay|demand|ransom|note)/.test(text),
    public: /\b(publicly|anyone with the link|public (link|folder|bucket|repo|repository|board|read|whatsapp group)|social media|github|journalist|on the internet)\b|\bset to public\b|\bis public\b/.test(text),
    activeMisuse: /\b(e-?mails?|messages?)\b.{0,30}\b(didn'?t|did not|never)\b.{0,10}\b(send|sent)|\b(forwarding rule|auto-?forward\w*)\b|\bsent from my (account|e-?mail)/.test(text),
  };

  // A phishing message where the user entered credentials is still a phishing report,
  // but it also raises account takeover risk.
  const ranked = TYPES.map((t) => [t, scores[t]]).sort((a, b) => b[1] - a[1]);
  const [topType, topScore] = ranked[0];
  const isSecurity = topScore >= THRESHOLD;
  const type = isSecurity ? topType : null;
  const personalData = isSecurity ? detectPersonalData(text, type, flags) : 'none';
  const severity = isSecurity ? severityOf(type, personalData, flags) : 'none';

  return {
    version: 'v3',
    isSecurity,
    type,
    severity,
    personalData,
    score: topScore,
    scores,
    evidence: type ? evidence[type] : [],
    otherSignals: ranked.filter(([t, s]) => t !== type && s > 0).map(([t, s]) => ({ type: t, score: s, evidence: evidence[t] })),
    dampened,
    flags,
  };
}

// ---------------------------------------------------------------------------
// v1: naive keyword baseline, kept ONLY for comparison in the evaluation.
// It flags a ticket as security if any keyword appears, and picks the first type
// whose keyword list matches. It is deliberately simple; see README "What didn't work".
// ---------------------------------------------------------------------------
const V1_KEYWORDS = {
  phishing: ['phishing', 'suspicious', 'link', 'email', 'scam', 'attachment'],
  account_takeover: ['hacked', 'password', 'login', 'locked', 'account'],
  malware: ['virus', 'malware', 'ransom', 'pop-up', 'popup'],
  data_leak: ['leak', 'wrong person', 'shared', 'exposed'],
  lost_device: ['lost', 'stolen', 'missing'],
};

export function detectV1(rawText) {
  const text = normalize(rawText);
  for (const type of TYPES) {
    if (V1_KEYWORDS[type].some((k) => text.includes(k))) {
      const personalData = detectPersonalData(text, type, { credentialsEntered: false });
      return { version: 'v1', isSecurity: true, type, personalData, severity: 'high' };
    }
  }
  return { version: 'v1', isSecurity: false, type: null, personalData: 'none', severity: 'none' };
}
