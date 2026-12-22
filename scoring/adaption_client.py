"""Adaption integration for KAMAI scoring.

Production path (Defy'27 Adaption bounty): train a model on Adaption with
labelled gig-worker income series (features -> default / repayment outcome),
then call it here. Until a trained model exists — or when ADAPTION_API_KEY
is unset — this falls back to the transparent local model in model.py, so
the demo and the on-chain attestation flow never break.

Configure via .env:
    ADAPTION_API_KEY=...      (from the Defy'27 referral link)
    ADAPTION_MODEL_ID=...      (your trained model on Adaption)

The endpoint below is the Adaption inference API shape; adjust the URL /
payload if Adaption's console exposes a different route for your model.
Nothing in this module is required for the hackathon demo to run.
"""
from __future__ import annotations

import json
import os
import urllib.request

from model import Score, score_csv_text

ADAPTION_API_URL = os.environ.get(
    "ADAPTION_API_URL", "https://adaptionlabs.ai/api/v1/models/{model_id}/predict"
)


def score_with_adaption(csv_text: str, today=None) -> Score:
    """Score via Adaption when configured, else via the local model."""
    api_key = os.environ.get("ADAPTION_API_KEY")
    model_id = os.environ.get("ADAPTION_MODEL_ID")
    if not api_key or not model_id:
        return score_csv_text(csv_text, today=today)  # local fallback

    try:
        payload = json.dumps({
            "input": csv_text,
            "features": ["monthly_income", "cv", "regularity", "recency", "diversity"],
        }).encode()
        req = urllib.request.Request(
            ADAPTION_API_URL.format(model_id=model_id),
            data=payload,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode())
        iss = int(data["iss"])  # Adaption model returns ISS in 0..1000
        from model import tier_for
        multiple, apr, eligible = tier_for(iss)
        return Score(
            iss=max(0, min(1000, iss)), monthly_income=float(data.get("monthly_income", 0.0)),
            months_observed=int(data.get("months_observed", 0)), active_days_ratio=0.0,
            monthly_cv=0.0, max_multiple=multiple, apr_pct=apr, eligible=eligible,
            features={"source": "adaption", "raw": data},
        )
    except Exception as exc:  # never break scoring on a network/API error
        print(f"[adaption] falling back to local model: {exc}")
        return score_csv_text(csv_text, today=today)


if __name__ == "__main__":
    import sys
    print(score_with_adaption(open(sys.argv[1]).read()))
