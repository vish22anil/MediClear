import { expect, it } from 'vitest';
import { asText, isNormal, reports } from '../evaluation/reports.mjs';
import { foodTiming, handledUnclear, inventedMedicines, saysDays, saysTimes, scoreLab, scoreMedicines } from '../evaluation/scoring.mjs';

const byId = (id) => reports.find((report) => report.id === id);

it('has 50 different reports', () => {
  expect(new Set(reports.map((report) => report.id)).size).toBe(50);
  expect(asText(byId('lab-13'))).toContain('HDL: 39 mg/dL (Ref: > 40)');
});

it('knows which results are normal', () => {
  const normal = (id) => byId(id).rows.map(isNormal);
  expect(normal('lab-11')).toEqual([true, false, true, false]);
  expect(normal('lab-13')).toEqual([true, false, false, false]);
  expect(normal('lab-19')).toEqual([true, true, true]);
});

it('reads how often and how long', () => {
  expect(saysTimes('Take one tablet three times a day.', 3)).toBe(true);
  expect(saysTimes('Take one in the morning and one at night.', 2)).toBe(true);
  expect(saysTimes('Take it once a day at night.', 1)).toBe(true);
  expect(saysTimes('Take it twice a day.', 1)).toBe(false);
  expect(saysTimes('This helps with fever.', 1)).toBe(false);
  expect(saysTimes('Take one pill in the morning, zero in the afternoon, and one pill at night.', 2)).toBe(true);
  expect(saysTimes('Take one pill in the morning, zero pills in the afternoon, and zero pills at night.', 1)).toBe(true);
  expect(saysDays('for one month', 30)).toBe(true);
  expect(saysDays('for 15 days', 5)).toBe(false);
});

it('reads food instructions', () => {
  expect(foodTiming('Take it after eating meals.')).toBe('after');
  expect(foodTiming('Take it on an empty stomach.')).toBe('before');
  expect(foodTiming('Take it in the morning before you eat.')).toBe('before');
  expect(foodTiming('Take it after 5 days.')).toBe(null);
});

it('finds every lab test by its own name', () => {
  for (const report of reports.filter((item) => item.rows)) {
    const answer = {
      key_findings: [],
      key_terms: report.rows.map((row) => ({ term: row[0], severity: isNormal(row) ? 'normal' : 'attention' })),
    };
    expect(scoreLab(report, answer).every((row) => row.right)).toBe(true);
  }
});

it('counts a missing or wrong result as a mistake', () => {
  const answer = {
    key_findings: [{ finding: 'Low hemoglobin', explanation: '', status: 'normal' }],
    key_terms: [{ term: 'WBC count', original_context: '', simple_explanation: '', severity: 'normal' }],
  };
  expect(scoreLab(byId('lab-02'), answer).map((row) => row.right)).toEqual([false, true, false]);
});

it('spots invented medicines and guesses', () => {
  const term = (name, readable = true) => ({ term: name, simple_explanation: 'Take it twice a day for 3 days.', readable });
  const answer = { key_findings: [], key_terms: [term('Paracetamol - 500mg (1-0-1)'), term('Amlodipine - 5mg (1-0-0)')] };
  const report = byId('unclear-01');
  expect(scoreMedicines(report, answer)[0]).toMatchObject({ found: true, dose: true, times: true, days: true });
  expect(inventedMedicines(report, answer)).toEqual(['Amlodipine']);
  expect(handledUnclear(report, answer)).toEqual({ markedUnclear: false, guessed: ['amlodipine'] });
});
