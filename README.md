# KAMAI — Your earnings, your credit.

**Defy'27 · VIT Chennai · DeFi track** (BharatLiquid)

> India's gig workers earn ₹15,000–₹30,000 a month — but banks see no salary
> slip and no CIBIL score, so they borrow at **300%+ APR** from daily-loan
> apps. KAMAI turns a UPI statement into a verifiable on-chain income
> attestation and lends against *future earnings*: no collateral, no bank,
> no CIBIL.

![status](https://img.shields.io/badge/contracts-9%2F9%20tests%20passing-brightgreen) ![scoring](https://img.shields.io/badge/scoring-5%2F5%20tests%20passing-brightgreen)

## What it is

1. **Worker uploads a statement** (UPI / bank CSV). Only its `keccak256`
   hash goes on-chain — raw data never leaves the device.
2. **AI scores income stability** — an Income Stability Score (ISS, 0–1000)
   from cadence, monthly volatility, recency and source diversity.
   Production model trained on **Adaption**; a transparent local fallback
   ships in `scoring/model.py`.
3. **Oracle attests on-chain** — income + ISS, valid 90 days, revocable by
   the worker (`IncomeAttestation.sol`).
4. **Borrow collateral-free** — up to 1–2× monthly income at 12–24% APR
   from an INR-stablecoin pool (`KamaiLendingPool.sol`).
5. **Auto-repay** — delivery platforms escrow the next payout; the pool
   settles the loan itself. No chasing, no collateral.

## Quickstart

```bash
npm install

# Contracts (compiles with the solc npm package, so no solc binary download needed)
npm test                              # 9 passing

# Scoring (pure Python stdlib — no install)
python3 -m unittest discover -s scoring   # 5 passing
python3 scoring/demo.py

# Frontend demo
npm run frontend                     # http://localhost:8080

# Local chain + seeded demo deployment (terminal 2)
npx hardhat node
npm run deploy:local
```

> `npm test` compiles via `scripts/compile.js` (solc-js) because
> `binaries.soliditylang.org` is unreachable from some sandboxes. On a
> normal machine `npx hardhat compile` works identically.

## Architecture

| Piece | Path | Role |
|---|---|---|
| Lending pool | `contracts/KamaiLendingPool.sol` | Deposits, ISS-tiered borrowing, interest-first repayment, escrowed-earnings settlement, liquidity guards |
| Attestations | `contracts/IncomeAttestation.sol` | Oracle-only attestations (income, ISS, proof hash, expiry), worker revocation |
| Demo token | `contracts/MockINRToken.sol` | INR stablecoin stand-in (`INRt`) for local/Sepolia demos |
| Scoring | `scoring/model.py` | Dependency-free ISS model + tiering (mirrors the contract) |
| Adaption | `scoring/adaption_client.py` | Adaption inference with local fallback |
| Frontend | `frontend/` | Static demo: live scoring, loan & pool simulators, voice onboarding |
| Voice | `voice/onboarding-script.md` | EN/HI/TA onboarding scripts (ElevenLabs-ready) |
| Application | `APPLICATION.md` | Copy-paste answers for every Defy'27 form field + Round 1 |
| Pitch / demo | `PITCH.md`, `DEMO_SCRIPT.md` | One-pager and 3-minute demo script |

### ISS tiers (contract = model)

| ISS | Max loan | APR |
|---|---|---|
| 700+ | 2.0× monthly income | 12% |
| 500–699 | 1.5× | 18% |
| 400–499 | 1.0× | 24% |
| < 400 | — | no loan |

Guardrail: the oracle attests `loan_cap / multiple` as monthly income, so
the contract cap equals the scoring service's min-month guardrail
(`min(multiple × avg, 2.5 × worst month)`).

## Sponsor fit

- **BharatLiquid (DeFi)** — INR-stablecoin lending pool; risk-priced by ISS instead of collateral.
- **Adaption** — ISS model training (sign up via the Defy'27 referral link for 1,250 free credits; `ADAPTION_API_KEY` + `ADAPTION_MODEL_ID` in `.env`).
- **ElevenLabs** — voice-first onboarding in English/Hindi/Tamil (`voice/`); frontend uses the browser speech API until keys are added.
- **Crouton Digital** — infra credits for the scoring API.
- **Unity** — not targeted; KAMAI is a finance product, not a game.

## Roadmap (post-hackathon)

1. Sepolia deployment + real INR stablecoin integration (BharatLiquid).
2. Adaption model trained on labelled repayment outcomes; oracle signs
   Adaption predictions directly.
3. Platform pilot: one delivery aggregator escrowing payouts.
4. Lender risk dashboard (utilisation, delinquency by ISS tier).
5. Extend to freelancers, farmers and micro-merchants.

## Safety notes

Demo code, not production finance. The pool has no liquidation engine,
no oracle decentralisation and a mock token; a production version needs
audits, a real stablecoin, KYC/AML, and RBI-compliant lending partners.
No real money is handled by this repo.

## Team

Defy'27, VIT Chennai — team details go in `APPLICATION.md` (fields 1, 6,
12, 13) before submission.
