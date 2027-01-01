import { ApiError } from '../server/gemini.js';
import { jsonRoute } from '../server/http.js';
import { findNames, modelIsHere } from '../server/medicalNames.js';

const MAX_LINES = 60;
const MAX_TEXT = 12_000;

// Finds medicine and disease names with our own trained model.
export const POST = jsonRoute(async ({ texts }) => {
  if (!Array.isArray(texts) || !texts.length || texts.some((text) => typeof text !== 'string')) {
    throw new ApiError(400, 'Please add some text first.');
  }
  if (texts.length > MAX_LINES || texts.join('').length > MAX_TEXT) {
    throw new ApiError(413, 'That text is too long.');
  }
  if (!modelIsHere()) throw new ApiError(503, 'The name check is not set up.', 'NO_MODEL');

  const names = [];
  for (const text of texts) names.push(...(await findNames(text)));
  return { names };
});
