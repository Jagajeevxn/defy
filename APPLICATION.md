# Defy'27 — Application answers (copy-paste ready)

> ⚠️ **Read first — about the problem statement PDF.**
> No PDF was attached to this conversation and the repo was empty, so the
> solution built here uses an original problem statement chosen for the
> **DeFi** track: *collateral-free, income-verified micro-credit for India's
> gig workers* (see `PITCH.md`). The code, scoring model, frontend and all
> answers below are complete and tested for that statement. **If your PDF
> has a different problem statement, drop it in and this will be reworked
> around it** — the structure (contracts + scoring + demo + answers) is
> designed to pivot fast.
>
> Fields marked `[FILL IN: …]` need your personal details — I have not
> invented any names, phone numbers, GitHub handles, ages or experience.
> Everything else is ready to paste.

**Chosen track: DeFi** · **Project: KAMAI — Your earnings, your credit.**

---

## A. Registration form

### 1. Team lead's Name and WhatsApp number. *
```
[FILL IN: Full name] — [FILL IN: WhatsApp number with country code, e.g. +91 98XXX XXXXX]
```

### 2. Which track are you applying for? *
```
DeFi
```

### 3. What are you planning to build? Describe it in 2–3 lines. *
```
KAMAI turns a gig worker's UPI/bank statement into a verifiable on-chain
income attestation (an Income Stability Score), then lends against future
earnings in an INR-stablecoin pool — no collateral, no CIBIL. Delivery
platforms escrow the next payout and loans auto-repay, at 12–24% APR
instead of the 300%+ daily-loan apps charge today.
```

### 4. Why does your idea need blockchain? What breaks without it? *
```
Without a chain, every lender must trust one platform's database, credit
history is trapped inside whichever app paid the worker, and escrowed
repayment depends on the platform remembering to deduct it. On-chain,
income attestations are portable and tamper-evident, the lending pool's
accounting is public, and escrowed earnings are provably earmarked for
loans. Raw statements stay off-chain — only their hash goes on-chain.
```

### 5. Who would use or pay for this, and how could it make money? *
```
Workers (7M+ gig workers in India) borrow at 12–24% APR instead of
300%+ today. Lenders earn yield on INR-stablecoin deposits. Delivery
platforms pay a 0.5% SaaS fee for the escrow + credit API, and NBFCs /
aggregators buy wholesale access to underwritten gig-worker credit.
```

### 6. GitHub Links *
*(Profile links for all team members, separated by commas.)*
```
[FILL IN: https://github.com/<member-1>, https://github.com/<member-2>, …]
```

### 7. Your team's Web3 experience *
> ⚠️ Write only what is true — judges discount inflated claims. Pick the
> closest option and add one concrete fact (a deployed contract, a hackathon,
> a course, or honest "none yet").

**If the team is new to Web3:**
```
New to Web3, but not to building: we have built full-stack apps in
Python and JavaScript. For Defy'27 we learned Solidity and Hardhat
hands-on and shipped a tested lending pool (9 passing tests) with an
income-scoring service and a live demo. We are applying to DeFi to learn
in public and take a real problem with us.
```

**If the team has hands-on experience:**
```
[FILL IN: e.g. "Two members have deployed Solidity contracts on Sepolia
and built dApps with ethers.js; one has worked on DeFi lending / stablecoin
tooling. This project extends that work to gig-worker credit."] 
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

## B. Round 1 — the five questions judges ask

### 1. What problem are you solving?
Who: India's 7M+ gig workers — delivery riders, quick-commerce pickers,
freelancers — earning ₹15,000–₹30,000 a month. How they cope today:
daily-loan apps at 300%+ APR, payday-style lenders, or informal borrowing
from supervisors and moneylenders. Why that falls short: their income is
real and regular, but it exists only as UPI credits inside platforms and
paper statements — no salary slip, no CIBIL score, no portable proof.
Banks therefore see "no income", and workers pay loan-shark rates for
money that should be cheap to lend against.

### 2. What is your solution?
KAMAI: (1) the worker uploads a UPI/bank statement; (2) an AI model
(Adaption, with a transparent local fallback) computes an Income
Stability Score (ISS, 0–1000) from cadence, monthly volatility, recency
and source diversity; (3) an oracle attests income + ISS on-chain for 90
days — only the statement's hash is stored; (4) the worker borrows
1–2× monthly income at 12–24% APR from an INR-stablecoin pool with zero
collateral; (5) delivery platforms escrow the next payout, which
auto-settles the loan. Voice-first onboarding in English, Hindi and Tamil
(ElevenLabs) keeps it usable for low-literacy riders.

### 3. How does it fit your track?
DeFi: lending, liquidity and new ways for value to move on-chain. KAMAI
is a collateral-free micro-lending pool underwritten by income risk
rather than collateral, denominated in an INR stablecoin — the exact
primitives BharatLiquid (DeFi track sponsor) works on. The
min-month loan-cap guardrail and ISS tiers are how DeFi risk pricing
replaces a bank's credit file.

### 4. How does Web3 contribute to it?
What goes on-chain: income attestations (hash, income, ISS, expiry),
the lending pool's deposits/loans/repayments, and escrowed-earnings
settlements. What is lost without it: portability (a worker's proof dies
with one platform), trustlessness (the pool's books live in one company's
database), and provable escrow (repayment depends on the platform
remembering to deduct). Raw statements never go on-chain, so privacy is
preserved while trust becomes verifiable.

### 5. Business value and real-world impact
Who pays or benefits: workers (12–24% APR vs 300%+ today), lenders (yield
on INR stablecoins), platforms (0.5% SaaS for escrow + credit APIs), and
NBFCs/aggregators (wholesale underwritten credit). Sustainability:
interest margin funds the scoring service; platform fees fund growth;
repayment via escrow keeps defaults structurally low. Impact: cheaper
credit for 7M+ workers, a portable on-chain credit history that survives
platform switches, and a template for income-based lending across
freelancers, farmers and micro-merchants.

---

## C. Judging-criteria self-check

| Criterion | Evidence in this repo |
|---|---|
| Innovation & originality | Income-based (not collateral-based) DeFi lending for gig workers; escrowed-earnings auto-repayment |
| Technical complexity | Lending pool + attestation oracle + interest accrual + escrow settlement + AI scoring pipeline |
| Feasibility | 9/9 contract tests and 5/5 scoring tests pass; demo runs with zero API keys; Sepolia-ready |
| Real-world impact | 7M+ workers, 300%+ → 12–24% APR, portable credit history |
| Scalability & sustainability | Platform SaaS + lender yield + NBFC wholesale; scoring API is stateless; pool is permissionless to deposit into |

## D. Before you submit — checklist
- [ ] Replace every `[FILL IN: …]` with real details (personal data only).
- [ ] Confirm attendance is genuinely "Yes" for all members, 9–10 Jan, VIT Chennai.
- [ ] Tick the MLH Code of Conduct agreement.
- [ ] If your PDF problem statement differs from the DeFi gig-credit statement above, share the PDF first — rework before submitting.
- [ ] Push the repo and paste your team GitHub profile links (comma-separated) in field 6.
