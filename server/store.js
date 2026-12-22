// In-memory store for the demo API. Production: Postgres + the on-chain
// registry as the source of truth for status; this module mirrors that shape.
const { fingerprint } = require("./fingerprint");

const SURPLUS_RULES = ["REFUND_DONORS", "HOSPITAL_ADJUST", "NGO_REDIRECT"];
const STATUSES = ["DRAFT", "VERIFIED", "LIVE", "FUNDED", "PAID", "USED", "CLOSED", "CANCELLED"];

function now() { return new Date().toISOString(); }

function seedCampaign(id, fields) {
  return {
    id,
    familyName: fields.familyName,
    hospitalId: fields.hospitalId,
    hospitalName: fields.hospitalName,
    billNumber: fields.billNumber,
    amountPaise: fields.amountPaise,
    raisedPaise: fields.raisedPaise || 0,
    paidPaise: fields.paidPaise || 0,
    status: fields.status,
    surplusRule: fields.surplusRule,
    verifierId: fields.verifierId || null,
    consentHash: "0x" + "c".repeat(64),
    fingerprint: fingerprint(fields.hospitalId, fields.billNumber, fields.amountPaise),
    createdAt: now(),
    timeline: fields.timeline || [],
  };
}

function freshStore() {
  const verifiers = new Map([
    ["HOSP-001", { id: "HOSP-001", name: "Apollo Hospitals Chennai", type: "HOSPITAL", active: true }],
    ["NGO-014", { id: "NGO-014", name: "Seva Foundation", type: "NGO", active: true }],
  ]);
  const campaigns = new Map();
  campaigns.set(1, seedCampaign(1, {
    familyName: "M. Rahman family", hospitalId: "HOSP-001", hospitalName: "Apollo Hospitals Chennai",
    billNumber: "BILL-100", amountPaise: 4500000, raisedPaise: 2700000, status: "LIVE",
    surplusRule: "REFUND_DONORS", verifierId: "HOSP-001",
    timeline: [
      { stage: "verified", at: now(), note: "Hospital confirmed case and estimate" },
      { stage: "live", at: now(), note: "Campaign opened for donations" },
    ],
  }));
  campaigns.set(2, seedCampaign(2, {
    familyName: "S. Devi family", hospitalId: "HOSP-001", hospitalName: "Apollo Hospitals Chennai",
    billNumber: "BILL-214", amountPaise: 2100000, raisedPaise: 0, status: "VERIFIED",
    surplusRule: "HOSPITAL_ADJUST", verifierId: "HOSP-001",
    timeline: [{ stage: "verified", at: now(), note: "Hospital confirmed case and estimate" }],
  }));
  campaigns.set(3, seedCampaign(3, {
    familyName: "K. Iyer family", hospitalId: "NGO-014", hospitalName: "Seva Foundation (via partner hospital)",
    billNumber: "BILL-88", amountPaise: 1800000, raisedPaise: 1800000, paidPaise: 0, status: "FUNDED",
    surplusRule: "NGO_REDIRECT", verifierId: "NGO-014",
    timeline: [
      { stage: "verified", at: now(), note: "NGO confirmed case and estimate" },
      { stage: "live", at: now(), note: "Campaign opened for donations" },
      { stage: "funded", at: now(), note: "Target reached" },
    ],
  }));
  return { verifiers, campaigns, nextId: 4, processedDonations: new Set() };
}

module.exports = { freshStore, SURPLUS_RULES, STATUSES };
