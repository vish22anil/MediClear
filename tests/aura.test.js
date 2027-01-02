import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as chat } from '../api/chat.js';
import { hindi } from '../src/firstAid/guides.hi.js';
import { languageOf } from '../src/firstAid/language.js';
import { IN_HINDI, answerWithoutAi, findGuide, guideForChat } from '../src/firstAid/findGuide.js';
import { guideText, guides } from '../src/firstAid/guides.js';

let visitor = 0;
const ask = async (...messages) => {
  const response = await chat(new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { host: 'localhost', 'x-forwarded-for': `10.7.0.${visitor++}` },
    body: JSON.stringify({ messages: messages.map((m) => (typeof m === 'string' ? { role: 'user', text: m } : m)) }),
  }));
  return { status: response.status, ...(await response.json()) };
};
const aiSays = (text) => fetch.mockImplementation(async () => Response.json({ candidates: [{ content: { parts: [{ text }] } }] }));
const aiIsBusy = () => fetch.mockImplementation(async () => Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 429 }));

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
  vi.stubEnv('GEMINI_API_KEY', 'made-up-test-key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('first-aid guides', () => {
  it.each(guides.map((g) => [g.id, g]))('%s is complete', (_, g) => {
    expect(g.steps.length).toBeGreaterThan(2);
    expect(g.avoid.length).toBeGreaterThan(0);
    expect(g.help.length).toBeGreaterThan(0);
    expect(g.source).toMatch(/^https:\/\//);
    expect(findGuide(g.title).guide).toBe(g);
    if (g.urgent) expect(guideText(g)).toMatch(/112|108/);
  });
});

describe('Hindi guides', () => {
  const numbers = (s) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort();
  it.each(guides.map((g) => [g.id, g]))('%s says the same in Hindi', (id, g) => {
    const [title, ...parts] = hindi[id];
    [g.steps, g.avoid, g.help].forEach((english, i) => {
      expect(parts[i]).toHaveLength(english.length);
      english.forEach((line, j) => expect(numbers(parts[i][j])).toEqual(numbers(line)));
    });
    expect(findGuide(title).guide).toBe(g);
  });
  it('has no extra guides', () => expect(Object.keys(hindi)).toHaveLength(guides.length));

  it('answers a Hindi question in Hindi when the AI is busy', async () => {
    aiIsBusy();
    const { text } = await ask('मेरी नाक से खून आ रहा है');
    expect(text).toContain('आगे की ओर झुकें');
    expect(text).not.toMatch(/Do this now|The AI is busy/);
  });
  it('offers Hindi for a Hinglish question, and then shows it', () => {
    const first = answerWithoutAi(['naak se khoon aa raha hai']);
    expect(first.text).toContain('lean forward');
    expect(first.choices).toEqual([IN_HINDI]);
    const second = answerWithoutAi(['naak se khoon aa raha hai', IN_HINDI]);
    expect(second.text).toContain('आगे की ओर झुकें');
    expect(second.text).not.toContain('AI के वापस आने तक');
  });
  it('uses the language of the website for Hinglish', () => {
    expect(answerWithoutAi(['naak se khoon aa raha hai'], false, 'hi').text).toContain('आगे की ओर झुकें');
    expect(answerWithoutAi(['my nose is bleeding'], false, 'hi').text).toContain('lean forward');
  });
  it('gives the choices in Hindi too', () => {
    const answer = answerWithoutAi(['बहुत तकलीफ है']);
    expect(answer.choices.every((c) => languageOf(c) === 'hi')).toBe(true);
  });
  it('puts the emergency number in Hindi', async () => {
    aiSays('शांत रहें।');
    expect((await ask('साँप ने काट लिया')).text).toMatch(/^\*\*अभी 112 या 108 पर कॉल करें/);
  });
});

describe('finding the guide', () => {
  it.each([
    ['I burned my hand on a hot pan', 'burn'],
    ['haath jal gaya garam tel se', 'burn'],
    ['मेरे पेट में दर्द हो रहा है', 'stomach-pain'],
    ['मेरे दाँत में दर्द है', 'toothache'],
    ['मेरे दांत में दर्द है', 'toothache'],
    ['dog bit me', 'dog-bite'],
    ['saanp ne kaat liya', 'snake-bite'],
    ['my nose is bleeding', 'nosebleed'],
    ['hichki band nahi ho rahi', 'hiccups'],
    ['my father has chest pain and is sweating', 'heart-attack'],
    ['he is not breathing', 'cpr'],
    ['वह गिर गए, न ही उनकी सांस चल रही है', 'cpr'],
    ['i want to kill myself', 'crisis'],
    ['main marna chahta hu', 'crisis'],
  ])('%s', (text, id) => expect(findGuide(text).guide?.id).toBe(id));

  it('does not force a guide on other questions', () => {
    for (const text of ['hello', 'who won the cricket match', '', '???']) expect(findGuide(text).guide).toBeNull();
  });
  it('remembers the problem for a follow-up question', () => {
    const found = guideForChat(['I burned my hand on a hot pan', 'how many minutes?']);
    expect(found.guide.id).toBe('burn');
    expect(found.followUp).toBe(true);
  });
  it('moves on when the problem changes', () => {
    expect(guideForChat(['I burned my hand on a hot pan', 'now my nose is bleeding']).guide.id).toBe('nosebleed');
  });
});

describe('Aura', () => {
  it('gives the AI the right guide and the source to the person', async () => {
    aiSays('Hold it under cool water.');
    const answer = await ask('I burned my hand on a hot pan');
    const sent = JSON.parse(fetch.mock.calls[0][1].body).systemInstruction.parts[0].text;
    expect(sent).toContain('cool running water for 20 minutes');
    expect(answer.source).toContain('burns-and-scalds');
  });
  it('gives real steps when the AI is busy', async () => {
    aiIsBusy();
    const burn = await ask('I burned my hand on a hot pan');
    const nose = await ask('my nose is bleeding');
    expect(burn.status).toBe(200);
    expect(burn.text).toContain('20 minutes');
    expect(nose.text).toContain('lean forward');
  });
  it('notices the language', () => {
    expect(languageOf('saanp ne kaat liya pair me')).toBe('hinglish');
    expect(languageOf('haath jal gaya garam tel se')).toBe('hinglish');
    expect(languageOf('my sugar is low and i feel hot')).toBe('en');
    expect(languageOf('मुझे बुखार है')).toBe('hi');
    expect(languageOf('a dog bit me on my leg')).toBe('en');
  });
  it('asks instead of guessing when it is not sure', () => {
    const answer = answerWithoutAi(['it hurts a lot']);
    expect(answer.text).toContain('not sure');
    expect(answer.choices).toHaveLength(3);
  });
  it('always shows an emergency number in an emergency', async () => {
    aiSays('Keep still.');
    expect((await ask('saanp ne kaat liya')).text).toMatch(/^\*\*Call 112 or 108 now/);
    expect((await ask('i want to kill myself')).text).toContain('14416');
  });
  it('does not shout for an ambulance for a small cut', async () => {
    aiSays('Press on it with a clean cloth.');
    expect((await ask('I cut my hand', 'It is bleeding')).text).toBe('Press on it with a clean cloth.');
  });
  it('is honest about photos when the AI is busy', async () => {
    aiIsBusy();
    expect((await ask({ role: 'user', text: '', image: 'data:image/jpeg;base64,AAAA' })).text).toContain('cannot look at photos');
  });
});
