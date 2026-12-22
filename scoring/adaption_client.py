"""Adaption integration for TrustTrail estimate checks.

Production path (Defy'27 Adaption bounty): train a model on Adaption with
SYNTHETIC hospital estimates (see generate_dataset.py — never real patient
data), labelled by whether the total matches the line items and whether
off-books instructions appear. Call it here; fall back to the local model
in model.py when ADAPTION_API_KEY / ADAPTION_MODEL_ID are unset or the
call fails. A human makes the final verification decision either way.

Configure via .env:
    ADAPTION_API_KEY=...      (from the DeFy'27 referral link)
    ADAPTION_MODEL_ID=...      (your trained model on Adaption)
"""
from __future__ import annotations

import json
import os
import urllib.request

from model import Check, check_estimate_text

ADAPTION_API_URL = os.environ.get(
    "ADAPTION_API_URL", "https://adaptionlabs.ai/api/v1/models/{model_id}/predict"
)


def check_with_adaption(text: str, today=None) -> Check:
    api_key = os.environ.get("ADAPTION_API_KEY")
    model_id = os.environ.get("ADAPTION_MODEL_ID")
    if not api_key or not model_id:
        return check_estimate_text(text, today=today)  # local fallback

    try:
        payload = json.dumps({"input": text}).encode()
        req = urllib.request.Request(
            ADAPTION_API_URL.format(model_id=model_id),
            data=payload,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode())
        return Check(
            ok=bool(data.get("ok", True)),
            flags=list(data.get("flags", [])),
            bill_number=data.get("bill_number"),
            hospital=data.get("hospital"),
            total=data.get("total"),
            line_items=list(data.get("line_items", [])),
            source="adaption",
        )
    except Exception as exc:  # never break the check on a network/API error
        print(f"[adaption] falling back to local model: {exc}")
        return check_estimate_text(text, today=today)


if __name__ == "__main__":
    import sys
    print(check_with_adaption(open(sys.argv[1]).read()))
