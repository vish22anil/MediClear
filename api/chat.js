import { ApiError, FAST_MODEL, MAIN_MODEL, askGemini } from '../server/gemini.js';
import { jsonRoute } from '../server/http.js';
import { getAuraSystemPrompt } from '../server/auraPrompt.js';
import { guideForChat, questionsIn } from '../src/firstAid/findGuide.js';
import { answerLanguage, plainDigits } from '../src/firstAid/language.js';
import { answerWithoutAi } from '../src/firstAid/savedAnswer.js';

const MAX_MESSAGES = 12;
const MAX_LENGTH = 4_000;
// First aid cannot wait. After this the saved guide is shown instead.
const PATIENCE = 9_000;
const PATIENCE_WITH_PHOTO = 20_000;
// Here an ambulance is needed every time, so the answer must say so.
const ALWAYS_CALL = ['cpr', 'heart-attack', 'stroke', 'anaphylaxis', 'poisoning', 'snake-bite', 'drowning', 'chemical-burn', 'crisis'];
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

// Gemini wants the chat to start and end with the user and to take turns.
function toContents(messages) {
  const contents = [];
  for (const message of messages.slice(-MAX_MESSAGES)) {
    const role = message?.role === 'model' ? 'model' : 'user';
    const parts = [];
    if (typeof message?.text === 'string' && message.text.trim()) {
      parts.push({ text: message.text.slice(0, MAX_LENGTH) });
    }
    if (role === 'user' && typeof message?.image === 'string') {
      const match = message.image.match(DATA_URL);
      if (match) parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
    }
    if (parts.length === 0) continue;
    if (contents.length === 0 && role === 'model') continue;
    const last = contents.at(-1);
    if (last?.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  }
  return contents;
}

const callFirst = (guide, language) => {
  const numbers = guide.id === 'crisis' ? ['14416'] : ['112', '108'];
  if (language === 'hi') return `अभी ${numbers.join(' या ')} पर कॉल करें।`;
  if (language === 'en' || language === 'hinglish') return `Call ${numbers.join(' or ')} now.`;
  return `📞 ${numbers.join(' / ')}`;
};

export const POST = jsonRoute(async ({ messages, language: site, chosen }) => {
  const chat = Array.isArray(messages) ? messages : [];
  const contents = toContents(chat);
  if (contents.at(-1)?.role !== 'user') throw new ApiError(400, 'Please type a question first.');

  const last = chat.at(-1);
  const hasPhoto = Boolean(last?.image);
  const found = guideForChat(questionsIn(chat));
  const { guide } = found;
  const language = answerLanguage(String(last?.text ?? ''), { site, chosen });
  const system = getAuraSystemPrompt(found, language);
  try {
    // The fast model goes first here. In an emergency there is no second try.
    const { text } = await askGemini({
      system,
      contents,
      models: guide?.urgent ? [FAST_MODEL] : [FAST_MODEL, MAIN_MODEL],
      timeout: hasPhoto ? PATIENCE_WITH_PHOTO : PATIENCE,
    });
    const mustCall = ALWAYS_CALL.includes(guide?.id) && !found.followUp && !/112|108|14416/.test(plainDigits(text));
    return {
      text: mustCall ? `**${callFirst(guide, language)}**\n\n${text}` : text,
      source: guide?.source,
      guide: guide?.id,
      language,
    };
  } catch {
    return answerWithoutAi(chat.map((m) => ({ ...m, text: String(m?.text ?? '') })), { site, chosen });
  }
});
