// Tries the trained model on made-up Indian prescription lines. The model learned
// from research papers, so this shows what it does with the text people upload.
//
//   node scripts/try-prescriptions.mjs
import { findNames } from '../server/medicalNames.js';

// [line, medicines a pharmacist would see in it]
const LINES = [
  ['Tab Paracetamol 500mg 1-0-1 after food x 5 days', ['Paracetamol']],
  ['T. Metformin 500 mg 1-0-1 after food x 30 d', ['Metformin']],
  ['T. Amlodipine 5 mg 0-0-1 x 30 d', ['Amlodipine']],
  ['Cap Omeprazole 20mg 1-0-0 before breakfast', ['Omeprazole']],
  ['Cap. Amoxicillin 500 mg TDS x 7 days', ['Amoxicillin']],
  ['Tab. Atorvastatin 10 mg HS', ['Atorvastatin']],
  ['Inj. Ceftriaxone 1 g IV BD', ['Ceftriaxone']],
  ['Tab Dolo 650 SOS', ['Dolo']],
  ['Tab Crocin 500 BD', ['Crocin']],
  ['T. Azithral 500 OD x 3 days', ['Azithral']],
  ['Tab Pan 40 before food', ['Pan']],
  ['Syp. Benadryl 5 ml TDS', ['Benadryl']],
  ['Tab Ecosprin 75 mg 0-1-0', ['Ecosprin']],
  ['Tab Losartan 50 mg OD, Tab Hydrochlorothiazide 12.5 mg OD', ['Losartan', 'Hydrochlorothiazide']],
  ['Patient was started on warfarin and aspirin for atrial fibrillation.', ['warfarin', 'aspirin']],
  ['Drink plenty of water and rest for 3 days', []],
  ['Review after 1 week with CBC report', []],
  ['Dr. A. Kumar, City Hospital, Hyderabad', []],
  ['Dx: Type 2 Diabetes, HTN', []],
  ['BP 140/90, Pulse 82, Weight 70 kg', []],
];

const same = (a, b) => ` ${a.toLowerCase()} `.includes(` ${b.toLowerCase()} `);
let found = 0;
let total = 0;
let extra = 0;

for (const [line, expected] of LINES) {
  const names = (await findNames(line))
    .filter((name) => name.type === 'medicine' && name.confidence >= 0.8)
    .map((name) => name.text);
  const missed = expected.filter((medicine) => !names.some((name) => same(name, medicine)));
  const wrong = names.filter((name) => !expected.some((medicine) => same(name, medicine)));
  total += expected.length;
  found += expected.length - missed.length;
  extra += wrong.length;
  const note = [missed.length && `missed ${missed.join(', ')}`, wrong.length && `wrong ${wrong.join(', ')}`];
  console.log(`${note.filter(Boolean).join('; ') || 'ok'}  |  ${line}`);
}
console.log(`\nFound ${found} of ${total} medicines, with ${extra} wrong extra names.`);
