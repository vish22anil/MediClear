// Trains the small model that picks a first-aid guide for a question, and scores it.
// Run: node training/train-aura.mjs          (about half a minute, needs no internet)
import { readFile, writeFile } from 'node:fs/promises';
import { SIZE, features } from '../src/firstAid/features.js';

const read = async (file) =>
  (await readFile(new URL(file, import.meta.url), 'utf8')).split('\n').filter((l) => l && !l.startsWith('#')).flatMap((l) => {
    const at = l.indexOf(':');
    return l.slice(at + 1).split('|').map((q) => ({ label: l.slice(0, at), text: q.trim() })).filter((q) => q.text);
  });
const train = [...(await read('./aura-questions.txt')), ...(await read('./aura-questions-ai.txt'))];
// The final test is only read with the word "final", so it cannot guide the changes.
const test = await read(process.argv.includes('final') ? './aura-test-questions.txt' : './aura-check-questions.txt');
const labels = [...new Set(train.map((q) => q.label))];

let seed = 7;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(random() * list.length)];
const START = ['', '', '', 'please help ', 'my friend has ', 'my mother has ', 'since morning ', 'suddenly ', 'mujhe ', 'mere bete ko '];
const END = ['', '', '', ' what should i do', ' please help', ' since yesterday', ' very badly', ' kya karu', ' bahut zyada', ' jaldi batao'];
function typo(text) {
  const i = 1 + Math.floor(random() * (text.length - 2));
  return random() < 0.5 ? text.slice(0, i) + text.slice(i + 1) : text.slice(0, i) + text[i + 1] + text[i] + text.slice(i + 2);
}
const varied = train.flatMap((q) => [q, ...Array.from({ length: 3 }, () => {
  const text = pick(START) + q.text + pick(END);
  return { label: q.label, text: random() < 0.3 && text.length > 6 ? typo(text) : text };
})]);

const seen = new Float32Array(SIZE);
train.forEach((q) => features(q.text).forEach((_, k) => seen[k]++));
const idf = seen.map((n) => Math.log((train.length + 1) / (n + 1)) + 1);
const rows = varied.map((q) => ({ x: [...features(q.text, (k) => idf[k])], y: labels.indexOf(q.label) }));
const N = labels.length;
const w = new Float32Array(N * SIZE), g2 = new Float32Array(N * SIZE).fill(1e-6), bias = new Float32Array(N);
const scores = (x) => {
  const s = Float32Array.from(bias);
  for (const [k, v] of x) for (let c = 0; c < N; c++) s[c] += w[c * SIZE + k] * v;
  const top = Math.max(...s);
  let sum = 0;
  for (let c = 0; c < N; c++) sum += s[c] = Math.exp(s[c] - top);
  return s.map((v) => v / sum);
};
for (let round = 0; round < 25; round++) {
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  for (const { x, y } of rows) {
    const p = scores(x);
    for (let c = 0; c < N; c++) {
      const error = p[c] - (c === y ? 1 : 0);
      if (Math.abs(error) < 1e-4) continue;
      bias[c] -= 0.02 * error;
      for (const [k, v] of x) {
        const at = c * SIZE + k, g = error * v + 1e-5 * w[at];
        g2[at] += g * g;
        w[at] -= (0.25 * g) / Math.sqrt(g2[at]);
      }
    }
  }
}

// One byte per number keeps the file small.
const scale = Math.max(...Array.from({ length: N }, (_, c) => w.subarray(c * SIZE, (c + 1) * SIZE).reduce((m, v) => Math.max(m, Math.abs(v)), 0))) / 127;
const bytes = Int8Array.from(w, (v) => Math.round(v / scale));
const round = (list, d) => [...list].map((v) => Number(v.toFixed(d)));
await writeFile(new URL('../src/firstAid/model.js', import.meta.url), `// Made by training/train-aura.mjs. Do not edit by hand.\nexport default ${JSON.stringify({
  labels, scale: Number(scale.toPrecision(6)), bias: round(bias, 4), idf: round(idf, 2), weights: Buffer.from(bytes.buffer).toString('base64'),
})};\n`);

const { rank } = await import('../src/firstAid/findGuide.js');
const results = test.map((q) => ({ ...q, found: rank(q.text) }));
const share = (list, ok) => `${list.filter(ok).length}/${list.length} (${((100 * list.filter(ok).length) / list.length).toFixed(1)}%)`;
const aid = results.filter((r) => r.label !== 'none');
console.log('training questions', train.length, '| test questions', test.length);
console.log('right guide first     ', share(aid, (r) => r.found[0].id === r.label));
console.log('right guide in top 3  ', share(aid, (r) => r.found.slice(0, 3).some((f) => f.id === r.label)));
console.log('not first aid, noticed', share(results.filter((r) => r.label === 'none'), (r) => r.found[0].id === 'none'));
for (const limit of [0.3, 0.4, 0.5, 0.6, 0.7]) {
  const sure = aid.filter((r) => r.found[0].id !== 'none' && r.found[0].score >= limit);
  console.log(`sure at ${limit}: answers ${share(aid, (r) => sure.includes(r))}, of those right ${share(sure, (r) => r.found[0].id === r.label)}`);
}
if (process.argv.includes('wrong')) aid.filter((r) => r.found[0].id !== r.label).forEach((r) => console.log(`${r.label} -> ${r.found.slice(0, 3).map((f) => `${f.id} ${f.score.toFixed(2)}`).join(', ')} | ${r.text}`));
