// The AI sometimes slips English letters into a word, like "पर्cha" for "पर्चा".
// This repairs only those words. Medicine names and the original text are never changed.
import { FAST_MODEL, askGemini } from './gemini.js';

const SCRIPTS = {
  hi: 'Devanagari', mr: 'Devanagari', te: 'Telugu', ta: 'Tamil', kn: 'Kannada',
  ml: 'Malayalam', bn: 'Bengali', gu: 'Gujarati', pa: 'Gurmukhi',
};

// The word the AI breaks most often. No need to ask anyone about it.
const KNOWN = { hi: [[/^पर्(?:c|a?ch)a$/i, 'पर्चा'], [/^पर्(?:c|a?ch)i$/i, 'पर्ची']] };

const ANSWER = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    required: ['broken', 'fixed'],
    properties: { broken: { type: 'STRING' }, fixed: { type: 'STRING' } },
  },
};

// Only words that start in the local script. "Dolo" with a local ending is fine as it is.
const broken = (script) =>
  new RegExp(`(?<![\\p{L}\\p{M}])\\p{Script=${script}}[\\p{L}\\p{M}]*[A-Za-z][\\p{L}\\p{M}]*`, 'gu');

const mapText = (report, change) => ({
  ...report,
  simplified_summary: change(report.simplified_summary),
  key_terms: report.key_terms.map((t) => ({ ...t, simple_explanation: change(t.simple_explanation) })),
  key_findings: report.key_findings.map((f) => ({
    ...f, finding: change(f.finding), explanation: change(f.explanation),
  })),
  recommendations: report.recommendations.map(change),
});

// Is every explanation in the local script? Sometimes the AI writes "yeh dawai" for "यह दवाई".
export function inOwnScript(report, language) {
  const script = SCRIPTS[language];
  if (!script) return true;
  const local = new RegExp(`\\p{Script=${script}}`, 'u');
  return [
    report.simplified_summary,
    ...report.key_terms.map((t) => t.simple_explanation),
    ...report.key_findings.map((f) => f.explanation),
    ...report.recommendations,
  ].every((text) => !text || local.test(text));
}

async function askSpelling(words, languageName) {
  const { text } = await askGemini({
    system: `Each ${languageName} word below has English letters mixed in by mistake. Give the same word spelled only in ${languageName} script. Do not change its meaning.`,
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(words) }] }],
    schema: ANSWER,
    models: [FAST_MODEL],
  });
  return JSON.parse(text);
}

export async function fixMixedWords(report, language, languageName, mayAsk = true) {
  const script = SCRIPTS[language];
  if (!script) return report;
  const pattern = broken(script);
  const names = report.key_terms.map((t) => `${t.term} ${t.original_context}`).join(' ').toLowerCase();

  const found = new Set();
  mapText(report, (text) => {
    if (typeof text === 'string') text.match(pattern)?.forEach((word) => found.add(word));
    return text;
  });
  // A medicine name stuck to another word stays as it is.
  const words = [...found].filter(
    (word) => !word.match(/[A-Za-z]{4,}/g)?.some((part) => names.includes(part.toLowerCase()))
  );
  if (words.length === 0) return report;

  const fixes = new Map();
  for (const word of words) {
    const known = KNOWN[language]?.find(([shape]) => shape.test(word));
    if (known) fixes.set(word, known[1]);
  }

  const unknown = words.filter((word) => !fixes.has(word));
  if (unknown.length > 0 && mayAsk) {
    const clean = new RegExp(`^[\\p{Script=${script}}\\u200c\\u200d]+$`, 'u');
    try {
      for (const { broken: word, fixed } of await askSpelling(unknown, languageName)) {
        if (unknown.includes(word) && clean.test(fixed) && fixed[0] === word[0]) fixes.set(word, fixed);
      }
    } catch {
      // The report is still useful with one odd word in it.
    }
  }
  return mapText(report, (text) =>
    typeof text === 'string' ? text.replace(pattern, (word) => fixes.get(word) ?? word) : text
  );
}
