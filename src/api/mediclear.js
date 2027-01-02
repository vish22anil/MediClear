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
export const askAura = async (messages, { site, chosen }) => {
  try {
    return await post('/api/chat', { messages, language: site, chosen }, { signal: AbortSignal.timeout(45_000) });
  } catch {
    const { answerWithoutAi } = await import('../firstAid/savedAnswer.js');
    return answerWithoutAi(messages, { site, chosen });
  }
};

// The same answer in another language. Saved guides are ready in every language.
export const readIn = async (message, code) => {
  const { writeSaved } = await import('../firstAid/savedAnswer.js');
  if (message.saved) return writeSaved(message.saved, code);
  try {
    return await post('/api/translate', { text: message.text, to: code }, { signal: AbortSignal.timeout(30_000) });
  } catch (error) {
    if (!message.guide) throw error;
    return writeSaved({ kind: 'guide', guide: message.guide }, code);
  }
};
