import { describe, expect, it } from 'vitest';
import { normalizeSeverity, overallSeverity } from '../src/utils/severity';
import { generateRecommendations } from '../src/utils/recommendationEngine';

describe('normalizeSeverity', () => {
  it.each([
    ['normal', 'normal'],
    ['attention', 'attention'],
    ['warning', 'attention'],
    ['abnormal', 'attention'],
    ['urgent', 'urgent'],
    ['critical', 'urgent'],
    [' URGENT ', 'urgent'],
  ])('%s becomes %s', (input, expected) => {
    expect(normalizeSeverity(input)).toBe(expected);
  });

  it.each([undefined, null, '', 'something new', 'constructor'])('never calls %s normal', (input) => {
    expect(normalizeSeverity(input)).toBe('attention');
  });
});

describe('overallSeverity', () => {
  it('uses the most serious item in the report', () => {
    expect(
      overallSeverity({
        key_findings: [{ status: 'normal' }, { status: 'urgent' }],
        key_terms: [{ severity: 'attention' }],
      })
    ).toBe('urgent');
  });

  it('does not call an unreadable medicine normal', () => {
    expect(overallSeverity({ key_terms: [{ severity: 'normal', readable: false }] })).toBe('attention');
  });

  it('is normal only when every item is normal', () => {
    expect(overallSeverity({ key_findings: [{ status: 'normal' }] })).toBe('normal');
    expect(overallSeverity({ key_findings: [], key_terms: [] })).toBe('attention');
  });
});

describe('generateRecommendations', () => {
  it('puts seeing a doctor first when something is urgent', () => {
    expect(generateRecommendations([], 'urgent')[0]).toMatch(/medical help/i);
  });
});
