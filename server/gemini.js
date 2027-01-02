// Only server code imports this file, so the key never reaches the browser.

// The main model reads difficult documents better. The fast one answers quickly
// and takes over when the main one is busy.
export const MAIN_MODEL = 'gemini-3.8-flash';
export const FAST_MODEL = 'gemini-3.5-flash-lite';

// Vercel stops a request after 60 seconds, so both tries must fit in that.
const TIMEOUT_MS = 27_000;

export class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function askModel(model, key, body, timeout) {
  let response;
  let data;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      }
    );
    data = await response.json();
  } catch (error) {
    console.error('Gemini request failed:', model, error.name);
    throw new ApiError(504, 'The AI took too long to answer. Please try again.', 'TIMEOUT');
  }

  if (!response.ok) {
    const reason = data.error?.details?.find((item) => item.reason)?.reason;
    const code = reason || data.error?.status || `HTTP_${response.status}`;
    console.error('Gemini error:', model, response.status, code);
    if (response.status === 401 || response.status === 403 || code.startsWith('API_KEY')) {
      throw new ApiError(401, 'The AI is switched off until the site owner adds a new key.', code);
    }
    if (response.status === 429 || response.status >= 500) {
      throw new ApiError(503, 'The AI is busy right now. Please wait a minute and try again.', code);
    }
    throw new ApiError(502, 'The AI could not be reached. Please try again later.', code);
  }

  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter((part) => !part.thought)
    .map((part) => part.text || '')
    .join('')
    .trim();
  if (!text) {
    throw new ApiError(502, 'The AI gave no answer. Please try again with a clearer file.', 'EMPTY');
  }
  return text;
}

export async function askGemini({ system, contents, schema, models = [MAIN_MODEL, FAST_MODEL], timeout = TIMEOUT_MS }) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new ApiError(503, 'The AI is not set up yet. Please try again later.', 'NO_KEY');

  const body = { systemInstruction: { parts: [{ text: system }] }, contents };
  if (schema) {
    body.generationConfig = { responseMimeType: 'application/json', responseSchema: schema };
  }

  let failure;
  for (const model of models) {
    try {
      return { text: await askModel(model, key, body, timeout), model };
    } catch (error) {
      failure = error;
      // A refused key is refused for every model.
      if (error.status === 401) {
        error.status = 503;
        break;
      }
    }
  }
  throw failure;
}
