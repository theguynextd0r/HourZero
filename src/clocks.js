// HourZero regulator clocks. Plain date arithmetic, no AI.
// Every clock is a CANDIDATE: a human (security lead / DPO / counsel) confirms whether it applies.
// Sources are listed per rule so reviewers can check them. This is decision support, not legal advice.

const HOUR = 3600 * 1000;

export const RULE_PACKS = {
  GDPR: {
    name: 'EU GDPR / UK GDPR',
    rules: [
      {
        id: 'gdpr-art33',
        authority: 'Lead supervisory authority (EU) or ICO (UK)',
        what: 'Personal data breach notification (Art. 33)',
        hours: 72,
        appliesWhen: 'personal data likely or possibly affected',
        condition: 'Not required if the breach is unlikely to result in a risk to individuals. If late, reasons must be given.',
        source: 'GDPR Art. 33(1)',
        needs: (a) => a.personalData !== 'none' && a.breachLike,
      },
    ],
  },
  NIS2: {
    name: 'EU NIS2',
    rules: [
      {
        id: 'nis2-early-warning',
        authority: 'National CSIRT / competent authority',
        what: 'Early warning (significant incident)',
        hours: 24,
        appliesWhen: 'high or critical severity',
        condition: 'Only if your organisation is an NIS2 essential/important entity and the incident is significant.',
        source: 'NIS2 Art. 23(4)(a)',
        needs: (a) => a.severity === 'high' || a.severity === 'critical',
      },
      {
        id: 'nis2-notification',
        authority: 'National CSIRT / competent authority',
        what: 'Incident notification',
        hours: 72,
        appliesWhen: 'high or critical severity',
        condition: 'Only if your organisation is an NIS2 entity and the incident is significant.',
        source: 'NIS2 Art. 23(4)(b)',
        needs: (a) => a.severity === 'high' || a.severity === 'critical',
      },
      {
        id: 'nis2-final-report',
        authority: 'National CSIRT / competent authority',
        what: 'Final report (1 month after the incident notification; estimated from the 72h deadline)',
        hours: 72,
        plusMonths: 1,
        appliesWhen: 'high or critical severity',
        condition: 'Runs from when the incident notification is actually submitted; shown here as the latest possible date.',
        source: 'NIS2 Art. 23(4)(d)',
        needs: (a) => a.severity === 'high' || a.severity === 'critical',
      },
    ],
  },
  NG: {
    name: 'Nigeria',
    rules: [
      {
        id: 'ng-ndpa-s40',
        authority: 'Nigeria Data Protection Commission (NDPC)',
        what: 'Personal data breach notification (NDPA s.40(2))',
        hours: 72,
        appliesWhen: 'personal data likely or possibly affected',
        condition: 'Where the breach is likely to result in a risk to the rights and freedoms of individuals. Affected individuals must be told immediately if the risk is high (s.40(3)).',
        source: 'Nigeria Data Protection Act 2023, s.40',
        needs: (a) => a.personalData !== 'none' && a.breachLike,
      },
      {
        id: 'ng-cert-72h',
        authority: 'National CERT (ngCERT)',
        what: 'Cyber threat / breach report',
        hours: 72,
        appliesWhen: 'high or critical severity',
        condition: 'Cybercrimes (Prohibition, Prevention, etc.) (Amendment) Act 2024: report cyber threats or breaches within 72 hours of detection.',
        source: 'Cybercrimes (Amendment) Act 2024',
        needs: (a) => a.severity === 'high' || a.severity === 'critical',
      },
    ],
  },
};

export const DEFAULT_PACKS = ['GDPR', 'NIS2', 'NG'];

function addMonthsUTC(date, months) {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

// Which incidents count as a possible breach of data (vs. a blocked attempt)?
export function isBreachLike(assessment) {
  if (!assessment.isSecurity) return false;
  if (assessment.type === 'phishing') return Boolean(assessment.flags?.credentialsEntered);
  return true;
}

export function computeClocks(assessment, awareAt, packs = DEFAULT_PACKS, now = new Date()) {
  if (!assessment.isSecurity) return [];
  const a = { ...assessment, breachLike: isBreachLike(assessment) };
  const start = new Date(awareAt);
  if (Number.isNaN(start.getTime())) throw new Error('awareAt is not a valid date');

  const clocks = [];
  for (const packId of packs) {
    const pack = RULE_PACKS[packId];
    if (!pack) continue;
    for (const rule of pack.rules) {
      if (!rule.needs(a)) continue;
      let due = new Date(start.getTime() + rule.hours * HOUR);
      if (rule.plusMonths) due = addMonthsUTC(due, rule.plusMonths);
      clocks.push({
        id: rule.id,
        pack: pack.name,
        authority: rule.authority,
        what: rule.what,
        startsAt: start.toISOString(),
        dueAt: due.toISOString(),
        hoursLeft: Math.round(((due.getTime() - now.getTime()) / HOUR) * 10) / 10,
        condition: rule.condition,
        source: rule.source,
      });
    }
  }
  return clocks.sort((x, y) => x.dueAt.localeCompare(y.dueAt));
}

export function earliest(clocks) {
  return clocks.length ? clocks[0] : null;
}
