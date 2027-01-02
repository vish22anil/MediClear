// The answers Aura gives from the saved guides, in any of its languages.
import { guideForChat, questionsIn } from './findGuide.js';
import { guideById, guides, writeGuide } from './guides.js';
import { answerLanguage } from './language.js';

const english = {
  say: {
    headings: ['Do this now', 'Avoid', 'Get medical help if'],
    noAi: 'The AI is busy right now, so this is from my saved first-aid guides. If this is not your problem, tell me in other words.',
    followUp: 'I cannot answer that part properly until the AI is back. If it is getting worse, or you are worried, call a doctor or 108. Here is the guide again.',
    newProblem: 'If this is a new problem, choose one below or tell me in other words.',
    photo: 'I cannot look at photos right now because the AI is busy. Tell me in words what happened and where it hurts. If it is serious, call 112 or 108.',
    unsure: 'I am not sure which problem this is, and I do not want to guess. Is it one of these? You can also tell me in other words. If it is serious, call 112 or 108.',
    other: 'I can help with first aid, such as burns, cuts, bites, fever or stomach problems. Tell me what happened. For other questions, please try again in a few minutes, as the AI is busy right now.',
    script: 'The AI is busy right now, and without it I only understand English and Hindi. Please write in English or Hindi, or try again in a few minutes. If it is serious, call 112 or 108.',
  },
  guides: Object.fromEntries(guides.map((g) => [g.id, [g.title, g.steps, g.avoid, g.help]])),
};

// Each language is its own file, so the browser only loads the one that is needed.
const files = {
  hi: () => import('./languages/hi.js'),
  te: () => import('./languages/te.js'),
  ta: () => import('./languages/ta.js'),
  kn: () => import('./languages/kn.js'),
  ml: () => import('./languages/ml.js'),
  mr: () => import('./languages/mr.js'),
  bn: () => import('./languages/bn.js'),
  gu: () => import('./languages/gu.js'),
  pa: () => import('./languages/pa.js'),
};
export const loadLanguage = async (code) => (files[code] ? files[code]() : english);

// `saved` says what to show: { kind, guide, topics }. Guides and topics are ids.
export async function writeSaved(saved, code) {
  const { say, guides: all } = await loadLanguage(code);
  const guide = saved.guide && writeGuide(all[saved.guide], say.headings);
  const text = {
    guide: () => `${guide}\n\n*${say.noAi}*`,
    followUp: () => `${say.followUp}\n\n${guide}\n\n${say.newProblem}`,
  }[saved.kind]?.() ?? say[saved.kind];
  return { text, topics: (saved.topics ?? []).map((id) => ({ id, title: all[id][0] })) };
}

function choose({ guide, choices, firstAid, followUp, unread }, hasPhoto) {
  const topics = choices.filter((c) => c !== guide).map((c) => c.id);
  if (guide) return followUp ? { kind: 'followUp', guide: guide.id, topics } : { kind: 'guide', guide: guide.id };
  if (hasPhoto) return { kind: 'photo' };
  if (unread) return { kind: 'script' };
  return firstAid ? { kind: 'unsure', topics } : { kind: 'other' };
}

// The answer when the AI cannot be reached. It never guesses.
export async function answerWithoutAi(messages, languages) {
  const last = messages.at(-1);
  const saved = choose(guideForChat(questionsIn(messages)), Boolean(last?.image));
  const wanted = answerLanguage(last?.text, languages);
  const language = wanted === 'hinglish' ? 'en' : wanted;
  return { ...(await writeSaved(saved, language)), saved, language, source: guideById[saved.guide]?.source };
}
