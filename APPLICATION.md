# Defy'27 — Application answers (copy-paste ready)

Project: **TrustTrail** · Track: **Public Goods** · Source: `docs/problem-statement.pdf`
(Round 1 brief prepared for the team, 22 Dec 2026 — the Round 1 answers below
follow that brief, and the build in this repo implements it.)

> Fields marked `[FILL IN: …]` need your personal details — no names, phone
> numbers, GitHub handles, ages or experience have been invented. Everything
> else is ready to paste.
>
> ⚠️ From the brief: deadlines disagree across listings (14 Dec / 24 Dec /
> 10 Jan). **Check Unstop today and plan to submit by 23 December.** Every
> member must sign up for BharatLiquid and Adaption through the DeFy'27
> links. Team size: 4–6 members. The final build must stay aligned with
> this Round 1 idea and track.

---

## A. Registration form

### 1. Team lead's Name and WhatsApp number. *
```
[FILL IN: Full name] — [FILL IN: WhatsApp number with country code, e.g. +91 98XXX XXXXX]
```

### 2. Which track are you applying for? *
```
Public Goods
```

### 3. What are you planning to build? Describe it in 2–3 lines. *
```
TrustTrail is a shared verification and tracking layer for emergency
fundraisers. A hospital or verified NGO signs to confirm the case, a keyed
bill fingerprint blocks the same bill being collected twice across
platforms, and every UPI donation, hospital payment and receipt is
recorded on a donor-visible timeline. Any crowdfunding site can embed a
“TrustTrail verified” badge linked to the on-chain record.
```

### 4. Why does your idea need blockchain? What breaks without it? *
```
On-chain: verifier identities, signed confirmations, a fingerprint of each
bill, payment and receipt proofs, campaign status and revocations. The
smart contract enforces the order of stages and blocks a second claim on
the same bill among participants. Without it, one company would control
the shared registry, could change history, and competing platforms would
have to trust it — checks would stay inside individual platforms and trust
would not travel.
```

### 5. Who would use or pay for this, and how could it make money? *
```
Donors give with more confidence and genuine families become easier to
trust; platforms share fraud checks. It is free for families. Platforms
pay a small fee per verification; CSR teams and insurers can pay for
audit reports. Grants support the start — beginning with medical cases at
a few hospitals, then disaster relief.
```

### 6. GitHub Links *
*(Profile links for all team members, separated by commas.)*
```
[FILL IN: https://github.com/<member-1>, https://github.com/<member-2>, …]
```

### 7. Your team's Web3 experience *
> ⚠️ Write only what is true — judges discount inflated claims. Pick the
> closest option and add one concrete fact (a deployed contract, a
> hackathon, a course, or honest "none yet").

**If the team is new to Web3:**
```
New to Web3, but not to building: we have built full-stack apps in
JavaScript and Python. For Defy'27 we learned Solidity and Hardhat
hands-on and shipped a tested registry contract (8 passing tests) with a
partner API, document-check model and a live demo. We chose Public Goods
to learn in public and take a real problem with us.
```

**If the team has hands-on experience:**
```
[FILL IN: e.g. "Two members have deployed Solidity contracts on testnets
and built dApps with ethers.js; one has worked on attestation tooling.
This project extends that work to emergency fundraising."] 
```

### 8. Can all members attend in person at VIT Chennai on both 9 and 10 Jan? *
> Only submit "Yes" if it is true for every member.
```
Yes — all team members will attend in person at VIT Chennai on both
9 and 10 January.
```

### 9. MLH Code of Conduct *
```
I agree to the MLH Code of Conduct: https://mlh.io/code-of-conduct
```
*(Tick the agreement checkbox in the form.)*

### 10. MLH data sharing. Privacy Policy (Optional)
```
[FILL IN: your choice — leave blank / decline if you prefer. The form
marks this optional. Privacy policy: https://github.com/MLH/mlh-policies/blob/main/privacy-policy.md]
```

### 11. MLH emails (optional)
```
[FILL IN: email address(es), or leave blank]
```

### 12. Age of each team member (Optional)
```
[FILL IN: e.g. Asha - 19, Ravi - 20]
```

### 13. Level of study and country of residence of each team member *
```
[FILL IN: e.g. Asha - Undergraduate (3rd year, 4-year programme), India; Ravi - Undergraduate (2nd year, 4-year programme), India]
```

---

## B. Round 1 — the five questions (from the brief)

### 1. What problem are you solving?
Patients, accident victims and disaster-hit families need money quickly.
Today they post on crowdfunding sites or share UPI codes on WhatsApp, with
hospital papers as proof. Donors cannot independently verify the papers,
know whether the same bill is being collected elsewhere, or see how the
money was used. Platform checks help, but they stay within that platform.

### 2. What is your solution?
TrustTrail is a verification and tracking layer for emergency fundraisers.
1. A family raises a request with consent.
2. The hospital or a verified NGO confirms the case and estimate with a digital signature.
3. The system checks whether that bill is already being funded on a connected platform.
4. Donors pay by UPI through a regulated payment partner, preferably straight to the hospital.
5. Each payment and each hospital receipt is recorded as proof.
6. Donors see a timeline: verified, funded, paid, used, closed.

Any fundraising site can show a "TrustTrail verified" badge that links to
this record. Surplus money follows a rule shown before donating.

### 3. How does it fit your track?
It is open infrastructure for identity, accountability and access.
Platforms, NGOs, hospitals and colleges can all build on the same
verification record. (Public Goods only — a team picks one track.)

### 4. How does Web3 contribute?
On-chain: verifier identities, signed confirmations, a fingerprint of
each bill, payment and receipt proofs, campaign status and revocations.
A smart contract enforces the order of stages and blocks a second claim
on the same bill among participants. Off-chain: names, medical records
and documents.

Without it, one company would control the shared registry, could change
history, and competing platforms would have to trust it.

### 5. Business value and real-world impact
Donors give with more confidence, genuine families become easier to trust,
and platforms share fraud checks. It is free for families. Platforms pay
a small fee per verification; CSR teams and insurers can pay for audit
reports. Grants support the start. We begin with medical cases at a few
hospitals, then add disaster relief.

---

## C. Judging-criteria self-check

| Criterion | Evidence in this repo |
|---|---|
| Innovation | Cross-platform duplicate check + portable verification — more than a donation tracker |
| Technical complexity | Attestations, contract state machine, keyed fingerprints, revocation, partner API, document checks |
| Feasibility | No crypto handling; one hospital-to-donor flow in 24 hours; simulated payments |
| Real-world impact | Faster trust in emergencies, less room for reuse of bills |
| Scalability & sustainability | More verifiers and platforms add value; verification fees |

## D. Honest limits (from the brief — judges will ask)
- **If the hospital lies?** Blockchain cannot prove truth. It shows *who
  signed*, so a bad verifier can be traced and revoked.
- **Urgent cases?** Show "verification pending" clearly; aim for quick
  hospital confirmation.
- **Why would platforms join?** Shared fraud checks lower their risk —
  this is the main assumption to test.
- **Changed bill number?** Possibly. The hospital signature is the main safeguard.
- **Privacy?** Consent first, no personal data on-chain. The fingerprint
  key is held by the service — a trusted part we admit. Review against
  India's data protection law before real use.
- **Who can't use it?** People at unverified hospitals or without phones;
  NGO volunteers can help them.
- **Why not crypto donations?** Crypto is not legal tender and is taxed
  heavily, and is not a permitted route for foreign contributions under
  FCRA. Money moves in rupees; the chain holds proof.

## E. Before you submit — checklist
- [ ] Replace every `[FILL IN: …]` with real details (personal data only).
- [ ] Check Unstop for the real deadline; submit by **23 December**.
- [ ] Every member signed up for BharatLiquid and Adaption via the DeFy'27 links.
- [ ] Confirm attendance is genuinely "Yes" for all members, 9–10 Jan, VIT Chennai.
- [ ] Tick the MLH Code of Conduct agreement.
- [ ] Push the repo and paste your team GitHub profile links (comma-separated) in field 6.
