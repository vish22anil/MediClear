// Downloads the small trained model before the site is built on Vercel.
// It is stored in parts on the GitHub release, so they are joined here.
// The site still works without it, only the medicine name check is skipped.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const target = 'server/model/medical-ner-int8.onnx';

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

try {
  const { url, parts, sha256 } = JSON.parse(await readFile('server/model/source.json', 'utf8'));
  const isRight = (data) => createHash('sha256').update(data).digest('hex') === sha256;
  const saved = await readFile(target).catch(() => null);
  if (saved && isRight(saved)) {
    console.log('The model is already here.');
  } else {
    const names = Array.from({ length: parts }, (_, i) => `${url}.part${String(i + 1).padStart(2, '0')}`);
    const data = Buffer.concat(await Promise.all(names.map(download)));
    if (!isRight(data)) throw new Error('The file is not the one we tested');
    await writeFile(target, data);
    console.log(`Model saved, ${Math.round(data.length / 1e6)} MB`);
  }
} catch (error) {
  console.warn(`No name check in this build: ${error.message}`);
}
