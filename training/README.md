# The medicine and disease finder

[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/vish22anil/MediClear/blob/main/training/train_on_colab.ipynb)

A model that reads medical text and marks every medicine and disease name. MediClear uses it to double-check the medicine names in Gemini's explanation.

## How it works

1. **Start with BioBERT**, a language model that has already read millions of medical articles.
2. **Train it on BC5CDR**, 1,500 article summaries where experts marked the medicines and diseases. They are split into training, validation and test parts.
3. **Pick the best round** using the validation sentences.
4. **Test it once** on sentences it has never seen. Training sentences that also appear in the validation or test set are removed first.

A name only counts if all of it is found. "Renal" does not count for "renal failure".

## Scores

| Method | Medicine F1 | Disease F1 | Overall F1 |
| --- | --- | --- | --- |
| Simple word list | 66.7% | 69.3% | 67.9% |
| **Trained BioBERT** | **93.1%** | **83.7%** | **88.8%** |
| Small version for the website | 92.9% | 83.4% | 88.5% |

F1 combines how many names were found with how many answers were right. The word list remembers every name in the training data. It is the score to beat.

The test has 5,865 sentences with 9,809 names in them. Training took about 5 minutes on a Tesla T4 GPU in Google Colab. All the numbers are in [`scores.json`](scores.json).

The small version stores its numbers in 8 bits, so it is 109 MB instead of 411 MB ([`small-model-scores.json`](small-model-scores.json)).

We also tried it on 20 made-up Indian prescription lines. It found 16 of 17 medicines, including Dolo, Crocin and Ecosprin. It missed Pan 40 and twice read TDS (three times a day) as a medicine. This is a small check, not a score.

Example: in "Patient has type 2 diabetes and high blood pressure. Continue metformin 500 mg and amlodipine 5 mg." it finds *type 2 diabetes*, *high blood pressure*, *metformin* and *amlodipine*.

Diseases are harder than medicines because they are often written as longer phrases, and the whole phrase must match.

## Run it

The easy way is the Colab button above. Choose a T4 GPU, then Run all.

On your own computer, from the main folder:

```bash
pip install -r training/requirements.txt
python training/train.py --limit 200 --epochs 1   # quick check
python training/train.py                          # full training, needs a GPU
python training/shrink_model.py                   # small version for the website
python pipelines/inference_wrapper.py "Aspirin can cause stomach bleeding."
```

## Limits

- BC5CDR is made of English research articles. Indian prescriptions and brand names are different, so the scores above do not tell how well it does there. That needs a larger test.
- Brand names are hit and miss. It knows "Dolo 650 SOS" but not "Dolo 650 TDS", and it missed Calpol. The website never calls a medicine wrong because the model did not find it.
- It finds names. It does not check doses or give advice.

## Credits

- BC5CDR: Li et al., 2016, *BioCreative V CDR task corpus*, [sentence version by T-NER](https://huggingface.co/datasets/tner/bc5cdr)
- BioBERT: Lee et al., 2020, [dmis-lab/biobert-base-cased-v1.2](https://huggingface.co/dmis-lab/biobert-base-cased-v1.2)

## The small model behind Aura

Aura has 70 saved first-aid guides in `src/firstAid/guides.js`. A small model picks the guide that fits a question, so Aura can still help when Gemini is busy or there is no internet.

It was trained on 3,164 questions in English, Hinglish and Hindi, and tested on 365 others that were kept aside.

| On the 365 test questions | Result |
| --- | --- |
| Right guide first | 81.7% |
| Right guide in the top 3 | 92.6% |
| Right when it is sure (0.6 or more) | 94.5% |

Train it with `node training/train-aura.mjs`, and add `final` for the test above.

Limits: all the questions were written with AI, not by real patients, so real use may score lower. The guides follow public first-aid pages, mostly NHS, St John Ambulance and WHO, but no doctor has checked them yet. They are in English and nine Indian languages. The translations were made with AI and also need a check by people who speak them.
