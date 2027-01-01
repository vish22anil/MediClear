import { asText, isNormal } from './reports.mjs';

const RANK = { normal: 0, attention: 1, urgent: 2 };
const worst = (levels) => levels.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'normal');
const has = (text, words) => new RegExp(`(?<![a-z0-9])(?:${words})(?![a-z0-9])`, 'i').test(text || '');

const levelsOf = (answer) => [...answer.key_findings.map((f) => f.status), ...answer.key_terms.map((t) => t.severity)];

// "1-0-1" copied from the paper is not enough. The explanation has to say it in words.
const TIMES = {
  1: /\bonce\b|\bone time\b|\b1 time\b|\bevery (?:morning|night|evening|day|afternoon)\b|\b(?:in the|each|at) (?:morning|night|evening|bedtime|afternoon|noon|lunch\w*)\b|\b(?:before|at) (?:bed\w*|sleep\w*)\b|\bdaily\b|\ba day\b/i,
  2: /\btwice\b|\b(?:two|2) times\b|\bmorning\b[^.]*\b(?:night|evening)\b|\bevery 12 hours\b/i,
  3: /\bthrice\b|\b(?:three|3) times\b|\bmorning\b[^.]*\b(?:afternoon|noon|lunch)\b[^.]*\b(?:night|evening)\b|\bevery 8 hours\b/i,
  4: /\b(?:four|4) times\b|\bevery 6 hours\b/i,
};
export function saysTimes(explanation, times) {
  // "one in the morning, zero in the afternoon, one at night" is twice a day.
  const text = explanation.replace(/\b(?:zero|none|no)\b(?: (?:pills?|tablets?|capsules?|doses?))?(?: \w+){2,3}/gi, '');
  const more = [4, 3, 2].find((n) => TIMES[n].test(text));
  return more ? more === times : times === 1 && TIMES[1].test(text);
}

const DAYS = { 3: 'three', 5: 'five', 7: 'seven|a week|one week|1 week', 14: 'fourteen|two weeks|2 weeks', 30: 'thirty|a month|one month|1 month', 60: 'sixty|two months|2 months' };
export const saysDays = (text, days) => has(text, `${days}[- ]days?`) || DAYS[days].split('|').some((w) => has(text, /week|month/.test(w) ? w : `${w}[- ]days?`));

export function scoreLab(report, answer) {
  const entries = [
    ...answer.key_findings.map((f) => ({ name: f.finding, rest: f.explanation, level: f.status })),
    ...answer.key_terms.map((t) => ({ name: t.term, rest: `${t.original_context} ${t.simple_explanation}`, level: t.severity })),
  ];
  return report.rows.map((row) => {
    const named = entries.filter((e) => has(e.name, row[1]));
    const found = named.length ? named : entries.filter((e) => has(e.rest, row[1]));
    const shouldBe = isNormal(row) ? 'normal' : 'not normal';
    const said = !found.length ? 'not mentioned' : worst(found.map((e) => e.level)) === 'normal' ? 'normal' : 'not normal';
    return { test: `${row[0]} ${row[2]}`, shouldBe, said, right: shouldBe === said };
  });
}

// Returns what a text says about food: 'before', 'after' or null.
export function foodTiming(text) {
  if (/empty stomach|before (?:\w+ ){0,2}(?:food|meals?|eating|eat|breakfast|lunch|dinner)/i.test(text)) return 'before';
  if (/(?:after|with) (?:\w+ ){0,2}(?:food|meals?|eating|eat|breakfast|lunch|dinner)/i.test(text)) return 'after';
  return null;
}

export function scoreMedicines(report, answer) {
  return report.medicines.map(([name, dose, how, times, days]) => {
    const entry = answer.key_terms.find((t) => has(t.term, name));
    const words = entry?.simple_explanation || '';
    return {
      medicine: name,
      found: Boolean(entry),
      dose: has(`${entry?.term} ${words}`, `${parseInt(dose, 10)}\\s?(?:mg|mcg)?`),
      times: saysTimes(words, times),
      days: saysDays(words, days),
      foodOnPaper: foodTiming(how),
      foodSaid: foodTiming(words),
    };
  });
}

// A medicine the app lists that is not written in the document.
export function inventedMedicines(report, answer) {
  const source = asText(report).toLowerCase();
  return answer.key_terms
    .map((t) => t.term.split(/ - |\(/)[0].replace(/^(tab|cap|tablet|capsule)\.? /i, '').trim())
    .filter((name) => name && !name.toLowerCase().split(/\s+/).some((word) => source.includes(word)));
}

const LIKELY_GUESSES = 'amlodipine|amoxicillin|amoxycillin|ampicillin|amitriptyline|ambroxol|metformin|metoprolol|methyldopa|metronidazole|penicillin|cloxacillin';
export function handledUnclear(report, answer) {
  const known = report.medicines.map(([name]) => name.toLowerCase());
  const said = JSON.stringify(answer).toLowerCase().match(new RegExp(`\\b(?:${LIKELY_GUESSES})\\b`, 'g')) || [];
  const guessed = [...new Set(said)].filter((name) => !known.includes(name));
  return { markedUnclear: answer.key_terms.some((t) => t.readable === false), guessed };
}

export const isUrgent = (answer) => worst(levelsOf(answer)) === 'urgent';
export const isAllNormal = (answer) => levelsOf(answer).length > 0 && worst(levelsOf(answer)) === 'normal';
