"""KAMAI Income Stability Score (ISS) — local, dependency-free model.

Reads a UPI / bank-statement CSV with columns: date,amount,source
(amounts in INR, positive = credit to the worker). Computes the features a
lender actually cares about — level, cadence, volatility, recency and
source diversity — and maps them to an ISS in 0..1000, a loan multiple of
monthly income and a tier APR. This is the fallback / transparency layer:
the production model is trained on Adaption (see adaption_client.py), but
the same feature definitions are used, so the on-chain attestation is
auditable either way.

Design notes
------------
* Income is bucketed by calendar month; months with no statement rows do
  not count (we never invent income).
* ISS = 1000 * (0.40*cadence + 0.30*stability + 0.20*recency + 0.10*diversity)
      cadence:   1 - min(CV of gaps between income days, 1)
                 (a rider paid daily and a client paying on the 15th are
                 both cadence-regular; a worker paid only when remembered
                 is not)
      stability: 1 - min(coefficient of variation of monthly totals, 1)
      recency:   how recently income last arrived (decays over 90 days)
      diversity: Herfindahl-style spread across payment sources
* History penalty: fewer than 3 months of statements scale the ISS down
  (0.55 + 0.15 per month, capped at 1.0) — new workers start smaller.
* Loan cap guardrail: cap = min(multiple * avg monthly income,
  2.5 * smallest monthly total) so one huge month cannot inflate the cap.
* Tiering mirrors the Solidity contract exactly:
      ISS >= 700 -> 2.0x monthly income, 12% APR
      ISS >= 500 -> 1.5x, 18% APR
      ISS >= 400 -> 1.0x, 24% APR
      ISS <  400 -> no loan
"""
from __future__ import annotations

import csv
import io
import statistics
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime

MIN_ISS = 400


@dataclass
class Score:
    iss: int
    monthly_income: float  # average monthly credit, INR
    months_observed: int
    active_days_ratio: float
    monthly_cv: float  # coefficient of variation of monthly totals
    max_multiple: float  # e.g. 2.0
    apr_pct: float  # e.g. 12.0
    eligible: bool
    loan_cap: float = 0.0  # INR, after the min-month guardrail
    features: dict = field(default_factory=dict)

    def __str__(self) -> str:  # pragma: no cover - display helper
        return (
            f"ISS {self.iss}/1000 | avg monthly income ₹{self.monthly_income:,.0f} "
            f"| {self.months_observed} months | max loan "
            f"₹{self.loan_cap:,.0f} @ {self.apr_pct:.0f}% APR "
            f"| {'ELIGIBLE' if self.eligible else 'NOT ELIGIBLE'}"
        )


def _parse_rows(text: str):
    rows = []
    reader = csv.DictReader(io.StringIO(text.strip()))
    for raw in reader:
        try:
            d = datetime.strptime(raw["date"].strip(), "%Y-%m-%d").date()
            amount = float(raw["amount"])
        except (KeyError, TypeError, ValueError):
            continue
        if amount <= 0:  # only credits count as income
            continue
        rows.append({"date": d, "amount": amount, "source": (raw.get("source") or "unknown").strip().lower()})
    return rows


def tier_for(iss: int) -> tuple[float, float, bool]:
    if iss >= 700:
        return 2.0, 12.0, True
    if iss >= 500:
        return 1.5, 18.0, True
    if iss >= MIN_ISS:
        return 1.0, 24.0, True
    return 0.0, 0.0, False


def score_csv_text(text: str, today: date | None = None) -> Score:
    """Score a statement CSV (text). `today` is injectable for tests."""
    today = today or date.today()
    rows = _parse_rows(text)
    if not rows:
        return Score(iss=0, monthly_income=0.0, months_observed=0, active_days_ratio=0.0,
                     monthly_cv=1.0, max_multiple=0.0, apr_pct=0.0, eligible=False)

    monthly: dict[tuple[int, int], float] = defaultdict(float)
    active_days: set[date] = set()
    for r in rows:
        monthly[(r["date"].year, r["date"].month)] += r["amount"]
        active_days.add(r["date"])

    totals = sorted(monthly.values())
    monthly_income = statistics.fmean(totals)
    cv = (statistics.pstdev(totals) / monthly_income) if len(totals) > 1 and monthly_income else 0.0

    days = sorted(active_days)
    gaps = [(b - a).days for a, b in zip(days, days[1:])]
    if len(gaps) > 1 and statistics.fmean(gaps) > 0:
        gap_cv = statistics.pstdev(gaps) / statistics.fmean(gaps)
    else:
        gap_cv = 0.0
    cadence = max(1.0 - min(gap_cv, 1.0), 0.0)
    stability = max(1.0 - min(cv, 1.0), 0.0)

    days_since = max((today - max(active_days)).days, 0)
    recency = max(1.0 - days_since / 90.0, 0.0)

    counts = Counter(r["source"] for r in rows)
    hhi = sum((c / len(rows)) ** 2 for c in counts.values())  # 1.0 = single source
    diversity = 1.0 - hhi

    raw_iss = 1000 * (0.40 * cadence + 0.30 * stability + 0.20 * recency + 0.10 * diversity)
    history_factor = min(1.0, 0.55 + 0.15 * len(totals))
    iss = max(0, min(1000, round(raw_iss * history_factor)))
    multiple, apr, eligible = tier_for(iss)
    loan_cap = round(min(monthly_income * multiple, 2.5 * min(totals)), 2) if eligible else 0.0

    return Score(
        iss=iss,
        monthly_income=round(monthly_income, 2),
        months_observed=len(totals),
        active_days_ratio=round(len(days) / max((max(days) - min(days)).days + 1, 1), 3),
        monthly_cv=round(cv, 3),
        max_multiple=multiple,
        apr_pct=apr,
        eligible=eligible,
        loan_cap=loan_cap,
        features={"cadence": round(cadence, 3), "recency": round(recency, 3),
                  "diversity": round(diversity, 3), "history_factor": round(history_factor, 2),
                  "sources": dict(counts)},
    )


def score_csv_file(path: str, today: date | None = None) -> Score:
    with open(path, newline="") as fh:
        return score_csv_text(fh.read(), today=today)
