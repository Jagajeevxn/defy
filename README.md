# TrustTrail — Prove it. Track it. Trust it.

**Defy'27 · VIT Chennai · Public Goods track**

> Families raising money for medical emergencies post on crowdfunding
> sites or share UPI codes on WhatsApp — and donors cannot verify the
> papers, spot the same bill being collected twice, or see how the money
> was used. TrustTrail is the shared proof layer: a hospital signs the
> case, a keyed bill fingerprint blocks duplicates across platforms, and
> every donation, payment and receipt lands on a donor-visible timeline.

![contracts](https://img.shields.io/badge/contracts-8%2F8%20tests%20passing-brightgreen) ![api](https://img.shields.io/badge/partner%20API-6%2F6%20tests%20passing-brightgreen) ![scoring](https://img.shields.io/badge/estimate%20check-5%2F5%20tests%20passing-brightgreen)

## What it is

1. **Family raises a request with consent.** Only a hash of the consent record goes on-chain.
2. **Hospital / verified NGO signs** confirmation of the case and estimate (role-based signatures).
3. **Duplicate check.** A keyed fingerprint of (hospital ID, bill number, amount) blocks a second claim on the same bill among participants.
4. **Donors pay by UPI** through a regulated payment partner (simulated in the demo), preferably straight to the hospital.
5. **Proof is recorded.** Each payment and hospital receipt is anchored on-chain.
6. **Donor timeline:** verified → funded → paid → used → closed. Surplus follows a rule shown before donating.

Any fundraising site can embed a **"TrustTrail verified"** badge linked
to the on-chain record. Money moves in rupees; the chain holds proof.

## Quickstart

```bash
npm install

# Contracts (compiles with the solc npm package — no solc binary download)
npm test                              # 8 passing

# Partner API (dependency-free Node)
npm run api:test                      # 6 passing
npm run api                           # http://localhost:3001

# Estimate-check model (pure Python stdlib)
python3 -m unittest discover -s scoring   # 5 passing
python3 scoring/generate_dataset.py 200  # synthetic Adaption training data

# Frontend (React + Vite)
npm run dev                           # http://localhost:8080
npm run build                         # production build

# Local chain + seeded demo deployment
npx hardhat node                      # terminal 1
npm run deploy:local                  # terminal 2
```

## Architecture

| Piece | Path | Role |
|---|---|---|
| Registry contract | `contracts/TrustTrailRegistry.sol` | Verifier registry, campaign state machine, duplicate-bill blocking, revocation |
| Partner API | `server/` | Duplicate check, badge, simulated UPI, document check — what other platforms call |
| Estimate check | `scoring/` | Document-check model + Adaption client + synthetic dataset generator |
| Frontend | `frontend/` | React demo: campaigns, raise, verify, donate, track, duplicate demo |
| Voice | `voice/onboarding-script.md` | EN/TA consent scripts (ElevenLabs-ready) |
| Application | `APPLICATION.md` | Copy-paste answers for every Defy'27 form field + Round 1 |
| Brief | `docs/problem-statement.pdf` | The Round 1 problem statement this implements |

### State machine (contract = API = frontend)

```
DRAFT → VERIFIED → LIVE → FUNDED → PAID → USED → CLOSED
DRAFT / VERIFIED / LIVE → CANCELLED (releases the bill claim)
```

### Fingerprints
Production: HMAC-SHA256 keyed with a service-held secret
(`server/fingerprint.js`, `TRUSTTRAIL_FINGERPRINT_KEY`) — a trusted
component we are explicit about. The contract's
`computeFingerprint()` gives the same deterministic value for demos and
tests, so the duplicate check is verifiable without trusting the service.

## Sponsor fit

- **Public Goods** — open infrastructure for identity, accountability and access.
- **Adaption** — estimate-check model trained on synthetic data (`docs/ADAPTION_TRAINING.md`).
- **ElevenLabs** — voice-first consent in English and Tamil (`voice/`).
- **Unity** — not targeted; a trust product, not a game.

## Safety & limits

Demo code, not production finance or medical infrastructure. No real
money or patient data is handled. Honest limits (see `APPLICATION.md` §D):
a chain cannot prove a hospital is truthful — it shows who signed, so a
bad verifier can be traced and revoked; the fingerprint key is held by
the service; privacy must be reviewed against India's data protection
law before real use.

## Team

Defy'27, VIT Chennai — team details go in `APPLICATION.md` before submission.
