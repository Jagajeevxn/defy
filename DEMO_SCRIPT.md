# KAMAI — 3-minute demo script (Defy'27)

## Setup (before presenting)
```bash
npm install
npm test                              # contracts: 9 passing
python3 -m unittest discover -s scoring   # scoring: 5 passing
npm run frontend                      # http://localhost:8080
```
Optional on-chain: `npx hardhat node` (terminal 1), `npm run deploy:local` (terminal 2).

## Script

**0:00 — Problem (30s)**
"Arjun rides for three apps, earns ₹25,000 a month, and still pays 3% *a day*
to borrow ₹5,000. Banks see no salary slip. CIBIL sees nothing. His income
exists — it's just not *provable* to anyone who isn't the app that paid him."

**0:30 — Worker demo (60s)**
Open the Worker demo. "Upload a statement. Our model scores cadence,
volatility, recency and diversity — the same features we train on Adaption.
Arjun: ISS 778. Priya, one lumpy client: 691, capped by her worst month.
Karthik, three weeks old: 622 — a starter loan until he builds history.
No magic number, the formula is open."

**1:30 — The chain (45s)**
"The oracle attests income + ISS on-chain for 90 days — only a hash of the
statement. The pool lends 1–2× income at 12–24% APR. When the platform
escrows his next payout, the loan settles itself. No collateral, no chasing,
and Arjun's credit history follows him to any lender."

**2:15 — Money & close (45s)**
"Workers pay interest instead of 300% APR. Lenders earn yield. Platforms pay
half a percent for escrow and credit APIs. DeFi track, built for
BharatLiquid's INR stablecoin rails. KAMAI: your earnings, your credit."
