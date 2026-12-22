"""TrustTrail estimate check — local, dependency-free fallback model.

Reads a hospital estimate / bill as plain text and flags inconsistencies a
human verifier should look at before signing: line items that do not sum
to the total, missing bill numbers, future-dated bills, non-positive
amounts, and cash-only / off-books payment instructions.

This is the transparency layer. The production model is trained on
Adaption (see adaption_client.py and generate_dataset.py — synthetic data
only, never real patient records). A human makes the final decision in
both cases; this module only ever *flags*, never approves.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date, datetime

BILL_RE = re.compile(r"bill\s*(?:no|number|#)?\s*[:#]?\s*([A-Za-z0-9-]{3,})", re.IGNORECASE)
AMOUNT_RE = re.compile(r"₹\s*([\d,]+(?:\.\d{1,2})?)")
DATE_RE = re.compile(r"(\d{1,2})[-/](\d{1,2})[-/](\d{4})")
HOSPITAL_RE = re.compile(r"hospital\s*[:\-]?\s*([A-Za-z0-9 &.'-]+)", re.IGNORECASE)
OFF_BOOKS = re.compile(r"\b(cash only|pay outside|do not pay|bring cash|outside the hospital)\b", re.IGNORECASE)


@dataclass
class Check:
    ok: bool
    flags: list[str] = field(default_factory=list)
    bill_number: str | None = None
    hospital: str | None = None
    total: float | None = None
    line_items: list[float] = field(default_factory=list)
    source: str = "local-fallback"

    def __str__(self) -> str:  # pragma: no cover - display helper
        status = "OK" if self.ok else "FLAG"
        return f"{status}: bill={self.bill_number} hospital={self.hospital} total={self.total} flags={self.flags}"


def check_estimate_text(text: str, today: date | None = None) -> Check:
    today = today or date.today()
    flags: list[str] = []

    bill = BILL_RE.search(text)
    if not bill:
        flags.append("missing bill number")
    hospital = HOSPITAL_RE.search(text)
    amounts = [float(m.replace(",", "")) for m in AMOUNT_RE.findall(text)]

    total = None
    line_items: list[float] = []
    if amounts:
        # Convention: the last ₹ figure is the stated total; the rest are
        # line items. A single figure is treated as the total.
        total = amounts[-1]
        line_items = amounts[:-1]
        if total <= 0:
            flags.append("total amount must be positive")
        if len(amounts) >= 2 and abs(sum(line_items) - total) > 1.0:
            flags.append(
                f"line items sum to ₹{sum(line_items):,.0f} but total is ₹{total:,.0f}"
            )
    else:
        flags.append("no ₹ amounts found")

    dm = DATE_RE.search(text)
    if dm:
        try:
            d = datetime(int(dm.group(3)), int(dm.group(2)), int(dm.group(1))).date()
            if d > today:
                flags.append("bill date is in the future")
        except ValueError:
            flags.append("unparseable bill date")

    if OFF_BOOKS.search(text):
        flags.append("cash-only / off-books payment instruction")

    return Check(
        ok=not flags,
        flags=flags,
        bill_number=bill.group(1) if bill else None,
        hospital=hospital.group(1).strip() if hospital else None,
        total=total,
        line_items=line_items,
    )


def check_estimate_file(path: str, today: date | None = None) -> Check:
    with open(path) as fh:
        return check_estimate_text(fh.read(), today=today)
