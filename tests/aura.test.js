import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as chat } from '../api/chat.js';
import { POST as translate } from '../api/translate.js';
import { LANGUAGES, answerLanguage, hasMixedScripts, inScriptOf, languageOf, numbersIn } from '../src/firstAid/language.js';
import { findGuide, guideForChat, questionsIn } from '../src/firstAid/findGuide.js';
import { answerWithoutAi, loadLanguage, writeSaved } from '../src/firstAid/savedAnswer.js';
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

const user = (text, more) => ({ role: 'user', text, ...more });
const post = async (handler, body) => {
  const response = await handler(new Request('http://localhost/api', {
    method: 'POST',
    headers: { host: 'localhost', 'x-forwarded-for': `10.8.0.${visitor++}` },
    body: JSON.stringify(body),
  }));
  return { status: response.status, ...(await response.json()) };
};

describe.each(LANGUAGES.slice(1))('the guides in $name', ({ code }) => {
  it('say the same as the English ones', async () => {
    const { say, guides: all } = await loadLanguage(code);
    const english = (await loadLanguage('en')).say;
    expect(Object.keys(say).sort()).toEqual(Object.keys(english).sort());
    for (const key of Object.keys(english)) expect(numbersIn(String(say[key]))).toEqual(numbersIn(String(english[key])));
    expect(Object.keys(all).sort()).toEqual(guides.map((g) => g.id).sort());
    for (const g of guides) {
      const [title, ...parts] = all[g.id];
      expect(inScriptOf(title, code)).toBe(true);
      [g.steps, g.avoid, g.help].forEach((lines, i) => {
        expect(parts[i], g.id).toHaveLength(lines.length);
        lines.forEach((line, j) => {
          expect(numbersIn(parts[i][j]), `${g.id}: ${line}`).toEqual(numbersIn(line));
          expect(inScriptOf(parts[i][j], code)).toBe(true);
          expect(hasMixedScripts(parts[i][j], code), parts[i][j]).toBe(false);
        });
      });
    }
  });
});

describe('choosing the language', () => {
  it.each([
    ['my nose is bleeding', {}, 'en'],
    ['my nose is bleeding', { site: 'hi' }, 'en'],
    ['my nose is bleeding', { chosen: 'te' }, 'te'],
    ['naak se khoon aa raha hai', {}, 'hinglish'],
    ['naak se khoon aa raha hai', { site: 'hi' }, 'hi'],
    ['naak se khoon aa raha hai', { chosen: 'ta' }, 'ta'],
    ['मेरी नाक से खून आ रहा है', { chosen: 'en' }, 'hi'],
    ['नाकातून रक्त येत आहे', { site: 'mr' }, 'mr'],
    ['నా ముక్కు నుండి రక్తం వస్తోంది', {}, 'te'],
    ['', { site: 'bn' }, 'bn'],
    ['my nose is bleeding', { chosen: 'xx' }, 'en'],
  ])('%s %o', (text, languages, code) => expect(answerLanguage(text, languages)).toBe(code));

  it('reads Indian digits', () => expect(numbersIn('१०८ या ११२, ౨౦ నిమిషాలు, ২০, ૫')).toEqual(['108', '112', '20', '20', '5']));

  it('tells the AI the chosen language', async () => {
    aiSays('108');
    const { language } = await post(chat, { messages: [user('my nose is bleeding')], chosen: 'te' });
    expect(language).toBe('te');
    expect(JSON.parse(fetch.mock.calls[0][1].body).systemInstruction.parts[0].text).toContain('in simple Telugu');
  });
  it('answers a Hindi question in Hindi when the AI is busy', async () => {
    aiIsBusy();
    const { text } = await ask('मेरी नाक से खून आ रहा है');
    expect(text).toContain('आगे की ओर झुकें');
    expect(text).not.toMatch(/Do this now|The AI is busy/);
  });
  it('turns a saved answer into another language without the AI', async () => {
    const { saved } = await answerWithoutAi([user('naak se khoon aa raha hai')]);
    expect(saved).toEqual({ kind: 'guide', guide: 'nosebleed' });
    expect((await writeSaved(saved, 'hi')).text).toContain('आगे की ओर झुकें');
    expect(inScriptOf((await writeSaved(saved, 'te')).text, 'te')).toBe(true);
  });
  it('does not guess from a script it never learned', async () => {
    aiIsBusy();
    const answer = await ask('నా ముక్కు నుండి రక్తం వస్తోంది');
    expect(answer.saved).toEqual({ kind: 'script' });
    expect(answer.language).toBe('te');
  });
  it('understands a tapped topic in any language', async () => {
    expect(guideForChat(questionsIn([user('ముక్కు', { topic: 'nosebleed' })])).guide.id).toBe('nosebleed');
    expect(questionsIn([user('hi', { topic: 'constructor' })])).toEqual(['hi']);
  });
  it('gives the topics in Hindi too', async () => {
    const { topics } = await writeSaved({ kind: 'unsure', topics: ['burn', 'fever'] }, 'hi');
    expect(topics.map((t) => t.title)).toEqual(['आग, भाप या गर्म तेल से जलना', 'बुखार']);
  });
  it('puts the emergency number in Hindi', async () => {
    aiSays('शांत रहें।');
    expect((await ask('साँप ने काट लिया')).text).toMatch(/^\*\*अभी 112 या 108 पर कॉल करें/);
  });
});

describe('translating an answer', () => {
  it('gives the translation back', async () => {
    aiSays('20 నిమిషాలు నీటి కింద ఉంచండి.');
    expect((await post(translate, { text: 'Hold it under water for 20 minutes.', to: 'te' })).text).toContain('20 నిమిషాలు');
  });
  it('throws away a translation with a changed number', async () => {
    aiSays('2 నిమిషాలు నీటి కింద ఉంచండి.');
    expect((await post(translate, { text: 'Hold it under water for 20 minutes.', to: 'te' })).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it('throws away an answer that is still in English', async () => {
    aiSays('Hold it under water for 20 minutes.');
    expect((await post(translate, { text: 'Hold it under water for 20 minutes.', to: 'te' })).status).toBe(503);
  });
  it('throws away a word with letters of two scripts', async () => {
    aiSays('20 నిమిషాలు ఊహಿಸಲు');
    expect((await post(translate, { text: 'Hold it for 20 minutes.', to: 'te' })).status).toBe(503);
  });
  it('needs a text and a known language', async () => {
    for (const body of [{}, { text: 'a', to: 'xx' }, { text: 'a', to: 'constructor' }, { text: '', to: 'hi' }]) {
      expect((await post(translate, body)).status).toBe(400);
    }
    expect((await post(translate, { text: 'a'.repeat(6000), to: 'hi' })).status).toBe(413);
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
  it('asks instead of guessing when it is not sure', async () => {
    const answer = await answerWithoutAi([user('it hurts a lot')]);
    expect(answer.text).toContain('not sure');
    expect(answer.topics).toHaveLength(3);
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
