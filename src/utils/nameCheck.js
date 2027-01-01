// Compares the medicines in Gemini's answer with the ones our own model found.
// The model can miss brand names, so a medicine it did not find is never marked
// as wrong. It only adds information.

const MEDICINE_DOCUMENTS = ['prescription', 'discharge_summary'];
const SURE_ENOUGH = 0.8;
const MAX_LINES = 60;
const MAX_TEXT = 12_000;
const MAX_TYPED = 8_000;

// Short forms for when and how to take a medicine. The model sometimes reads
// these as names, for example TDS, which means three times a day.
const DOSE_WORDS = new Set(
  'od bd bid tds tid qid qds hs sos prn stat ac pc iv im sc po tab tabs cap caps inj syp mg mcg ml gm'.split(' ')
);

const simplify = (text) => ` ${String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()} `;

export function textsToCheck(report, typedText) {
  if (!MEDICINE_DOCUMENTS.includes(report.report_type)) return [];
  const lines = report.key_terms.map((term) => term.original_context).filter(Boolean);
  const texts = typedText ? [typedText.slice(0, MAX_TYPED), ...lines] : lines;
  let total = 0;
  return texts.slice(0, MAX_LINES).filter((text) => (total += text.length) <= MAX_TEXT);
}

export function addNameCheck(report, names) {
  const medicines = names
    .filter((name) => name.type === 'medicine' && name.confidence >= SURE_ENOUGH && simplify(name.text).length > 4)
    .filter((name) => !simplify(name.text).trim().split(' ').every((word) => DOSE_WORDS.has(word)))
    .map((name) => name.text);

  const key_terms = report.key_terms.map((term) => ({
    ...term,
    name_checked:
      term.readable !== false && medicines.some((name) => simplify(term.term).includes(simplify(name))),
  }));

  const explained = simplify(report.key_terms.map((term) => `${term.term} ${term.original_context}`).join(' '));
  const missed = new Map();
  for (const name of medicines) {
    if (!explained.includes(simplify(name)) && !missed.has(simplify(name))) missed.set(simplify(name), name);
  }
  return { ...report, key_terms, also_mentioned: [...missed.values()] };
}
