import { ApiError } from './gemini.js';

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const MAX_BODY = 4_400_000; // Vercel stops at 4.5 MB
const visits = new Map();

// A light brake on repeated clicks. Each server copy counts on its own, so the
// quota set in Google AI Studio is still the real limit.
function checkRate(request) {
  const visitor = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const now = Date.now();
  for (const [key, entry] of visits) {
    if (now - entry.start > WINDOW_MS) visits.delete(key);
  }
  const entry = visits.get(visitor) || { start: now, count: 0 };
  entry.count += 1;
  visits.set(visitor, entry);
  if (entry.count > MAX_PER_WINDOW) {
    throw new ApiError(429, 'Too many requests. Please wait a minute and try again.');
  }
}

function checkOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw new ApiError(403, 'This request is not allowed.');
  }
}

export function jsonRoute(handler) {
  return async function POST(request) {
    try {
      checkOrigin(request);
      checkRate(request);
      const raw = await request.text();
      if (raw.length > MAX_BODY) throw new ApiError(413, 'That file is too large.');
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        throw new ApiError(400, 'The request could not be read.');
      }
      return Response.json(await handler(body || {}));
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json({ error: error.message, code: error.code }, { status: error.status });
      }
      console.error(error);
      return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
  };
}
