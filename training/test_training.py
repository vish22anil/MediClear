import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1] / "pipelines"))

from baseline import build_word_list, label_with_word_list, names_in
from dataset_loader import load_split, remove_repeats
from inference_wrapper import join_labels, split_words
from scoring import score

ROW = {
    "tokens": ["Aspirin", "caused", "renal", "failure", "."],
    "labels": ["B-Chemical", "O", "B-Disease", "I-Disease", "O"],
}


def test_reads_the_dataset(tmp_path):
    (tmp_path / "train.json").write_text(json.dumps({"tokens": ROW["tokens"], "tags": [1, 0, 2, 3, 0]}) + "\n")
    assert load_split("train", tmp_path) == [ROW]


def test_stops_on_a_broken_row(tmp_path):
    (tmp_path / "train.json").write_text('{"tokens": ["a", "b"], "tags": [0]}\n')
    with pytest.raises(ValueError):
        load_split("train", tmp_path)


def test_training_data_has_no_test_sentences():
    other = {"tokens": ["Fever", "."], "labels": ["B-Disease", "O"]}
    assert remove_repeats([ROW, other], [ROW]) == [other]


def test_word_list_finds_known_names():
    word_list = build_word_list([ROW])
    assert list(names_in(ROW)) == [(0, 1, "Chemical"), (2, 4, "Disease")]
    assert label_with_word_list(["RENAL", "failure", "and", "aspirin"], word_list) == [
        "B-Disease",
        "I-Disease",
        "O",
        "B-Chemical",
    ]


def test_half_a_name_scores_nothing():
    half = ["B-Chemical", "O", "B-Disease", "O", "O"]
    result = score([ROW["labels"]], [half])
    assert result["medicine"]["f1"] == 1
    assert result["disease"]["f1"] == 0
    assert result["overall"]["f1"] == 0.5


def test_names_keep_their_place_in_the_text():
    text = "Aspirin caused renal  failure."
    names = join_labels(text, split_words(text), ROW["labels"], [0.9, 0.9, 0.8, 0.6, 0.9])
    assert [(name["text"], name["type"], name["confidence"]) for name in names] == [
        ("Aspirin", "medicine", 0.9),
        ("renal  failure", "disease", 0.6),
    ]
    assert text[names[0]["start"] : names[0]["end"]] == "Aspirin"


def test_splits_words_like_the_training_data():
    words = [word for word, _, _ in split_words("Parkinson's disease (IFO), co-administered.")]
    assert words == ["Parkinson's", "disease", "(", "IFO", "),", "co", "-", "administered", "."]
