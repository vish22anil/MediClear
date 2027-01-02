import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as analyze } from '../api/analyze.js';
import { POST as chat } from '../api/chat.js';

let visitor = 0;
const REPORT = {
  report_type: 'lab_results',
  simplified_summary: 'Your blood is a little low in iron.',
  key_terms: [],
  key_findings: [{ finding: 'Low haemoglobin', explanation: 'Less oxygen', status: 'attention' }],
  recommendations: ['See your doctor.'],
};

const PHOTO = { file: { mimeType: 'image/jpeg', data: 'AAAA' } };

const send = (handler, body, headers = {}) =>
  handler(
    new Request('http://localhost/api', {
      method: 'POST',
      headers: { host: 'localhost', 'x-forwarded-for': `10.0.0.${visitor}`, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );

const geminiSays = (text, status = 200) =>
  fetch.mockImplementation(async () =>
    Response.json({ candidates: [{ content: { parts: [{ text }] } }] }, { status })
  );

const sentToGemini = () => JSON.parse(fetch.mock.calls.at(-1)[1].body);

beforeEach(() => {
  visitor += 1;
  vi.stubGlobal('fetch', vi.fn());
  vi.stubEnv('GEMINI_API_KEY', 'made-up-test-key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('analyze', () => {
  it('returns the explained report in the chosen language', async () => {
    geminiSays(JSON.stringify(REPORT));
    const response = await send(analyze, { text: 'Hb 9.1 g/dL', language: 'hi' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...REPORT, language: 'hi', model: 'gemini-3.5-flash-lite' });
    expect(sentToGemini().systemInstruction.parts[0].text).toContain('Hindi');
  });

  it('repairs a Hindi word with English letters in it', async () => {
    geminiSays(JSON.stringify({
      ...REPORT,
      simplified_summary: 'यह पर्cha बुखार के लिए है।',
      key_findings: [{ finding: 'Fever', explanation: 'बुखार है।', status: 'attention' }],
      recommendations: ['पानी पिएं।'],
    }));
    const response = await send(analyze, { text: 'Tab Dolo 650', language: 'hi' });
    expect((await response.json()).simplified_summary).toBe('यह पर्चा बुखार के लिए है।');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  describe('when the AI writes Hindi in English letters', () => {
    const hindi = (summary) => ({
      ...REPORT,
      simplified_summary: summary,
      key_findings: [{ finding: 'Fever', explanation: 'बुखार है।', status: 'attention' }],
      recommendations: ['पानी पिएं।'],
    });
    const reply = (report) => async () =>
      Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(report) }] } }] });
    const ask = async () => (await send(analyze, { text: 'Tab Dolo 650', language: 'hi' })).json();

    it('asks once more and uses the proper answer', async () => {
      fetch.mockImplementationOnce(reply(hindi('yeh bukhar ka parcha hai')));
      fetch.mockImplementationOnce(reply(hindi('यह बुखार का पर्चा है।')));
      expect((await ask()).simplified_summary).toBe('यह बुखार का पर्चा है।');
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('keeps the first answer when the second try fails', async () => {
      fetch.mockImplementationOnce(reply(hindi('yeh bukhar ka parcha hai')));
      fetch.mockImplementationOnce(async () => Response.json({ error: {} }, { status: 503 }));
      expect((await ask()).simplified_summary).toBe('yeh bukhar ka parcha hai');
    });

    it('asks only once when the first answer is good', async () => {
      fetch.mockImplementation(reply(hindi('यह बुखार का पर्चा है।')));
      await ask();
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });

  it('sends the key in a header, never in the address or the reply', async () => {
    geminiSays(JSON.stringify(REPORT));
    const response = await send(analyze, { text: 'Hb 9.1' });
    expect(fetch.mock.calls[0][0]).not.toContain('made-up-test-key');
    expect(await response.text()).not.toContain('made-up-test-key');
  });

  it.each([
    [{}, 400],
    [{ text: '   ' }, 400],
    [{ text: 'a'.repeat(50_001) }, 413],
    [{ file: { mimeType: 'application/zip', data: 'AAAA' } }, 400],
    ['not json', 400],
  ])('refuses a bad request (%#)', async (body, status) => {
    expect((await send(analyze, body)).status).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tells the AI to flag what it cannot read', async () => {
    geminiSays(JSON.stringify(REPORT));
    await send(analyze, { file: { mimeType: 'image/jpeg', data: 'AAAA' } });
    const sent = sentToGemini();
    expect(sent.systemInstruction.parts[0].text).toMatch(/never guess a medicine/i);
    expect(sent.generationConfig.responseSchema.properties.key_terms.items.required).toContain('readable');
  });

  it.each(['not json', '{"simplified_summary":"Hi"}', 'null'])('explains a broken AI answer', async (text) => {
    geminiSays(text);
    const response = await send(analyze, { text: 'Hb 9.1' });
    expect(response.status).toBe(502);
    expect((await response.json()).error).toMatch(/try again/i);
  });

  it('says the AI is busy when the quota is used up', async () => {
    geminiSays('', 429);
    const response = await send(analyze, { text: 'Hb 9.1' });
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatch(/busy/);
  });

  it('uses the fast model when the main one is busy', async () => {
    geminiSays(JSON.stringify(REPORT));
    fetch.mockImplementationOnce(async () => Response.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 }));
    const response = await send(analyze, PHOTO);
    expect(response.status).toBe(200);
    expect((await response.json()).model).toBe('gemini-3.5-flash-lite');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('uses the fast model when the main one is too slow', async () => {
    geminiSays(JSON.stringify(REPORT));
    fetch.mockRejectedValueOnce(new DOMException('slow', 'TimeoutError'));
    expect((await (await send(analyze, PHOTO)).json()).model).toBe('gemini-3.5-flash-lite');
  });

  it('sends typed text to the fast model first', async () => {
    geminiSays(JSON.stringify(REPORT));
    await send(analyze, { text: 'Hb 9.1' });
    expect(fetch.mock.calls[0][0]).toContain('gemini-3.5-flash-lite');
    await send(analyze, PHOTO);
    expect(fetch.mock.calls[1][0]).toContain('gemini-3.8-flash');
  });

  it('says the key needs replacing when Google refuses it', async () => {
    fetch.mockImplementation(async () =>
      Response.json({ error: { status: 'PERMISSION_DENIED', message: 'private detail' } }, { status: 403 })
    );
    const response = await send(analyze, { text: 'Hb 9.1' });
    const body = await response.text();
    expect(response.status).toBe(503);
    expect(body).toContain('PERMISSION_DENIED');
    expect(body).not.toContain('private detail');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('says so when no key is set', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const response = await send(analyze, { text: 'Hb 9.1' });
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe('NO_KEY');
  });

  it('refuses other websites', async () => {
    const response = await send(analyze, { text: 'Hb' }, { origin: 'https://example.com' });
    expect(response.status).toBe(403);
  });

  it('slows down one visitor sending too many requests', async () => {
    geminiSays(JSON.stringify(REPORT));
    const codes = [];
    for (let i = 0; i < 13; i += 1) codes.push((await send(analyze, { text: 'Hb' })).status);
    expect(codes.slice(0, 12).every((code) => code === 200)).toBe(true);
    expect(codes[12]).toBe(429);
  });
});

describe('chat', () => {
  it('keeps turns in order and drops the greeting', async () => {
    geminiSays('Press firmly with a clean cloth.');
    const response = await send(chat, {
      messages: [
        { role: 'model', text: 'Hi' },
        { role: 'user', text: 'I cut my hand' },
        { role: 'user', text: 'It is bleeding' },
      ],
    });
    expect(await response.json()).toEqual({ text: 'Press firmly with a clean cloth.' });
    expect(sentToGemini().contents).toEqual([
      { role: 'user', parts: [{ text: 'I cut my hand' }, { text: 'It is bleeding' }] },
    ]);
  });

  it('passes a photo on', async () => {
    geminiSays('That looks like a small burn.');
    await send(chat, { messages: [{ role: 'user', text: '', image: 'data:image/jpeg;base64,AAAA' }] });
    expect(sentToGemini().contents[0].parts[0].inlineData).toEqual({ mimeType: 'image/jpeg', data: 'AAAA' });
  });

  it('needs a question', async () => {
    expect((await send(chat, { messages: [] })).status).toBe(400);
  });
});
