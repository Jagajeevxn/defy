# TrustTrail — 3-minute demo script (Defy'27)

## Setup (before presenting)
```bash
npm install
npm test                              # contracts: 8 passing
npm run api:test                      # partner API: 6 passing
python3 -m unittest discover -s scoring   # estimate check: 5 passing
npm run dev                           # http://localhost:8080
```

## Script

**0:00 — Problem (30s)**
"A family needs surgery money today. They post on a crowdfunding site
and share a UPI code on WhatsApp. A donor cannot check the hospital paper,
cannot tell if the same bill is being collected on three sites at once,
and never finds out if the money reached the hospital. Trust stops at
the platform border."

**0:30 — The flow (60s)**
Open Campaigns. "A family raises a request — consent first. The hospital
signs. Only then does it go live. Donors pay by UPI, and the timeline
moves: verified, funded, paid, used, closed. Every step is a proof a
donor can inspect, not a promise on a webpage."

**1:30 — The demo moment (45s)**
Raise a request for BILL-100. Then use 'Submit same bill on Platform B'.
"The second submission is rejected — the bill fingerprint is already
claimed. That is the whole product: one bill, one claim, everywhere."

**2:15 — Honest limits & close (45s)**
"The chain can't prove a hospital is honest — it shows who signed, so a
bad verifier can be traced and revoked. Money stays in rupees; the chain
holds proof. Public Goods: any platform, hospital or NGO can build on
the same record."
