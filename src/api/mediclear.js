async function post(path, body, options) {
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...options,
    });
  } catch {
    throw new Error('Could not connect. Check your internet and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error || 'Something went wrong. Please try again.');
  }
  return data;
}

export const analyzeReport = (body) => post('/api/analyze', body);

export const findNames = async (texts) =>
  (await post('/api/names', { texts }, { signal: AbortSignal.timeout(15_000) })).names;

// The saved guides also work when there is no internet.
export const askAura = async (messages, language) => {
  const { answerWithoutAi } = await import('../firstAid/findGuide.js');
  try {
    return await post('/api/chat', { messages, language }, { signal: AbortSignal.timeout(45_000) });
  } catch {
    const questions = messages.filter((m) => m.role === 'user').map((m) => m.text ?? '');
    return answerWithoutAi(questions, Boolean(messages.at(-1)?.image), language);
  }
};
