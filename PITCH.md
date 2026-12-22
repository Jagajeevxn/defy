# TrustTrail — pitch (one page)

## The problem
Families raising money for medical emergencies, accidents and disasters
post on crowdfunding sites or share UPI codes on WhatsApp, with hospital
papers as proof. Donors cannot independently verify the papers, know
whether the same bill is being collected elsewhere, or see how the money
was used. Checks stay inside individual platforms — trust does not travel,
and genuine families can lose support to doubt.

## The solution
**TrustTrail is a shared proof layer for emergency fundraising.**
1. A family raises a request with consent.
2. The hospital or a verified NGO confirms the case and estimate with a digital signature.
3. A keyed bill fingerprint blocks a second claim on the same bill across platforms.
4. Donors pay by UPI through a regulated payment partner, preferably straight to the hospital.
5. Each payment and hospital receipt is recorded as proof.
6. Donors see a timeline: verified → funded → paid → used → closed.

Any fundraising site can embed a "TrustTrail verified" badge linked to
the on-chain record. Surplus follows a rule shown before donating.

## Why blockchain
On-chain: verifier identities, signed confirmations, bill fingerprints,
payment/receipt proofs, campaign status, revocations. The contract
enforces stage order and blocks duplicate claims. Without it, one company
controls the shared registry and could change history.

## Track & bounties
**Public Goods** — open infrastructure for identity, accountability and
access. **Adaption** — model that reads hospital estimates and flags
mismatched or altered fields (synthetic data only, human decides).
**ElevenLabs** — optional Tamil voice updates and consent explanation.
**Unity** — skipped; KAMAI-style games do not fit a trust product.

## Business
Free for families. Platforms pay a small fee per verification; CSR teams
and insurers pay for audit reports. Grants support the start. Begin with
medical cases at a few hospitals, then disaster relief.

## What we built for Defy'27
- `TrustTrailRegistry.sol` — verifier registry, campaign state machine,
  duplicate-bill blocking, revocation. **8 passing tests.**
- `server/` — partner API (duplicate check, badge, simulated UPI).
  **6 passing tests.**
- `scoring/` — estimate-check model + synthetic Adaption dataset.
  **5 passing tests.**
- `frontend/` — React demo: raise, verify, donate, track, duplicate demo.
