import { ApiError, FAST_MODEL, MAIN_MODEL, askGemini } from '../server/gemini.js';
import { jsonRoute } from '../server/http.js';
import { fixMixedWords } from '../server/mixedWords.js';
import { LANGUAGES, REPORT_SCHEMA, buildReportPrompt } from '../server/reportPrompt.js';

const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_TEXT = 50_000;
// Repairing a word can take 27 seconds, and Vercel stops everything after 60.
const TIME_LEFT_FOR_REPAIR = 25_000;

function readDocument({ text, file }) {
  if (file) {
    if (!FILE_TYPES.includes(file.mimeType) || typeof file.data !== 'string' || !file.data) {
      throw new ApiError(400, 'Please upload a PDF, JPG, PNG or WEBP file.');
    }
    return { inlineData: { mimeType: file.mimeType, data: file.data } };
  }
  if (typeof text !== 'string' || !text.trim()) {
    throw new ApiError(400, 'Please add a report first.');
  }
  if (text.length > MAX_TEXT) throw new ApiError(413, 'That text is too long.');
  return { text };
}

export const POST = jsonRoute(async (body) => {
  const started = Date.now();
  const language = Object.hasOwn(LANGUAGES, body.language) ? body.language : 'en';
  const { text: answer, model } = await askGemini({
    system: buildReportPrompt(LANGUAGES[language]),
    contents: [{ role: 'user', parts: [readDocument(body)] }],
    schema: REPORT_SCHEMA,
    // Photos can have difficult handwriting. Typed text is easy, so speed comes first.
    models: body.file ? [MAIN_MODEL, FAST_MODEL] : [FAST_MODEL, MAIN_MODEL],
  });

  let report;
  try {
    report = JSON.parse(answer);
  } catch {
    throw new ApiError(502, 'The AI answer was incomplete. Please try again.');
  }
  if (
    typeof report?.simplified_summary !== 'string' ||
    !Array.isArray(report.key_terms) ||
    !Array.isArray(report.key_findings) ||
    !Array.isArray(report.recommendations)
  ) {
    throw new ApiError(502, 'The AI answer was incomplete. Please try again.');
  }
  const mayAsk = Date.now() - started < TIME_LEFT_FOR_REPAIR;
  const fixed = await fixMixedWords(report, language, LANGUAGES[language], mayAsk);
  return { ...fixed, language, model };
});
