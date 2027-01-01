# MediClear

Medical reports are hard to read. MediClear explains a prescription or lab report in simple words, in the language you are comfortable with.

**Live site:** https://medi-clear-topaz.vercel.app

| Upload a report | Get a simple explanation |
| --- | --- |
| ![Home page](docs/screenshots/home.jpg) | ![A sample prescription explained in Hindi](docs/screenshots/report.jpg) |

The report in the picture is made-up sample data.

## What it does

- Takes a photo, PDF or pasted text and explains it in English or 9 Indian languages: Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati and Punjabi.
- Marks each finding as Normal, Needs attention or Urgent.
- Warns you when handwriting is not clear instead of guessing the medicine.
- Has Aura, a first-aid chat that takes text, voice and photos.
- Reads the summary aloud, has large text, and saves reports as PDF.

## How it works

```
Browser (React)  ->  /api on Vercel  ->  Google Gemini
                     holds the key
```

1. The browser makes photos smaller before sending them.
2. `api/analyze.js` checks the file and asks Gemini for an answer in a fixed format.
3. The result is saved in your browser, not on our server.

`src/utils/severity.js` decides the colour of each result. If it sees a word it does not know, it shows "Needs attention", never "Normal".

## Run it on your computer

You need Node 20.19 or newer and a free key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/vish22anil/MediClear.git
cd MediClear
npm install
cp .env.example .env    # then add your GEMINI_API_KEY
npm run dev
```

Run the tests with `npm test`.

### Accounts (optional)

Sign-in uses Firebase. Until the four `VITE_FIREBASE_...` values in `.env.example` are filled in, the login page says accounts are off and everything else still works. Reports are not linked to accounts yet.

## Putting it online

Import the repository in Vercel and add `GEMINI_API_KEY` under Settings > Environment Variables. Never put `VITE_` in front of this one, because that would show the key to every visitor.

## Good to know

- MediClear helps you understand a report. It does not replace a doctor or pharmacist.
- Reports are sent to Google Gemini to be explained. On Gemini's free plan Google may use that data to improve its products, so please hide names and use sample reports when testing.
- We trained our own medicine and disease finder. It scores 88.8% F1 on the BC5CDR test set ([details](training/README.md)). The site does not use it yet, and the explanations written by Gemini have not been scored.

## Made by

[Vish](https://github.com/vish22anil) and [Raajasree Rajendra](https://github.com/RaajasreeRajendra)
