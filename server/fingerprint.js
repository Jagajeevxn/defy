// Keyed bill fingerprint: HMAC-SHA256 over the normalised bill identity
// (hospital ID, bill number, amount in paise). The key is held by the
// TrustTrail service only — a trusted component we are explicit about.
// Partners send the three fields; the service returns the fingerprint and
// whether it is already claimed. This is what makes the duplicate check
// work across platforms without exposing bill details to other sites.
const crypto = require("crypto");

const KEY = process.env.TRUSTTRAIL_FINGERPRINT_KEY || "trusttrail-demo-key-change-me";

function normalize(hospitalId, billNumber) {
  return `${String(hospitalId).trim().toUpperCase()}|${String(billNumber).trim().toUpperCase()}`;
}

function fingerprint(hospitalId, billNumber, amountPaise) {
  const amount = Math.round(Number(amountPaise));
  if (!hospitalId || !billNumber || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("hospitalId, billNumber and a positive amountPaise are required");
  }
  return crypto.createHmac("sha256", KEY).update(`${normalize(hospitalId, billNumber)}|${amount}`).digest("hex");
}

module.exports = { fingerprint };
