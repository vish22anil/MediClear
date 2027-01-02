// Picks the first-aid guide that fits a question. It runs without the internet.
import model from './model.js';
import { SIZE, features, wordsOf } from './features.js';
import { guideById, guideText, guideTitle, guides } from './guides.js';
import { languageOf } from './language.js';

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

export function findGuide(text = '') {
  const plain = wordsOf(text).join(' ');
  if (!plain) return { guide: null, choices: [], firstAid: false };
  const picked = guides.find((g) => [g.title, guideTitle(g, 'hi')].some((title) => wordsOf(title).join(' ') === plain));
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

export const IN_HINDI = 'हिंदी में दिखाएँ';
// Asking for Hindi is not a new problem.
const problemsIn = (questions) => questions.filter((q) => q !== IN_HINDI);

// "What if it still hurts?" says nothing by itself, so the earlier messages are used too.
export function guideForChat(all) {
  const questions = problemsIn(all);
  const now = findGuide(questions.at(-1));
  if (now.guide || !now.firstAid) return now;
  for (const earlier of questions.slice(-5, -1).reverse()) {
    const { guide } = findGuide(earlier);
    if (guide) return { ...now, guide, followUp: true };
  }
  return now;
}

// What Aura says around a saved guide when the AI cannot be reached.
const SAY = {
  en: {
    noAi: 'The AI is busy right now, so this is from my saved first-aid guides. If this is not your problem, tell me in other words.',
    followUp: 'I cannot answer that part properly until the AI is back. If it is getting worse, or you are worried, call a doctor or 108. Here is the guide again.',
    newProblem: 'If this is a new problem, choose one below or tell me in other words.',
    photo: 'I cannot look at photos right now because the AI is busy. Tell me in words what happened and where it hurts. If it is serious, call 112 or 108.',
    unsure: 'I am not sure which problem this is, and I do not want to guess. Is it one of these? You can also tell me in other words. If it is serious, call 112 or 108.',
    other: 'I can help with first aid, such as burns, cuts, bites, fever or stomach problems. Tell me what happened. For other questions, please try again in a few minutes, as the AI is busy right now.',
  },
  hi: {
    noAi: 'AI अभी व्यस्त है, इसलिए यह जानकारी मेरी सेव की हुई फ़र्स्ट-एड गाइड से है। अगर आपकी समस्या यह नहीं है, तो दूसरे शब्दों में बताएँ।',
    followUp: 'AI के वापस आने तक मैं इस बात का सही जवाब नहीं दे सकती। हालत बिगड़ रही हो या चिंता हो, तो डॉक्टर या 108 पर कॉल करें। गाइड फिर से यहाँ है।',
    newProblem: 'अगर यह नई समस्या है, तो नीचे से चुनें या दूसरे शब्दों में बताएँ।',
    photo: 'AI अभी व्यस्त है, इसलिए मैं फ़ोटो नहीं देख सकती। शब्दों में बताएँ कि क्या हुआ और दर्द कहाँ है। गंभीर हो तो 112 या 108 पर कॉल करें।',
    unsure: 'मुझे पक्का नहीं पता कि यह कौन सी समस्या है, और मैं अंदाज़ा नहीं लगाना चाहती। क्या यह इनमें से कोई है? आप दूसरे शब्दों में भी बता सकते हैं। गंभीर हो तो 112 या 108 पर कॉल करें।',
    other: 'मैं जलने, कटने, काटने, बुखार या पेट की समस्या जैसी चीज़ों में फ़र्स्ट-एड बता सकती हूँ। बताएँ क्या हुआ। दूसरे सवालों के लिए कुछ मिनट बाद कोशिश करें, AI अभी व्यस्त है।',
  },
};

// The answer when the AI cannot be reached. It never guesses. `siteLanguage` is the one
// chosen on the website.
export function answerWithoutAi(questions, hasPhoto = false, siteLanguage = 'en') {
  const last = questions.at(-1) ?? '';
  const typed = languageOf(last);
  const language = last === IN_HINDI || typed === 'hi' || (siteLanguage === 'hi' && (typed === 'hinglish' || !last.trim())) ? 'hi' : 'en';
  const say = SAY[language];
  const { guide, choices, firstAid, followUp } = guideForChat(questions);
  // People who write Hinglish may not read English well, and some cannot read Hindi letters.
  const hindiButton = language === 'en' && typed === 'hinglish' ? [IN_HINDI] : [];
  const titles = (list) => list.map((c) => guideTitle(c, language));

  if (guide && !followUp) {
    return { text: `${guideText(guide, language)}\n\n*${say.noAi}*`, source: guide.source, choices: hindiButton };
  }
  if (guide) {
    return {
      text: `${say.followUp}\n\n${guideText(guide, language)}\n\n${say.newProblem}`,
      source: guide.source,
      choices: [...titles(choices.filter((c) => c !== guide)), ...hindiButton],
    };
  }
  if (hasPhoto) return { text: say.photo };
  if (firstAid) return { text: say.unsure, choices: titles(choices) };
  return { text: say.other };
}
