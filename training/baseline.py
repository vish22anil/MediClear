"""A simple word list to compare the model with.

It remembers every name from the training data and looks for the same names in
new text. If the trained model cannot beat this, it has not learned much.
"""

from collections import Counter, defaultdict


def names_in(row):
    start = None
    for i, label in enumerate(row["labels"] + ["O"]):
        if start is not None and not label.startswith("I-"):
            yield start, i, row["labels"][start][2:]
            start = None
        if label.startswith("B-"):
            start = i


def build_word_list(rows):
    counts = defaultdict(Counter)
    for row in rows:
        for start, end, kind in names_in(row):
            counts[tuple(word.lower() for word in row["tokens"][start:end])][kind] += 1
    return {name: kinds.most_common(1)[0][0] for name, kinds in counts.items()}


def label_with_word_list(tokens, word_list):
    words = [token.lower() for token in tokens]
    longest = max(map(len, word_list), default=0)
    labels = ["O"] * len(words)
    i = 0
    while i < len(words):
        for size in range(min(longest, len(words) - i), 0, -1):
            kind = word_list.get(tuple(words[i : i + size]))
            if kind:
                labels[i : i + size] = [f"B-{kind}"] + [f"I-{kind}"] * (size - 1)
                i += size
                break
        else:
            i += 1
    return labels
