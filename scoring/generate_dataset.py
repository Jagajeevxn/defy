"""Generate SYNTHETIC hospital-estimate samples for Adaption training.

No real patient data is used — hospital names, bill numbers, items and
amounts are all invented. Each sample is labelled 1 (flag) when its total
does not match the line items, its date is in the future, or it carries an
off-books payment instruction; 0 otherwise.

Usage:  python3 scoring/generate_dataset.py [count] [out.jsonl]
"""
from __future__ import annotations

import json
import random
import sys
from datetime import date, timedelta

ITEMS = ["Consultation", "Surgery", "ICU charges", "Medicines", "Lab tests", "Room charges", "Anaesthesia"]
HOSPITALS = ["Apollo Hospitals Chennai", "Fortis Malar Chennai", "Sunshine Hospitals"]
LABELS = ["heart surgery", "appendicitis", "fracture care", "dialysis"]


def make_sample(rng: random.Random, index: int, flag: bool) -> dict:
    items = rng.sample(ITEMS, rng.randint(2, 4))
    amounts = [rng.randrange(2000, 60000, 100) for _ in items]
    total = sum(amounts)
    bill = f"BILL-{1000 + index}"
    day = date(2026, 12, 15) - timedelta(days=rng.randint(0, 20))
    text = (
        f"Hospital: {rng.choice(HOSPITALS)}\n"
        f"Bill No: {bill}\n"
        f"Date: {day.day:02d}/{day.month:02d}/{day.year}\n"
        f"Treatment: {rng.choice(LABELS)}\n"
    )
    for item, amount in zip(items, amounts):
        text += f"{item}: ₹{amount:,}\n"
    if flag:
        kind = rng.choice(["total", "future", "cash"])
        if kind == "total":
            total += rng.choice([-15000, 12000, 25000])
            text += f"Total: ₹{total:,}\n"
        elif kind == "future":
            text += f"Total: ₹{total:,}\n"
            text = text.replace(f"Date: {day.day:02d}/{day.month:02d}/{day.year}",
                                "Date: 20/01/2027")
        else:
            text += f"Total: ₹{total:,}\nCash only. Please pay outside the hospital.\n"
    else:
        text += f"Total: ₹{total:,}\n"
    return {"text": text, "label": 1 if flag else 0, "bill_number": bill}


def main() -> None:
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 200
    out = sys.argv[2] if len(sys.argv) > 2 else "scoring/synthetic_dataset.jsonl"
    rng = random.Random(27)
    with open(out, "w") as fh:
        for i in range(count):
            fh.write(json.dumps(make_sample(rng, i, flag=(i % 3 == 0))) + "\n")
    print(f"wrote {count} synthetic samples -> {out} (every 3rd labelled flag)")


if __name__ == "__main__":
    main()
