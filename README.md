<div align="center">

<img src="public/favicon.svg" width="72" alt="">

# MediClear

**Your medical report, explained in words you actually use.**

[![Tests](https://github.com/vish22anil/MediClear/actions/workflows/tests.yml/badge.svg)](https://github.com/vish22anil/MediClear/actions/workflows/tests.yml)
[![Live site](https://img.shields.io/badge/live-medi--clear-0ea5e9)](https://medi-clear-topaz.vercel.app)
![10 languages](https://img.shields.io/badge/languages-10-10b981)

[**Try it**](https://medi-clear-topaz.vercel.app) · [How it works](#how-it-works) · [Our own model](#our-own-medicine-finder) · [Run it](#run-it-on-your-computer)

</div>

![Choosing a language](docs/screenshots/languages.jpg)

"Tab Metformin 500 mg 1-0-1" makes sense to a doctor. For many people at home it is a puzzle, and even more so when English is not their first language. MediClear turns that line into "take one in the morning and one at night, after food", in Hindi, Telugu, Tamil or seven other languages.

## A quick look

| A lab report, sorted by how serious it is | A prescription explained in Hindi |
| --- | --- |
| ![Lab report marked Urgent, Normal and Needs attention](docs/screenshots/lab-report.jpg) | ![Prescription explained in Hindi](docs/screenshots/hindi-prescription.jpg) |
| **Ask Aura for first aid** | **Paste a report or upload a photo** |
| ![Aura answering a question about a burn](docs/screenshots/aura.jpg) | ![Pasting a prescription](docs/screenshots/paste-report.jpg) |

All the reports in these pictures are made up.

## What it does

- **Reads photos, PDFs and pasted text**, including handwritten prescriptions.
- **Explains in 10 languages:** English, Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati and Punjabi.
- **Shows what matters first.** Every finding is Normal, Needs attention or Urgent.
- **Does not guess.** If a medicine name is hard to read, it says so and sends you to your pharmacist.
- **Has Aura, a first-aid chat.** You can type, speak or send a photo. It has 70 saved first-aid guides, so it still gives real steps when the AI is busy. Under each answer you can pick another language to read it in.
- **Is easy to use.** It can read the summary aloud, make the text bigger, switch to dark mode and save a PDF.

<p align="center"><img src="docs/screenshots/phone-dark.jpg" width="280" alt="MediClear on a phone in dark mode"></p>

## How it works

```mermaid
flowchart LR
    A[Photo, PDF or text] --> B[Made smaller<br>in the browser]
    B --> C[Our server<br>keeps the key secret]
    C --> D[Google Gemini<br>explains it]
    D --> E[Our own model<br>checks medicine names]
    E --> F[Simple report<br>in your language]
```

1. `api/analyze.js` asks Gemini for an answer in a fixed format, so every report has the same parts.
2. If the first Gemini model is busy or slow, a second one takes over.
3. `src/utils/severity.js` picks the label. A word it does not know becomes "Needs attention", never "Normal".
4. The result is saved in your browser, not on our server.

## Our own medicine finder

Gemini writes the explanation. To have a second pair of eyes, we trained a model that only looks for medicine and disease names. We took BioBERT and taught it with BC5CDR, a set of 1,500 research summaries where experts marked the names. One part was used for training, one for picking the best round, and one was kept aside for the final test of 5,865 sentences.

| | Medicines | Diseases | Overall F1 |
| --- | --- | --- | --- |
| Simple word list | 66.7% | 69.3% | 67.9% |
| **Our trained model** | **93.1%** | **83.7%** | **88.8%** |
| Small version for the website | 92.9% | 83.4% | 88.5% |

The full model is 411 MB. The website version is 109 MB and loses only 0.3 points.

![The second check finds a medicine that was not explained](docs/screenshots/medicine-check.jpg)

In this test we left Atorvastatin out of the explanation on purpose, and the model caught it. It never marks a medicine as wrong, because it can miss some brand names.

The check runs on the live site for prescriptions and discharge summaries. The model is free to download from the [release page](https://github.com/vish22anil/MediClear/releases/tag/model-v1).

[Training, scores and limits](training/README.md) · [Train it yourself in Colab](https://colab.research.google.com/github/vish22anil/MediClear/blob/main/training/train_on_colab.ipynb)

## Built with

| Part | Tools |
| --- | --- |
| Website | React, Vite, Tailwind CSS |
| Server | Vercel Functions, Google Gemini |
| Model | PyTorch, Hugging Face Transformers, BioBERT, ONNX Runtime |
| Tests | Vitest, pytest, GitHub Actions |

```
api/         the server: explain a report, chat, check names
server/      prompts, limits and the code that runs our model
src/         the website
training/    how the model was trained and scored
tests/       tests for the site and server
```

## Run it on your computer

You need Node 20.19 or newer and a free key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/vish22anil/MediClear.git
cd MediClear
npm install
cp .env.example .env    # then add your GEMINI_API_KEY
npm run get-model       # optional, 109 MB, for the medicine check
npm run dev
```

Run the tests with `npm test`.

<details>
<summary>Put your own copy online</summary>

Import the repository in Vercel and add `GEMINI_API_KEY` under Settings > Environment Variables. Never put `VITE_` in front of this one, because that would show the key to every visitor.

Sign-in uses Firebase. For your own copy, create a free Firebase project and fill in the four `VITE_FIREBASE_...` values in `.env.example`. Everything else works without signing in. Reports are not linked to accounts yet.

</details>

## Please keep in mind

- MediClear helps you understand a report. It does not replace a doctor or pharmacist.
- Reports are sent to Google Gemini. On its free plan Google may use that data to improve its products, so hide names and use sample reports when testing.
- We also tested the whole app on [50 made-up reports](evaluation/README.md). Lab results and medicines were all read correctly, but these were typed and clear. Photos and handwriting have not been scored.

## What's next

- Accounts, so your reports follow you to another device
- An accuracy test with photos and real handwriting
- A larger test on Indian prescriptions

## Made by

[Vish](https://github.com/vish22anil) and [Raajasree Rajendra](https://github.com/RaajasreeRajendra)
