import { ApiError, FAST_MODEL, MAIN_MODEL, askGemini } from '../server/gemini.js';
import { jsonRoute } from '../server/http.js';
import { getAuraSystemPrompt } from '../server/auraPrompt.js';

const MAX_MESSAGES = 12;
const MAX_LENGTH = 4_000;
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

export const POST = jsonRoute(async ({ messages }) => {
  const contents = toContents(Array.isArray(messages) ? messages : []);
  if (contents.at(-1)?.role !== 'user') throw new ApiError(400, 'Please type a question first.');
  // First aid should not wait, so the fast model goes first here.
  const { text } = await askGemini({
    system: getAuraSystemPrompt(),
    contents,
    models: [FAST_MODEL, MAIN_MODEL],
  });
  return { text };
});
