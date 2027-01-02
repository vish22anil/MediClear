// Picks the first-aid guide that fits a question. It runs without the internet.
import model from './model.js';
import { SIZE, features, wordsOf } from './features.js';
import { guideById, guides } from './guides.js';

const SURE = 0.6;
const bytes = Int8Array.from(atob(model.weights), (c) => c.charCodeAt(0));

// Every guide with its score, best first. All scores together make 1.
export function rank(text) {
  const x = features(text, (k) => model.idf[k]);
  const raw = model.labels.map((id, c) => {
    let score = model.bias[c];
    for (const [k, v] of x) score += bytes[c * SIZE + k] * model.scale * v;
    return { id, score };
  });
  const top = Math.max(...raw.map((r) => r.score));
  const sum = raw.reduce((total, r) => total + Math.exp(r.score - top), 0);
  return raw.map((r) => ({ id: r.id, score: Math.exp(r.score - top) / sum })).sort((a, b) => b.score - a.score);
}

// These must never depend on a score.
const CRISIS = /suicid|kill (?:my|him|her)self|want to die|end my life|self.?harm|khud ?kushi|aatma?hatya|marna chaht|jeena nahi|आत्महत्या|खुदकुशी|मरना चाहत|जीना नहीं/i;
const NO_BREATH = /\b(?:not|isn'?t|stopped) breathing\b|no pulse|unconscious|not responding|unresponsive|saa?ns? nahi (?:le raha|le rahi|chal)|सा[ंँ]स (?:नहीं (?:ले रह|चल)|बंद|रुक ग)|न ही .{0,8}सा[ंँ]स चल/i;

const OTHER_SCRIPT = /[^\P{L}\p{Script=Latin}\p{Script=Devanagari}]/u;

export function findGuide(text = '') {
  const plain = wordsOf(text).join(' ');
  if (!plain) return { guide: null, choices: [], firstAid: false };
  // The model only learned English, Hinglish and Hindi. In other scripts it would just guess.
  if (OTHER_SCRIPT.test(text)) return { guide: null, choices: [], firstAid: true, unread: true };
  const picked = guides.find((g) => wordsOf(g.title).join(' ') === plain);
  if (picked) return { guide: picked, choices: [], firstAid: true };
  if (CRISIS.test(text)) return { guide: guideById.crisis, choices: [], firstAid: true };

  const found = rank(text);
  const best = guideById[found[0].id];
  const sure = found[0].score >= SURE;
  if (NO_BREATH.test(text) && !(sure && best?.urgent)) return { guide: guideById.cpr, choices: [], firstAid: true };
  if (sure && best) return { guide: best, choices: [], firstAid: true };
  if (sure) return { guide: null, choices: [], firstAid: false };
  return { guide: null, choices: found.filter((f) => f.id !== 'none').slice(0, 3).map((f) => guideById[f.id]), firstAid: true };
}

// "What if it still hurts?" says nothing by itself, so the earlier messages are used too.
export function guideForChat(questions) {
  const now = findGuide(questions.at(-1));
  if (now.guide || !now.firstAid || now.unread) return now;
  for (const earlier of questions.slice(-5, -1).reverse()) {
    const { guide } = findGuide(earlier);
    if (guide) return { ...now, guide, followUp: true };
  }
  return now;
}

// A tapped topic is sent with its id, because its name can be in any language.
export const questionsIn = (messages) =>
  messages.filter((m) => m?.role !== 'model').map((m) => guideById[m?.topic]?.title ?? String(m?.text ?? '').slice(0, 4_000));
