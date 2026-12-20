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
    [/\b(lost|misplaced|left|forgot|can'?t find|cannot find|missing)\b.{0,40}\b(laptop|phone|mobile|tablet|ipad|macbook|usb|flash drive|hard drive|work device|device|notebook computer)\b/, 5, 'lost device'],
    [/\b(laptop|phone|mobile|tablet|ipad|macbook|bag|backpack|device|car)\b.{0,30}\b(stolen|was taken|got taken|snatched|robbed|broken into)/, 5, 'stolen device'],
    [/\b(stolen|stole|snatched|robbed|robbery|theft|pickpocket\w*|break-?in|burglar\w*)\b/, 3, 'theft'],
  ],
};

// Benign context: phrases that make an apparent signal much less likely to be an incident.
const DAMPENERS = [
  [/\b(forgot|forgotten|can'?t remember|cannot remember)\b.{0,20}\bpassword\b/, 'account_takeover', 3, 'forgot own password'],
  [/\bpassword\b.{0,20}\b(expired|expiring|expires)\b/, 'account_takeover', 3, 'password expired'],
  [/\b(found (my|the|it)|turned up|was in my (bag|car|drawer))\b/, 'lost_device', 5, 'device was found'],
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
// v2: weighted signals + negation + benign dampeners (the production detector)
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
        evidence[type].push(label);
      }
    }
  }
  const dampened = [];
  for (const [re, type, weight, label] of DAMPENERS) {
    if (re.test(text) && scores[type] > 0) {
      scores[type] = Math.max(0, scores[type] - weight);
      dampened.push(label);
    }
  }

  const flags = {
    credentialsEntered: /\b(entered|typed|put in|gave|shared|provided|submitted)\b.{0,20}\b(my )?(password|login|credentials|otp|code|pin|details)\b/.test(text),
    clicked: /\bclick(ed)?\b/.test(text) || /\b(opened|downloaded)\b.{0,20}\b(attachment|file|link)\b/.test(text),
    ransomware: /\b(ransom\w*|\.locked\b|files? (are |were |got )?encrypted|encrypted (all )?(my |our )?files)/.test(text),
    public: /\b(publicly|anyone with the link|public (link|folder|bucket)|social media|github)\b/.test(text),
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
    version: 'v2',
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
