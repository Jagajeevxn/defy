# KAMAI — pitch (one page)

## The problem
India has 7M+ gig workers (delivery riders, freelancers, quick-commerce
pickers). They earn ₹15,000–₹30,000/month, but they have no salary slip
and no CIBIL score. Banks won't lend; the apps that will charge **300%+
APR** on daily-loan products. A rider's income history is also trapped:
switch platforms and their credit record starts from zero.

## The solution
**KAMAI turns a UPI statement into verifiable on-chain credit.**

1. Worker uploads a statement CSV → AI scores income stability (ISS).
2. An oracle attests income + ISS on-chain (only the statement's hash is stored).
3. Worker borrows up to 1–2× monthly income at 12–24% APR — no collateral.
4. Delivery platforms escrow the next payout; the loan auto-settles.

## Why blockchain
Without a chain, every lender must trust one company's database, escrow
depends on the platform remembering to deduct, and credit history is
trapped per-platform. On-chain, attestations are portable and tamper-evident,
the pool's accounting is public, and escrowed earnings are provably earmarked.

## Track & sponsors
**DeFi** (BharatLiquid) — INR-stablecoin lending pool, tiered by income risk.
**Adaption** — the ISS model is trained on Adaption (local fallback included).
**ElevenLabs** — voice-first onboarding in English / Hindi / Tamil.
**Crouton Digital** — infra credits for hosting the scoring API.

## Business
Workers pay interest (12–24%, vs 300%+ today). Lenders earn yield. Platforms
pay 0.5% SaaS for the escrow + credit API. NBFCs/aggregators buy wholesale
access to underwritten gig-worker credit. A worker who repays builds a
portable on-chain credit history — the moat.

## What we built for Defy'27
- `KamaiLendingPool.sol` — deposits, ISS-tiered borrowing, interest-first
  repayment, escrowed-earnings settlement. **9 passing tests.**
- `IncomeAttestation.sol` — oracle attestations with expiry and revocation.
- `scoring/` — dependency-free ISS model + Adaption client + 3 personas.
- `frontend/` — interactive demo with live scoring and voice onboarding.
