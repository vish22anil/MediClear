# How well does the whole app work?

50 made-up reports with known answers were sent to the live site. They are typed, clear and in English. No real patient data was used.

| What was checked | First run | After the fix |
| --- | --- | --- |
| Lab results marked normal or not normal correctly | 76 of 76 | 76 of 76 |
| Reports with dangerous values marked urgent | 5 of 5 | 5 of 5 |
| Medicine, dose, times per day and number of days | 41 of 41 | 41 of 41 |
| Unreadable medicines left unclear, not guessed | 3 of 3 | 3 of 3 |
| Medicines that were not on the paper | 0 | 0 |
| **Food advice that was not on the paper** | **4 of 27** | **0 of 27** |
| Reports answered on the first try | 47 of 50 | 43 of 50 |

The app sometimes said "after food" when the prescription did not. The instructions to the AI now forbid that.

Reports without an answer were sent again. The failures were slow AI answers, connection errors and, in the second run, our own limit on requests per minute.

## Limits

- Photos, handwriting and the other nine languages are not scored here.
- We wrote the reports ourselves, and real ones are messier.
- The food check was added after reading the first answers. Some scoring rules were also corrected then, because they marked right answers as wrong.
- One report with a positive dengue test was marked urgent. It was not in our list of five, but it is a fair call.
- AI answers can change from run to run.

## Run it yourself

```bash
node evaluation/run.mjs     # about 6 minutes, uses the live site
node evaluation/score.mjs
```

Delete `answers.json` first to start again.
