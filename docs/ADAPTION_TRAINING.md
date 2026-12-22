# Adaption — estimate-check model

**Goal:** flag hospital estimates whose total does not match the line
items, whose date is in the future, or that carry cash-only / off-books
instructions. A human makes the final decision — the model only flags.

## Data (synthetic only)
Never train on real patient records. `scoring/generate_dataset.py`
creates invented hospitals, bill numbers and amounts:

```bash
python3 scoring/generate_dataset.py 500 scoring/synthetic_dataset.jsonl
# every 3rd sample is labelled 1 (flag): altered total, future date, or cash-only
```

Upload the JSONL to Adaption via the DeFy'27 referral link (1,250 free
credits), train a text classifier, then set:

```
ADAPTION_API_KEY=...
ADAPTION_MODEL_ID=...
```

`scoring/adaption_client.py` calls the model and falls back to the
local rule model (`scoring/model.py`) on any error or when keys are
unset, so the demo never breaks. The same fallback logic runs in
`server/index.js` (`POST /api/documents/check`) and in the frontend.
