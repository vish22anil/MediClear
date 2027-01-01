"""Scores are counted on whole names: "renal failure" must be found completely."""

from seqeval.metrics import classification_report


def score(true_labels, predicted_labels):
    report = classification_report(true_labels, predicted_labels, output_dict=True, zero_division=0)

    def pick(name):
        row = report.get(name, {})
        return {
            "precision": round(float(row.get("precision", 0)), 4),
            "recall": round(float(row.get("recall", 0)), 4),
            "f1": round(float(row.get("f1-score", 0)), 4),
            "count": int(row.get("support", 0)),
        }

    return {"overall": pick("micro avg"), "medicine": pick("Chemical"), "disease": pick("Disease")}


def show(title, scores):
    print(f"\n{title}")
    print(f"{'':10}{'precision':>10}{'recall':>10}{'F1':>10}")
    for name, row in scores.items():
        print(f"{name:10}{row['precision']:>10.2%}{row['recall']:>10.2%}{row['f1']:>10.2%}")
