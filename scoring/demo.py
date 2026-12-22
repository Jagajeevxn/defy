"""Demo: score the three sample personas and show what the oracle would
attest on-chain. Run:  python3 scoring/demo.py

Attestation rule: the oracle attests `monthlyIncome` as loan_cap / multiple,
so the contract's cap (multiple x monthlyIncome) equals the guardrailed
loan_cap exactly — the min-month guardrail is enforced on-chain too.
"""
import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from model import score_csv_file  # noqa: E402

PERSONAS = {
    "Stable delivery rider (6 months, 3 platforms)": "stable_rider.csv",
    "Volatile freelancer (6 months, 1 client)": "volatile_freelancer.csv",
    "New worker (3 weeks)": "new_worker.csv",
}

if __name__ == "__main__":
    for label, fname in PERSONAS.items():
        s = score_csv_file(os.path.join(os.path.dirname(__file__), "sample_data", fname),
                           today=date(2027, 1, 5))
        print(f"\n{label}\n  {s}")
        if s.eligible:
            attested_income = s.loan_cap / s.max_multiple
            print(f"  -> oracle attests: monthlyIncome={attested_income:,.0f} INR, ISS={s.iss} "
                  f"(contract cap = {s.max_multiple}x x attested income = {s.loan_cap:,.0f} INR)")
        print(f"  features: {s.features}")
