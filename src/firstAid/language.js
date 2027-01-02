// The languages Aura can answer in.
export const LANGUAGES = [
  { code: 'en', name: 'English', label: 'English' },
  { code: 'hi', name: 'Hindi', label: 'हिन्दी', script: 'Devanagari' },
  { code: 'te', name: 'Telugu', label: 'తెలుగు', script: 'Telugu' },
  { code: 'ta', name: 'Tamil', label: 'தமிழ்', script: 'Tamil' },
  { code: 'kn', name: 'Kannada', label: 'ಕನ್ನಡ', script: 'Kannada' },
  { code: 'ml', name: 'Malayalam', label: 'മലയാളം', script: 'Malayalam' },
  { code: 'mr', name: 'Marathi', label: 'मराठी', script: 'Devanagari' },
  { code: 'bn', name: 'Bengali', label: 'বাংলা', script: 'Bengali' },
  { code: 'gu', name: 'Gujarati', label: 'ગુજરાતી', script: 'Gujarati' },
  { code: 'pa', name: 'Punjabi', label: 'ਪੰਜਾਬੀ', script: 'Gurmukhi' },
];
export const languageByCode = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));

export const inScriptOf = (text, code) =>
  !languageByCode[code].script || new RegExp(`\\p{Script=${languageByCode[code].script}}`, 'u').test(text);

// The AI sometimes slips letters or vowel signs of a neighbouring script into a word.
export const hasMixedScripts = (text, code) => {
  const script = languageByCode[code].script ?? 'Latin';
  return new RegExp(`[^\\P{L}\\p{Script=Latin}\\p{Script=${script}}]|[^\\P{M}\\p{Script=Inherited}\\p{Script=${script}}]`, 'u').test(text);
};

const HINGLISH = new Set(('hai hain nahi nhi gaya gayi gaye gya raha rahi rahe rha rhi mera meri mere mujhe muje liya kya kaise karu kare karein karna ' +
  'ne ko ka ki ke se mein aur ho hua hui tha thi aa lag laga lagi gir jal kaat kat dard khoon haath hath pair sar naak kaan aankh ' +
  'daant gale gala saans bukhar ulti dast khansi chot sujan jalan khujli chakkar bahut bohot kuch baar subah raat bacha bache ' +
  'bachche garam thanda pani paani dawai ilaj batao gira ghutna ungli dikkat').split(' '));

// The language a question is typed in. 'hinglish' is Hindi in English letters.
export function languageOf(text = '') {
  const own = LANGUAGES.find((l) => l.script && inScriptOf(text, l.code));
  if (own) return own.code;
  const found = new Set((text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => HINGLISH.has(word)));
  return found.size >= 2 ? 'hinglish' : 'en';
}

// `site` is the language of the website. `chosen` is the one picked under an earlier answer.
// A question typed in an Indian script is answered in that script.
export function answerLanguage(question = '', { site, chosen } = {}) {
  const typed = languageOf(question);
  if (typed === 'hi') return [chosen, site].includes('mr') ? 'mr' : 'hi';
  if (typed !== 'en' && typed !== 'hinglish') return typed;
  if (languageByCode[chosen]) return chosen;
  if (!question.trim() && languageByCode[site]) return site;
  return typed === 'hinglish' && site === 'hi' ? 'hi' : typed;
}

// Indian digits such as १०८ become 108.
export const plainDigits = (text) =>
  text.replace(/\p{Nd}/gu, (d) => (d < '\u0080' ? d : String((d.codePointAt(0) - 0x966) % 0x80)));
export const numbersIn = (text) => (plainDigits(text).match(/\d+(?:\.\d+)?/g) ?? []).sort();
