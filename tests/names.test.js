import { readFileSync } from 'node:fs';
import { Tokenizer } from '@huggingface/tokenizers';
import { describe, expect, it } from 'vitest';
import { POST } from '../api/names.js';
import { bestLabel, findNames, joinLabels, makeParts, splitWords } from '../server/medicalNames.js';
import { addNameCheck, textsToCheck } from '../src/utils/nameCheck.js';

const tokenizer = new Tokenizer(JSON.parse(readFileSync('server/model/tokenizer.json', 'utf8')), {});
const send = (body) =>
  POST(new Request('http://localhost/api/names', { method: 'POST', body: JSON.stringify(body) }));

const report = (changes) => ({
  report_type: 'prescription',
  key_terms: [
    { term: 'Metformin - 500mg (1-0-1)', original_context: 'T. Metformin 500 mg 1-0-1', readable: true },
    { term: 'T. Telm [unclear]', original_context: 'T. Telm', readable: false },
  ],
  ...changes,
});
const medicine = (text, confidence = 0.99) => ({ type: 'medicine', text, confidence });

describe('reading names with the model', () => {
  it('splits words like the training data', () => {
    expect(splitWords("T. Metformin 500mg, patient's 1-0-1").map((word) => word.text)).toEqual([
      'T', '.', 'Metformin', '500mg', ',', "patient's", '1', '-', '0', '-', '1',
    ]);
  });

  it('joins labels into whole names', () => {
    const text = 'Acetyl salicylic causes renal failure';
    const labels = ['B-Chemical', 'I-Chemical', 'O', 'B-Disease', 'I-Disease'];
    const answers = labels.map((label, i) => ({ label, confidence: i === 1 ? 0.7 : 0.9 }));
    expect(joinLabels(text, splitWords(text), answers)).toEqual([
      { type: 'medicine', text: 'Acetyl salicylic', confidence: 0.7 },
      { type: 'disease', text: 'renal failure', confidence: 0.9 },
    ]);
  });

  it('turns the raw numbers into a label and a confidence', () => {
    const { label, confidence } = bestLabel([0, 5, 0, 0, 0]);
    expect(label).toBe('B-Chemical');
    expect(confidence).toBeCloseTo(0.974, 3);
  });

  it('keeps every word of a long text and never makes a part too long', () => {
    const words = splitWords('hydroxychloroquine methylprednisolone '.repeat(150));
    const parts = makeParts(words, tokenizer);
    expect(parts.flatMap((part) => part.words)).toEqual(words);
    expect(Math.max(...parts.map((part) => part.ids.length))).toBeLessThanOrEqual(254);
  });

  it('uses the answer of the first piece of each word', async () => {
    // A stand-in model that calls every word starting with "Met" a medicine.
    const met = tokenizer.encode('Metformin', { add_special_tokens: false }).ids[0];
    const session = {
      run: async ({ input_ids }) => ({
        logits: { data: Float32Array.from([...input_ids.data].flatMap((id) => (Number(id) === met ? [0, 9, 0, 0, 0] : [9, 0, 0, 0, 0]))) },
      }),
    };
    class Tensor {
      constructor(type, data) {
        this.data = data;
      }
    }
    const names = await findNames('Take hydroxychloroquine and Metformin daily', { session, Tensor, tokenizer });
    expect(names.map((name) => name.text)).toEqual(['Metformin']);
  });

  it('refuses a wrong or very long request', async () => {
    expect((await send({})).status).toBe(400);
    expect((await send({ texts: [5] })).status).toBe(400);
    expect((await send({ texts: ['a'.repeat(12_001)] })).status).toBe(413);
  });
});

describe('comparing with the report', () => {
  it('marks a medicine both found, but never an unclear one', () => {
    const { key_terms, also_mentioned } = addNameCheck(report(), [medicine('Metformin'), medicine('Telm')]);
    expect(key_terms.map((term) => term.name_checked)).toEqual([true, false]);
    expect(also_mentioned).toEqual([]);
  });

  it('lists a medicine that was not explained, once', () => {
    const names = [medicine('Warfarin'), medicine('warfarin'), medicine('Aspirin', 0.5), { ...medicine('fever'), type: 'disease' }];
    expect(addNameCheck(report(), names).also_mentioned).toEqual(['Warfarin']);
  });

  it('does not call a dose word a medicine', () => {
    const names = [medicine('TDS'), medicine('BD'), medicine('Warfarin')];
    expect(addNameCheck(report(), names).also_mentioned).toEqual(['Warfarin']);
  });

  it('does not match part of a longer word', () => {
    expect(addNameCheck(report(), [medicine('formin')]).key_terms[0].name_checked).toBe(false);
  });

  it('only checks documents that list medicines', () => {
    expect(textsToCheck(report({ report_type: 'lab_results' }), 'Glucose 90')).toEqual([]);
    expect(textsToCheck(report())).toEqual(['T. Metformin 500 mg 1-0-1', 'T. Telm']);
    expect(textsToCheck(report(), 'a'.repeat(20_000)).map((text) => text.length)).toEqual([8000, 25, 7]);
  });
});
