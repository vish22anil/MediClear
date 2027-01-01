# The medicine and disease finder

[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/vish22anil/MediClear/blob/main/training/train_on_colab.ipynb)

A model that reads medical text and marks every medicine and disease name. The plan is to use it in MediClear to double-check what Gemini says. It is not connected to the website yet.

## How it works

1. **Start with BioBERT**, a language model that has already read millions of medical articles.
2. **Train it on BC5CDR**, 1,500 article summaries where experts marked the medicines and diseases.
3. **Pick the best round** using the validation sentences.
4. **Test it once** on sentences it has never seen. Training sentences that also appear in the validation or test set are removed first.

A name only counts if all of it is found. "Renal" does not count for "renal failure".

## Scores

| Method | Medicine F1 | Disease F1 | Overall F1 |
| --- | --- | --- | --- |
| Simple word list | 66.7% | 69.3% | 67.9% |
| **Trained BioBERT** | **93.1%** | **83.7%** | **88.8%** |

F1 combines how many names were found with how many answers were right. The word list remembers every name in the training data. It is the score to beat.

The test has 5,865 sentences with 9,809 names in them. Training took about 5 minutes on a Tesla T4 GPU in Google Colab. All the numbers are in [`scores.json`](scores.json).

Example: in "Patient has type 2 diabetes and high blood pressure. Continue metformin 500 mg and amlodipine 5 mg." it finds *type 2 diabetes*, *high blood pressure*, *metformin* and *amlodipine*.

Diseases are harder than medicines because they are often written as longer phrases, and the whole phrase must match.

## Run it

The easy way is the Colab button above. Choose a T4 GPU, then Run all.

On your own computer, from the main folder:

```bash
pip install -r training/requirements.txt
python training/train.py --limit 200 --epochs 1   # quick check
python training/train.py                          # full training, needs a GPU
python pipelines/inference_wrapper.py "Aspirin can cause stomach bleeding."
```

## Limits

- BC5CDR is made of English research articles. Indian prescriptions, brand names like Dolo 650 and handwriting are different, so the score will be lower there. That needs its own test.
- It finds names. It does not check doses or give advice.

## Credits

- BC5CDR: Li et al., 2016, *BioCreative V CDR task corpus*, [sentence version by T-NER](https://huggingface.co/datasets/tner/bc5cdr)
- BioBERT: Lee et al., 2020, [dmis-lab/biobert-base-cased-v1.2](https://huggingface.co/dmis-lab/biobert-base-cased-v1.2)
