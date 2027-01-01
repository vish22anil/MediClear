"""Gets the BC5CDR dataset and reads it.

BC5CDR is 1,500 medical article summaries in which experts marked every
medicine/chemical and every disease. We use the copy that is already split
into sentences.
"""

import json
import urllib.request
from pathlib import Path

# A fixed version, so everyone trains and tests on exactly the same data.
VERSION = "f68cdc7db924369241e7868656f583072acd4e90"
BASE_URL = f"https://huggingface.co/datasets/tner/bc5cdr/resolve/{VERSION}/dataset"

# The order must match the numbers used in the dataset files.
LABELS = ["O", "B-Chemical", "B-Disease", "I-Disease", "I-Chemical"]
SPLITS = ("train", "valid", "test")


def download(data_dir="data"):
    folder = Path(data_dir)
    folder.mkdir(parents=True, exist_ok=True)
    for split in SPLITS:
        target = folder / f"{split}.json"
        if target.exists():
            continue
        partial = target.with_suffix(".part")
        urllib.request.urlretrieve(f"{BASE_URL}/{split}.json", partial)
        partial.replace(target)
    return folder


def load_split(split, data_dir="data"):
    """Returns a list of {"tokens": [...], "labels": [...]}, one per sentence."""
    rows = []
    with open(Path(data_dir) / f"{split}.json", encoding="utf-8") as file:
        for line in file:
            row = json.loads(line)
            if len(row["tokens"]) != len(row["tags"]):
                raise ValueError(f"Broken row in {split}: words and labels do not match")
            if row["tokens"]:
                rows.append({"tokens": row["tokens"], "labels": [LABELS[tag] for tag in row["tags"]]})
    return rows


def remove_repeats(rows, *others):
    """Drops sentences that also appear in the other lists.

    Without this the model could be tested on sentences it has already seen.
    """
    seen = {tuple(row["tokens"]) for other in others for row in other}
    return [row for row in rows if tuple(row["tokens"]) not in seen]


def load_all(data_dir="data"):
    download(data_dir)
    train, valid, test = (load_split(split, data_dir) for split in SPLITS)
    # The test set stays as published, so scores can be compared with other work.
    valid = remove_repeats(valid, test)
    return remove_repeats(train, valid, test), valid, test
