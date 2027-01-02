import { ApiError, FAST_MODEL, MAIN_MODEL, askGemini } from '../server/gemini.js';
import { jsonRoute } from '../server/http.js';
import { fixMixedWords, inOwnScript } from '../server/mixedWords.js';
import { LANGUAGES, REPORT_SCHEMA, buildReportPrompt } from '../server/reportPrompt.js';

const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_TEXT = 50_000;
// One more question can take 27 seconds, and Vercel stops everything after 60.
const LATEST_EXTRA_QUESTION = 25_000;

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

function readAnswer(answer) {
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
  return report;
}

export const POST = jsonRoute(async (body) => {
  const started = Date.now();
  const language = Object.hasOwn(LANGUAGES, body.language) ? body.language : 'en';
  const hasTime = () => Date.now() - started < LATEST_EXTRA_QUESTION;
  const question = {
    system: buildReportPrompt(LANGUAGES[language]),
    contents: [{ role: 'user', parts: [readDocument(body)] }],
    schema: REPORT_SCHEMA,
    // Photos can have difficult handwriting. Typed text is easy, so speed comes first.
    models: body.file ? [MAIN_MODEL, FAST_MODEL] : [FAST_MODEL, MAIN_MODEL],
  };
  const { text: answer, model } = await askGemini(question);
  let report = readAnswer(answer);

  if (!inOwnScript(report, language) && hasTime()) {
    try {
      const again = readAnswer((await askGemini({ ...question, models: [model] })).text);
      if (inOwnScript(again, language)) report = again;
    } catch {
      // The first answer is still better than none.
    }
  }
  const fixed = await fixMixedWords(report, language, LANGUAGES[language], hasTime());
  return { ...fixed, language, model };
});
