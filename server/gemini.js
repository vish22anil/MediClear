// Only server code imports this file, so the key never reaches the browser.

const DEFAULT_MODEL = 'gemini-3.8-flash';
const TIMEOUT_MS = 55_000;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function askGemini({ system, contents, schema }) {
  // VITE_GEMINI_API_KEY is the old name. It still works here so the site keeps
  // running until the key is replaced.
  const key = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!key) throw new ApiError(503, 'The AI is not set up yet. Please try again later.');

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const body = { systemInstruction: { parts: [{ text: system }] }, contents };
  if (schema) {
    body.generationConfig = { responseMimeType: 'application/json', responseSchema: schema };
  }

  let response;
  let data;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    data = await response.json();
  } catch (error) {
    console.error('Gemini request failed:', error.name);
    throw new ApiError(504, 'The AI took too long to answer. Please try again.');
  }

  if (!response.ok) {
    console.error('Gemini error:', response.status, data.error?.status);
    if (response.status === 429 || response.status === 503) {
      throw new ApiError(503, 'The AI is busy right now. Please wait a minute and try again.');
    }
    throw new ApiError(502, 'The AI could not be reached. Please try again later.');
  }

  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter((part) => !part.thought)
    .map((part) => part.text || '')
    .join('')
    .trim();
  if (!text) throw new ApiError(502, 'The AI gave no answer. Please try again with a clearer file.');
  return text;
}
