import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fixMixedWords } from '../server/mixedWords.js';

const report = (summary, more = {}) => ({
  simplified_summary: summary,
  key_terms: [{ term: 'Dolo - 650mg', original_context: 'Tab Dolo 650', simple_explanation: 'बुखार के लिए।' }],
  key_findings: [{ finding: 'Fever', explanation: 'बुखार' }],
  recommendations: ['पानी पिएं।'],
  ...more,
});
const aiSays = (answer) =>
  fetch.mockImplementation(async () =>
    Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] })
  );

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
  vi.stubEnv('GEMINI_API_KEY', 'made-up-test-key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each(['पर्cha', 'पर्acha'])('repairs %s without asking the AI again', async (word) => {
  const fixed = await fixMixedWords(report(`यह ${word} बुखार के लिए है।`), 'hi', 'Hindi');
  expect(fixed.simplified_summary).toBe('यह पर्चा बुखार के लिए है।');
  expect(fetch).not.toHaveBeenCalled();
});

it('asks for the spelling of other words and repairs them everywhere', async () => {
  aiSays([{ broken: 'एंजioplasty', fixed: 'एंजियोप्लास्टी' }]);
  const before = report('एंजioplasty के बाद', { key_findings: [{ finding: 'एंजioplasty', explanation: 'एंजioplasty हुई' }] });
  const fixed = await fixMixedWords(before, 'hi', 'Hindi');
  expect(fixed.simplified_summary).toBe('एंजियोप्लास्टी के बाद');
  expect(fixed.key_findings[0]).toEqual({ finding: 'एंजियोप्लास्टी', explanation: 'एंजियोप्लास्टी हुई' });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([
  [[{ broken: 'एंजioplasty', fixed: 'angioplasty' }]],
  [[{ broken: 'एंजioplasty', fixed: 'दवा बंद करें' }]],
  [[{ broken: 'बुखार', fixed: 'दर्द' }]],
  ['nonsense'],
])('ignores a bad repair (%#)', async (answer) => {
  aiSays(answer);
  const before = report('एंजioplasty के बाद बुखार');
  expect(await fixMixedWords(before, 'hi', 'Hindi')).toEqual(before);
});

it('keeps the report when the AI is busy or there is no time', async () => {
  fetch.mockImplementation(async () => Response.json({ error: {} }, { status: 503 }));
  const before = report('एंजioplasty के बाद');
  expect(await fixMixedWords(before, 'hi', 'Hindi')).toEqual(before);
  fetch.mockClear();
  expect(await fixMixedWords(before, 'hi', 'Hindi', false)).toEqual(before);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  ['hi', 'Dolo 650 दिन में तीन बार लें।'],
  ['te', 'Paracetamolని రోజుకు మూడుసార్లు వేసుకోండి.'],
  ['hi', 'टैबDolo रात को लें।'],
  ['en', 'Take पर्cha to the shop.'],
])('leaves normal text and medicine names alone (%s: %s)', async (language, text) => {
  const before = report(text);
  expect(await fixMixedWords(before, language, 'Any')).toEqual(before);
  expect(fetch).not.toHaveBeenCalled();
});
