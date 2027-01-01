"""Trains BioBERT to find medicine and disease names.

    python training/train.py
    python training/train.py --limit 200 --epochs 1    # a quick check
"""

import argparse
import copy
import json
import random
import time
from pathlib import Path

import torch
from torch.utils.data import DataLoader
from transformers import AutoModelForTokenClassification, BertTokenizerFast, get_linear_schedule_with_warmup

from baseline import build_word_list, label_with_word_list
from dataset_loader import LABELS, load_all
from scoring import score, show

BASE_MODEL = "dmis-lab/biobert-base-cased-v1.2"
# Same BioBERT weights saved as safetensors. The original file is an old format
# that can run code when opened.
BASE_VERSION = "06124d9ac04ec7f2e522f485574232e7acba45d2"
IGNORE = -100  # PyTorch skips positions with this label


def encode(rows, tokenizer, max_length):
    """BERT splits words into pieces. Only the first piece of a word gets a label."""
    encoded = tokenizer(
        [row["tokens"] for row in rows], is_split_into_words=True, truncation=True, max_length=max_length
    )
    examples = []
    for i, row in enumerate(rows):
        labels, previous = [], None
        for word in encoded.word_ids(i):
            first_piece = word is not None and word != previous
            labels.append(LABELS.index(row["labels"][word]) if first_piece else IGNORE)
            previous = word
        examples.append(
            {"input_ids": encoded["input_ids"][i], "attention_mask": encoded["attention_mask"][i], "labels": labels}
        )
    return examples


def make_batch(examples, pad_id):
    longest = max(len(example["input_ids"]) for example in examples)
    fill = {"input_ids": pad_id, "attention_mask": 0, "labels": IGNORE}
    return {
        key: torch.tensor([ex[key] + [value] * (longest - len(ex[key])) for ex in examples])
        for key, value in fill.items()
    }


@torch.no_grad()
def predict(model, examples, rows, pad_id, device, batch_size=32):
    model.eval()
    results = []
    loader = DataLoader(examples, batch_size=batch_size, collate_fn=lambda batch: make_batch(batch, pad_id))
    for batch in loader:
        labels = batch.pop("labels")
        logits = model(**{key: value.to(device) for key, value in batch.items()}).logits
        for guess, label in zip(logits.argmax(-1).cpu(), labels):
            results.append([LABELS[i] for i in guess[label != IGNORE].tolist()])
    # Words cut off at the end of a very long sentence count as "nothing found".
    return [found + ["O"] * (len(row["tokens"]) - len(found)) for found, row in zip(results, rows)]


def train(args):
    random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Training on: {device}")

    train_rows, valid_rows, test_rows = load_all(args.data_dir)
    if args.limit:
        train_rows, valid_rows, test_rows = (rows[: args.limit] for rows in (train_rows, valid_rows, test_rows))
    print(f"Sentences: {len(train_rows)} train, {len(valid_rows)} validation, {len(test_rows)} test")

    # BioBERT knows capital letters, but its files do not say so. Without
    # do_lower_case=False it would be given the wrong words.
    tokenizer = BertTokenizerFast.from_pretrained(BASE_MODEL, revision=BASE_VERSION, do_lower_case=False)
    model = AutoModelForTokenClassification.from_pretrained(
        BASE_MODEL,
        revision=BASE_VERSION,
        use_safetensors=True,
        id2label=dict(enumerate(LABELS)),
        label2id={label: i for i, label in enumerate(LABELS)},
    ).to(device)
    pad_id = tokenizer.pad_token_id
    train_set, valid_set, test_set = (
        encode(rows, tokenizer, args.max_length) for rows in (train_rows, valid_rows, test_rows)
    )

    loader = DataLoader(
        train_set, batch_size=args.batch_size, shuffle=True, collate_fn=lambda batch: make_batch(batch, pad_id)
    )
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate, weight_decay=0.01)
    steps = len(loader) * args.epochs
    schedule = get_linear_schedule_with_warmup(optimizer, int(steps * 0.1), steps)
    scaler = torch.amp.GradScaler(device, enabled=device == "cuda")

    history, best_f1, best_weights = [], -1.0, None
    started = time.time()
    for epoch in range(1, args.epochs + 1):
        model.train()
        total = 0.0
        for step, batch in enumerate(loader, 1):
            with torch.autocast(device, dtype=torch.float16, enabled=device == "cuda"):
                loss = model(**{key: value.to(device) for key, value in batch.items()}).loss
            optimizer.zero_grad()
            scaler.scale(loss).backward()
            scaler.unscale_(optimizer)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(optimizer)
            scaler.update()
            schedule.step()
            total += loss.item()
            if step % 50 == 0:
                print(f"  epoch {epoch}, step {step}/{len(loader)}, loss {total / step:.3f}", flush=True)

        valid_scores = score(
            [row["labels"] for row in valid_rows], predict(model, valid_set, valid_rows, pad_id, device)
        )
        f1 = valid_scores["overall"]["f1"]
        history.append({"epoch": epoch, "loss": round(total / len(loader), 4), "validation_f1": f1})
        print(f"Epoch {epoch}: loss {total / len(loader):.3f}, validation F1 {f1:.2%}", flush=True)
        if f1 > best_f1:
            best_f1 = f1
            best_weights = copy.deepcopy({key: value.cpu() for key, value in model.state_dict().items()})

    # The test set is used once, after the best epoch was chosen on validation.
    model.load_state_dict(best_weights)
    truth = [row["labels"] for row in test_rows]
    model_scores = score(truth, predict(model, test_set, test_rows, pad_id, device))
    word_list = build_word_list(train_rows)
    list_scores = score(truth, [label_with_word_list(row["tokens"], word_list) for row in test_rows])
    show("Simple word list (test set)", list_scores)
    show("Trained model (test set)", model_scores)

    output = Path(args.output_dir)
    output.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(output)
    tokenizer.save_pretrained(output)
    results = {
        "dataset": "BC5CDR",
        "base_model": BASE_MODEL,
        "base_version": BASE_VERSION,
        "quick_check_only": bool(args.limit),
        "settings": {
            "epochs": args.epochs,
            "batch_size": args.batch_size,
            "learning_rate": args.learning_rate,
            "max_length": args.max_length,
            "seed": args.seed,
        },
        "sentences": {"train": len(train_rows), "validation": len(valid_rows), "test": len(test_rows)},
        "history": history,
        "test_model": model_scores,
        "test_word_list": list_scores,
        "minutes": round((time.time() - started) / 60, 1),
    }
    (output / "scores.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    print(f"\nSaved the model and scores.json in {output}")
    return results


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--epochs", type=int, default=4)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--learning-rate", type=float, default=3e-5)
    parser.add_argument("--max-length", type=int, default=256)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--limit", type=int, default=0, help="use only this many sentences, for a quick check")
    parser.add_argument("--data-dir", default="data")
    parser.add_argument("--output-dir", default="outputs/medical-ner")
    return parser.parse_args(argv)


if __name__ == "__main__":
    train(parse_args())
