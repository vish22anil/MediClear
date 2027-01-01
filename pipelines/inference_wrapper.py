"""Finds medicine and disease names in text with the trained model.

    python pipelines/inference_wrapper.py "Aspirin can cause stomach bleeding."
"""

import json
import re
import sys

import torch
from transformers import AutoModelForTokenClassification, AutoTokenizer

DEFAULT_MODEL = "outputs/medical-ner"
MAX_PIECES = 256
WORDS_PER_PART = 100
KINDS = {"Chemical": "medicine", "Disease": "disease"}


def split_words(text):
    """Splits text the same way as the training data: words and groups of symbols."""
    return [(match.group(), match.start(), match.end()) for match in re.finditer(r"[^\W_]+(?:'[^\W_]+)*|(?:[^\w\s]|_)+", text)]


def join_labels(text, words, labels, scores):
    """Turns one label per word into whole names."""
    names = []
    open_name = False
    for (_, start, end), label, score in zip(words, labels, scores):
        if label == "O":
            open_name = False
            continue
        prefix, kind = label.split("-", 1)
        if open_name and prefix == "I" and names[-1]["type"] == KINDS[kind]:
            names[-1]["end"] = end
            names[-1]["confidence"] = min(names[-1]["confidence"], score)
        else:
            names.append({"type": KINDS[kind], "start": start, "end": end, "confidence": score})
        open_name = True
    return [
        {**name, "text": text[name["start"] : name["end"]], "confidence": round(name["confidence"], 3)}
        for name in names
    ]


class MedicalInferenceWrapper:
    def __init__(self, model_path=DEFAULT_MODEL):
        self.tokenizer = AutoTokenizer.from_pretrained(model_path)
        self.model = AutoModelForTokenClassification.from_pretrained(model_path).eval()

    @torch.no_grad()
    def extract_entities(self, text):
        names = []
        words = split_words(text)
        for i in range(0, len(words), WORDS_PER_PART):
            names += self._read_part(text, words[i : i + WORDS_PER_PART])
        return names

    def _read_part(self, text, words):
        encoded = self.tokenizer(
            [word for word, _, _ in words],
            is_split_into_words=True,
            truncation=True,
            max_length=MAX_PIECES,
            return_tensors="pt",
        )
        chances = self.model(**encoded).logits[0].softmax(-1)
        labels, scores, previous = [], [], None
        for position, word in enumerate(encoded.word_ids(0)):
            if word is not None and word != previous:
                best = chances[position].max(-1)
                labels.append(self.model.config.id2label[best.indices.item()])
                scores.append(best.values.item())
            previous = word
        names = join_labels(text, words, labels, scores)
        # If the part was too long for the model, read the remaining words too.
        if labels and len(labels) < len(words):
            names += self._read_part(text, words[len(labels) :])
        return names


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(json.dumps(MedicalInferenceWrapper().extract_entities(sys.argv[1]), indent=2, ensure_ascii=False))
