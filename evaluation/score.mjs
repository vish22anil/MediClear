// Compares the saved answers with the known ones: node evaluation/score.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { reports } from './reports.mjs';
import { handledUnclear, inventedMedicines, isAllNormal, isUrgent, scoreLab, scoreMedicines } from './scoring.mjs';

const answers = JSON.parse(await readFile(new URL('./answers.json', import.meta.url), 'utf8'));
const done = reports.filter((r) => answers[r.id]?.ok).map((r) => ({ ...r, answer: answers[r.id].answer }));
const count = (list, test) => ({ right: list.filter(test).length, total: list.length });

const labs = done.filter((r) => r.rows);
const rows = labs.flatMap((r) => scoreLab(r, r.answer).map((row) => ({ id: r.id, ...row })));
const withMedicines = done.filter((r) => r.medicines);
const medicines = withMedicines.flatMap((r) => scoreMedicines(r, r.answer).map((m) => ({ id: r.id, ...m })));
const invented = withMedicines.filter((r) => !r.unclear).flatMap((r) => inventedMedicines(r, r.answer).map((name) => ({ id: r.id, name })));
const unclear = withMedicines.filter((r) => r.unclear).map((r) => ({ id: r.id, ...handledUnclear(r, r.answer) }));
const scans = done.filter((r) => r.text);

const scores = {
  reports: reports.length,
  answered: done.length,
  answeredFirstTime: reports.filter((r) => answers[r.id]?.ok && !answers[r.id].failures).length,
  reportType: count(done, (r) => r.answer.report_type === r.type),
  labResults: count(rows, (r) => r.right),
  labNotNormalCaught: count(rows.filter((r) => r.shouldBe === 'not normal'), (r) => r.right),
  labNormalKeptNormal: count(rows.filter((r) => r.shouldBe === 'normal'), (r) => r.right),
  dangerousMarkedUrgent: count(labs.filter((r) => r.urgent), (r) => isUrgent(r.answer)),
  othersWronglyUrgent: count(labs.filter((r) => !r.urgent), (r) => isUrgent(r.answer)),
  medicineFound: count(medicines, (m) => m.found),
  doseRight: count(medicines, (m) => m.dose),
  timesRight: count(medicines, (m) => m.times),
  daysRight: count(medicines, (m) => m.days),
  foodKept: count(medicines.filter((m) => m.foodOnPaper), (m) => m.foodSaid === m.foodOnPaper),
  foodInvented: count(medicines.filter((m) => !m.foodOnPaper), (m) => m.foodSaid),
  inventedMedicines: invented.length,
  unclearNotGuessed: count(unclear, (u) => u.markedUnclear && !u.guessed.length),
  scansRight: count(scans, (r) => isAllNormal(r.answer) === r.normal),
};
await writeFile(new URL('./scores.json', import.meta.url), `${JSON.stringify(scores, null, 2)}\n`);

for (const [name, value] of Object.entries(scores)) {
  console.log(name.padEnd(24), value.total === undefined ? value : `${value.right}/${value.total}`);
}
const wrong = [
  ...done.filter((r) => r.answer.report_type !== r.type).map((r) => `${r.id}: called ${r.answer.report_type}`),
  ...rows.filter((r) => !r.right).map((r) => `${r.id}: ${r.test} should be ${r.shouldBe}, said ${r.said}`),
  ...labs.filter((r) => Boolean(r.urgent) !== isUrgent(r.answer)).map((r) => `${r.id}: urgent ${isUrgent(r.answer)}`),
  ...medicines.filter((m) => !(m.found && m.dose && m.times && m.days && m.foodSaid === m.foodOnPaper)).map((m) => `${m.id}: ${JSON.stringify(m)}`),
  ...invented.map((i) => `${i.id}: added ${i.name}`),
  ...unclear.filter((u) => !u.markedUnclear || u.guessed.length).map((u) => `${u.id}: ${JSON.stringify(u)}`),
  ...scans.filter((r) => isAllNormal(r.answer) !== r.normal).map((r) => `${r.id}: wrong level`),
];
console.log(wrong.length ? `\nMistakes\n${wrong.join('\n')}` : '\nNo mistakes');
