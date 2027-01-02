import { ApiError, FAST_MODEL, MAIN_MODEL, askGemini } from '../server/gemini.js';
import { jsonRoute } from '../server/http.js';
import { getAuraSystemPrompt } from '../server/auraPrompt.js';
import { answerWithoutAi, guideForChat } from '../src/firstAid/findGuide.js';
import { languageOf } from '../src/firstAid/language.js';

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

export const POST = jsonRoute(async ({ messages, language }) => {
  const chat = Array.isArray(messages) ? messages : [];
  const contents = toContents(chat);
  if (contents.at(-1)?.role !== 'user') throw new ApiError(400, 'Please type a question first.');

  const questions = chat.filter((m) => m?.role !== 'model').map((m) => String(m?.text ?? '').slice(0, MAX_LENGTH));
  const hasPhoto = Boolean(chat.at(-1)?.image);
  const found = guideForChat(questions);
  const system = getAuraSystemPrompt(found, questions.at(-1));
  try {
    // The fast model goes first here. In an emergency there is no second try.
    const { text } = await askGemini({
      system,
      contents,
      models: found.guide?.urgent ? [FAST_MODEL] : [FAST_MODEL, MAIN_MODEL],
      timeout: hasPhoto ? PATIENCE_WITH_PHOTO : PATIENCE,
    });
    const number = found.guide?.id === 'crisis' ? '14416' : '112 or 108';
    const call = languageOf(questions.at(-1)) === 'hi' ? `अभी ${number.replace('or', 'या')} पर कॉल करें।` : `Call ${number} now.`;
    const mustCall = ALWAYS_CALL.includes(found.guide?.id) && !found.followUp && !/112|108|14416|११२|१०८|१४४१६/.test(text);
    return { text: mustCall ? `**${call}**\n\n${text}` : text, source: found.guide?.source };
  } catch {
    return answerWithoutAi(questions, hasPhoto, language);
  }
});
