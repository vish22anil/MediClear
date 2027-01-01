"""Makes the trained model small enough for the website, then tests it again.

The full model is about 410 MB. Storing its numbers in 8 bits instead of 32
makes it about four times smaller. That can cost a little accuracy, so the
small model gets its own score on the same test sentences.

    python training/shrink_model.py --model outputs/medical-ner
"""

import argparse
import hashlib
import json
import tempfile
from pathlib import Path

import numpy as np
import onnxruntime
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic
from transformers import AutoModelForTokenClassification, AutoTokenizer

from dataset_loader import LABELS, load_all
from scoring import score, show
from train import IGNORE, encode, make_batch

FILE_NAME = "medical-ner-int8.onnx"


class OnlyLogits(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, input_ids, attention_mask):
        return self.model(input_ids=input_ids, attention_mask=attention_mask).logits


def shrink(model_path, target):
    model = AutoModelForTokenClassification.from_pretrained(model_path, attn_implementation="eager").eval()
    names = [model.config.id2label[i] for i in range(len(LABELS))]
    if names != LABELS:
        raise ValueError(f"The model has different labels: {names}")
    example = torch.ones(2, 8, dtype=torch.long)
    sizes = {0: "sentences", 1: "pieces"}
    with tempfile.TemporaryDirectory() as folder:
        full = Path(folder) / "full.onnx"
        torch.onnx.export(
            OnlyLogits(model),
            (example, example),
            str(full),
            input_names=["input_ids", "attention_mask"],
            output_names=["logits"],
            dynamic_axes={"input_ids": sizes, "attention_mask": sizes, "logits": sizes},
            opset_version=17,
            dynamo=False,
        )
        # reduce_range keeps the answers the same on older and newer processors.
        quantize_dynamic(full, target, weight_type=QuantType.QInt8, per_channel=True, reduce_range=True)


def predict(session, rows, tokenizer, batch_size=32):
    examples = encode(rows, tokenizer, 256)
    # Similar lengths together means less empty padding, so it runs faster.
    order = sorted(range(len(rows)), key=lambda i: len(examples[i]["input_ids"]))
    results = [None] * len(rows)
    for start in range(0, len(order), batch_size):
        chosen = order[start : start + batch_size]
        batch = {k: v.numpy() for k, v in make_batch([examples[i] for i in chosen], tokenizer.pad_token_id).items()}
        labels = batch.pop("labels")
        guesses = np.argmax(session.run(None, batch)[0], axis=-1)
        for i, guess, label in zip(chosen, guesses, labels):
            found = [LABELS[g] for g in guess[label != IGNORE]]
            results[i] = found + ["O"] * (len(rows[i]["tokens"]) - len(found))
    return results


def main(args):
    output = Path(args.output_dir)
    output.mkdir(parents=True, exist_ok=True)
    target = output / FILE_NAME
    shrink(args.model, target)

    test = load_all(args.data_dir)[2]
    if args.limit:
        test = test[: args.limit]
    session = onnxruntime.InferenceSession(str(target), providers=["CPUExecutionProvider"])
    scores = score([row["labels"] for row in test], predict(session, test, AutoTokenizer.from_pretrained(args.model)))
    show("Small model (test set)", scores)
    results = {
        "file": FILE_NAME,
        "megabytes": round(target.stat().st_size / 1e6, 1),
        "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
        "quick_check_only": bool(args.limit),
        "test_sentences": len(test),
        "test_small_model": scores,
    }
    (output / "small-model-scores.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--model", default="outputs/medical-ner")
    parser.add_argument("--data-dir", default="data")
    parser.add_argument("--output-dir", default="outputs/website")
    parser.add_argument("--limit", type=int, default=0, help="test on only this many sentences, for a quick check")
    main(parser.parse_args())
