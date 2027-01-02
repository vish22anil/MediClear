// Turns a question into numbers. Training and the website must use exactly the same steps.
export const SIZE = 4096;

const STOP = new Set(('a an the is are was am be to of and or in on at my me i it this that for with after from so do does ' +
  'what how should can now please help someone something very he she his her him they we you your has have had get got ' +
  'hai he ho gaya gayi gaye raha rahi rahe mera meri mere mujhe ko ka ki ke se aur kya kare karu hua hui tha thi ' +
  'है हो गया गई रहा रही रहे मेरा मेरी मेरे मुझे को का की के से और क्या में').split(' '));

// Hindi words are often spelt two ways, such as दाँत and दांत, or ज़ and ज. Both become the same.
const oneSpelling = (text) => text.normalize('NFC').replace(/\u0901/g, '\u0902').replace(/\u093c/g, '');

export const wordsOf = (text) =>
  oneSpelling(text).toLowerCase().replace(/(\p{L})\1{2,}/gu, '$1$1').match(/[\p{L}\p{M}]+|\d+/gu) ?? [];

function slot(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  return (h >>> 0) % SIZE;
}

// Returns Map(slot -> value) with length 1. Parts of words help with spelling mistakes.
export function features(text, weightOf) {
  const words = wordsOf(text);
  const useful = words.filter((w) => !STOP.has(w));
  const counts = new Map();
  const add = (name, by) => counts.set(slot(name), (counts.get(slot(name)) ?? 0) + by);
  useful.forEach((w, i) => {
    add(`w:${w}`, 1);
    if (i) add(`b:${useful[i - 1]} ${w}`, 0.7);
    const padded = `<${w}>`;
    for (const n of [3, 4]) for (let j = 0; j + n <= padded.length; j++) add(`c:${padded.slice(j, j + n)}`, 0.35);
  });
  let length = 0;
  for (const [k, v] of counts) {
    const value = weightOf ? v * weightOf(k) : v;
    counts.set(k, value);
    length += value * value;
  }
  length = Math.sqrt(length) || 1;
  for (const [k, v] of counts) counts.set(k, v / length);
  return counts;
}
