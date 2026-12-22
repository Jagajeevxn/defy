// TrustTrail demo helpers. The browser fingerprint is SHA-256 of the
// normalised bill identity — the same idea as the keyed HMAC in
// server/fingerprint.js (the service-held key is what production adds).
export async function fingerprint(hospitalId, billNumber, amountPaise) {
  const data = new TextEncoder().encode(
    `${String(hospitalId).trim().toUpperCase()}|${String(billNumber).trim().toUpperCase()}|${Math.round(Number(amountPaise))}`
  );
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const fmtINR = (paise) => "₹" + (Number(paise) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 });
export const pct = (raised, target) => Math.min(100, Math.round((raised / target) * 100));

export const SURPLUS = {
  REFUND_DONORS: "Refund donors",
  HOSPITAL_ADJUST: "Adjust hospital bill",
  NGO_REDIRECT: "Redirect via NGO",
};

export const TIMELINE_STAGES = ["verified", "funded", "paid", "used", "closed"];

// Mirrors scoring/model.py (local fallback) — flags only, human decides.
export function checkEstimate(text) {
  const flags = [];
  if (!/bill\s*(?:no|number|#)?\s*[:#]?\s*[A-Za-z0-9-]{3,}/i.test(text)) flags.push("missing bill number");
  const amounts = [...text.matchAll(/₹\s*([\d,]+(?:\.\d{1,2})?)/g)].map((m) => Number(m[1].replace(/,/g, "")));
  if (!amounts.length) flags.push("no ₹ amounts found");
  else {
    const total = amounts[amounts.length - 1];
    if (total <= 0) flags.push("total amount must be positive");
    if (amounts.length >= 2) {
      const sum = amounts.slice(0, -1).reduce((a, b) => a + b, 0);
      if (Math.abs(sum - total) > 1) flags.push(`line items sum to ₹${sum.toLocaleString("en-IN")} but total is ₹${total.toLocaleString("en-IN")}`);
    }
  }
  const dm = /(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(text);
  if (dm) {
    const d = new Date(`${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`);
    if (d > new Date()) flags.push("bill date is in the future");
  }
  if (/\b(cash only|pay outside|do not pay|bring cash)\b/i.test(text)) flags.push("cash-only / off-books payment instruction");
  return { ok: flags.length === 0, flags };
}

export const SEED = [
  {
    id: 1, familyName: "M. Rahman family", hospitalId: "HOSP-001", hospitalName: "Apollo Hospitals Chennai",
    billNumber: "BILL-100", amountPaise: 4500000, raisedPaise: 2700000, paidPaise: 0,
    status: "LIVE", surplusRule: "REFUND_DONORS", verifierId: "HOSP-001",
    timeline: [
      { stage: "verified", note: "Hospital confirmed the case and estimate" },
      { stage: "live", note: "Campaign opened for donations" },
    ],
  },
  {
    id: 2, familyName: "S. Devi family", hospitalId: "HOSP-001", hospitalName: "Apollo Hospitals Chennai",
    billNumber: "BILL-214", amountPaise: 2100000, raisedPaise: 0, paidPaise: 0,
    status: "VERIFIED", surplusRule: "HOSPITAL_ADJUST", verifierId: "HOSP-001",
    timeline: [{ stage: "verified", note: "Hospital confirmed the case and estimate" }],
  },
  {
    id: 3, familyName: "K. Iyer family", hospitalId: "NGO-014", hospitalName: "Seva Foundation",
    billNumber: "BILL-88", amountPaise: 1800000, raisedPaise: 1800000, paidPaise: 0,
    status: "FUNDED", surplusRule: "NGO_REDIRECT", verifierId: "NGO-014",
    timeline: [
      { stage: "verified", note: "NGO confirmed the case and estimate" },
      { stage: "live", note: "Campaign opened for donations" },
      { stage: "funded", note: "Target reached" },
    ],
  },
];
