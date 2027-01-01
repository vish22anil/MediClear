// Runs our own trained model (see the training folder) to find medicine and
// disease names. This follows pipelines/inference_wrapper.py step by step.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const FOLDER = path.join(process.cwd(), 'server', 'model');
const MODEL_FILE = path.join(FOLDER, 'medical-ner-int8.onnx');
const TOKENIZER_FILE = path.join(FOLDER, 'tokenizer.json');

const LABELS = ['O', 'B-Chemical', 'B-Disease', 'I-Disease', 'I-Chemical'];
const KINDS = { Chemical: 'medicine', Disease: 'disease' };
const MAX_PIECES = 254; // 256 with the start and end marks
const WORDS_PER_PART = 100;

export const modelIsHere = () => existsSync(MODEL_FILE);

export function splitWords(text) {
  const words = /[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*|[^\p{L}\p{N}\s]+/gu;
  return [...text.matchAll(words)].map((match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

export function bestLabel(numbers) {
  const top = Math.max(...numbers);
  const total = numbers.reduce((sum, value) => sum + Math.exp(value - top), 0);
  return { label: LABELS[numbers.indexOf(top)], confidence: 1 / total };
}

// One label per word becomes whole names.
export function joinLabels(text, words, answers) {
  const names = [];
  let open = null;
  answers.forEach(({ label, confidence }, i) => {
    if (label === 'O') {
      open = null;
      return;
    }
    const [prefix, kind] = label.split('-');
    if (open && prefix === 'I' && open.type === KINDS[kind]) {
      open.end = words[i].end;
      open.confidence = Math.min(open.confidence, confidence);
    } else {
      open = { type: KINDS[kind], start: words[i].start, end: words[i].end, confidence };
      names.push(open);
    }
  });
  return names.map(({ type, start, end, confidence }) => ({
    type,
    text: text.slice(start, end),
    confidence: Math.round(confidence * 1000) / 1000,
  }));
}

let loading;

async function load() {
  const [{ InferenceSession, Tensor }, { Tokenizer }] = await Promise.all([
    import('onnxruntime-node'),
    import('@huggingface/tokenizers'),
  ]);
  const [session, file] = await Promise.all([
    InferenceSession.create(MODEL_FILE),
    readFile(TOKENIZER_FILE, 'utf8'),
  ]);
  return { session, Tensor, tokenizer: new Tokenizer(JSON.parse(file), {}) };
}

// Loading takes a moment, so it is kept for the next request.
function getModel() {
  loading ??= load().catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

export function makeParts(words, tokenizer) {
  const parts = [];
  let part = null;
  for (const word of words) {
    const pieces = tokenizer.encode(word.text, { add_special_tokens: false }).ids.slice(0, MAX_PIECES);
    if (!pieces.length) continue;
    if (!part || part.words.length === WORDS_PER_PART || part.ids.length + pieces.length > MAX_PIECES) {
      part = { words: [], ids: [], firstPiece: [] };
      parts.push(part);
    }
    part.words.push(word);
    part.firstPiece.push(part.ids.length + 1);
    part.ids.push(...pieces);
  }
  return parts;
}

export async function runPart(part, { session, Tensor, tokenizer }) {
  const ids = [tokenizer.token_to_id('[CLS]'), ...part.ids, tokenizer.token_to_id('[SEP]')];
  const shape = [1, ids.length];
  const { logits } = await session.run({
    input_ids: new Tensor('int64', BigInt64Array.from(ids, BigInt), shape),
    attention_mask: new Tensor('int64', new BigInt64Array(ids.length).fill(1n), shape),
  });
  return part.firstPiece.map((at) => [...logits.data.slice(at * LABELS.length, (at + 1) * LABELS.length)]);
}

export async function findNames(text, model) {
  model ??= await getModel();
  const names = [];
  for (const part of makeParts(splitWords(text), model.tokenizer)) {
    names.push(...joinLabels(text, part.words, (await runPart(part, model)).map(bestLabel)));
  }
  return names;
}
