// Sends the 50 reports to the live site, slowly enough for the free AI plan.
// Answers are saved as they come, so a stopped run can be continued.
import { readFile, writeFile } from 'node:fs/promises';
import { asText, reports } from './reports.mjs';

const site = process.env.MEDICLEAR_URL || 'https://medi-clear-topaz.vercel.app';
const file = new URL('./answers.json', import.meta.url);
const answers = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const report of reports) {
  if (answers[report.id]?.ok) continue;
  const started = Date.now();
  try {
    const response = await fetch(`${site}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: asText(report), language: 'en' }),
      signal: AbortSignal.timeout(60_000),
    });
    const failedBefore = answers[report.id]?.failures || 0;
    answers[report.id] = {
      ok: response.ok,
      failures: failedBefore + (response.ok ? 0 : 1),
      seconds: (Date.now() - started) / 1000,
      answer: await response.json(),
    };
  } catch (error) {
    answers[report.id] = { ok: false, failures: (answers[report.id]?.failures || 0) + 1, answer: { error: error.name } };
  }
  console.log(report.id, answers[report.id].ok ? 'ok' : answers[report.id].answer.error, answers[report.id].seconds ?? '');
  await writeFile(file, JSON.stringify(answers, null, 1));
  await wait(Math.max(0, 5_000 - (Date.now() - started)));
}
