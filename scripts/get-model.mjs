// Downloads the small trained model before the site is built on Vercel.
// The site still works without it, only the medicine name check is skipped.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const target = 'server/model/medical-ner-int8.onnx';

try {
  const { url, sha256 } = JSON.parse(await readFile('server/model/source.json', 'utf8'));
  const isRight = (data) => createHash('sha256').update(data).digest('hex') === sha256;
  const saved = await readFile(target).catch(() => null);
  if (saved && isRight(saved)) {
    console.log('The model is already here.');
  } else {
    const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`The download answered ${response.status}`);
    const data = Buffer.from(await response.arrayBuffer());
    if (!isRight(data)) throw new Error('The file is not the one we tested');
    await writeFile(target, data);
    console.log(`Model saved, ${Math.round(data.length / 1e6)} MB`);
  }
} catch (error) {
  console.warn(`No name check in this build: ${error.message}`);
}
