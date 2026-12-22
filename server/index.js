// TrustTrail partner API — dependency-free Node http server.
// Money moves in rupees by UPI through a regulated partner (simulated here);
// this API records proof and enforces the same stage order as the contract.
// Start: npm run api   (http://localhost:3001)
const http = require("http");
const crypto = require("crypto");
const { fingerprint } = require("./fingerprint");
const { freshStore, SURPLUS_RULES } = require("./store");

const PORT = process.env.PORT || 3001;
const store = freshStore();

function send(res, status, body, type = "application/json") {
  const data = type === "application/json" ? JSON.stringify(body) : body;
  res.writeHead(status, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(data);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error("invalid JSON")); }
    });
    req.on("error", reject);
  });
}

function findCampaign(id) { return store.campaigns.get(Number(id)); }
function claimExists(fp) { return [...store.campaigns.values()].some((c) => c.fingerprint === fp && c.status !== "CANCELLED"); }
function pushTimeline(c, stage, note) { c.timeline.push({ stage, at: new Date().toISOString(), note }); }
function badState(res, c, expected) {
  return send(res, 422, { error: `campaign is ${c.status}, expected ${expected}` });
}

// Lightweight local document check (mirrors scoring/model.py). The Adaption
// model replaces this when ADAPTION_API_KEY is set; a human decides either way.
function checkDocument(text) {
  const flags = [];
  const billNo = /bill\s*(?:no|number|#)?\s*[:#]?\s*([A-Za-z0-9-]{3,})/i.exec(text);
  if (!billNo) flags.push("missing bill number");
  const amounts = [...text.matchAll(/₹\s*([\d,]+(?:\.\d{1,2})?)/g)].map((m) => Number(m[1].replace(/,/g, "")));
  if (amounts.length >= 2) {
    const total = Math.max(...amounts);
    const sum = amounts.slice(0, -1).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - total) > 1) flags.push(`line items sum to ₹${sum.toLocaleString("en-IN")} but total is ₹${total.toLocaleString("en-IN")}`);
  }
  const dateMatch = /(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(text);
  if (dateMatch) {
    const d = new Date(`${dateMatch[3]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[1].padStart(2, "0")}`);
    if (d > new Date()) flags.push("bill date is in the future");
  }
  return { ok: flags.length === 0, flags, billNumber: billNo ? billNo[1] : null, source: "local-fallback" };
}

async function handle(req, res) {
  if (req.method === "OPTIONS") return send(res, 204, "");
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;

  if (req.method === "GET" && path === "/api/health") return send(res, 200, { ok: true, service: "trusttrail-api" });
  if (req.method === "GET" && path === "/api/verifiers") return send(res, 200, [...store.verifiers.values()]);
  if (req.method === "GET" && path === "/api/campaigns") return send(res, 200, [...store.campaigns.values()]);
  if (req.method === "POST" && path === "/api/duplicate-check") {
    const body = await readJson(req).catch(() => null);
    if (!body) return send(res, 400, { error: "invalid JSON" });
    try {
      const fp = fingerprint(body.hospitalId, body.billNumber, body.amountPaise);
      return send(res, 200, { duplicate: claimExists(fp), fingerprint: fp });
    } catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (req.method === "POST" && path === "/api/documents/check") {
    const body = await readJson(req).catch(() => null);
    if (!body || typeof body.text !== "string" || !body.text.trim()) return send(res, 400, { error: "text is required" });
    return send(res, 200, checkDocument(body.text));
  }
  if (req.method === "POST" && path === "/api/campaigns") {
    const body = await readJson(req).catch(() => null);
    if (!body) return send(res, 400, { error: "invalid JSON" });
    if (body.consent !== true) return send(res, 400, { error: "family consent is required before a request can be raised" });
    if (!body.familyName || !body.hospitalId || !body.billNumber) return send(res, 400, { error: "familyName, hospitalId and billNumber are required" });
    if (!Number.isFinite(Number(body.amountPaise)) || Number(body.amountPaise) <= 0) return send(res, 400, { error: "amountPaise must be positive" });
    if (!SURPLUS_RULES.includes(body.surplusRule)) return send(res, 400, { error: `surplusRule must be one of ${SURPLUS_RULES.join(", ")}` });
    const fp = fingerprint(body.hospitalId, body.billNumber, body.amountPaise);
    if (claimExists(fp)) return send(res, 409, { error: "duplicate bill: this hospital bill is already being funded", fingerprint: fp });
    const id = store.nextId++;
    const campaign = {
      id, familyName: body.familyName, hospitalId: body.hospitalId,
      hospitalName: body.hospitalName || body.hospitalId, billNumber: body.billNumber,
      amountPaise: Math.round(Number(body.amountPaise)), raisedPaise: 0, paidPaise: 0,
      status: "DRAFT", surplusRule: body.surplusRule, verifierId: null,
      consentHash: "0x" + crypto.randomBytes(32).toString("hex"), fingerprint: fp,
      createdAt: new Date().toISOString(),
      timeline: [{ stage: "raised", at: new Date().toISOString(), note: "Family raised the request with consent" }],
    };
    store.campaigns.set(id, campaign);
    return send(res, 201, campaign);
  }

  const badge = path.match(/^\/api\/badge\/(\d+)\.svg$/);
  if (req.method === "GET" && badge) {
    const c = findCampaign(badge[1]);
    if (!c) return send(res, 404, { error: "campaign not found" });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="32"><rect width="220" height="32" rx="6" fill="#0b1220"/><text x="12" y="20" font-family="sans-serif" font-size="13" fill="#ffd166">✓ TrustTrail verified</text><text x="150" y="20" font-family="sans-serif" font-size="11" fill="#e8eef9">#${c.id} · ${c.status}</text></svg>`;
    return send(res, 200, svg, "image/svg+xml");
  }

  const m = path.match(/^\/api\/campaigns\/(\d+)(?:\/([a-z-]+))?$/);
  if (m) {
    const c = findCampaign(m[1]);
    if (!c) return send(res, 404, { error: "campaign not found" });
    const action = m[2];
    if (req.method === "GET" && !action) return send(res, 200, c);
    if (req.method !== "POST") return send(res, 405, { error: "method not allowed" });
    const body = await readJson(req).catch(() => ({}));

    if (action === "verify") {
      if (c.status !== "DRAFT") return badState(res, c, "DRAFT");
      const v = store.verifiers.get(body.verifierId);
      if (!v || !v.active) return send(res, 422, { error: "unknown or revoked verifier" });
      c.verifierId = body.verifierId; c.status = "VERIFIED";
      pushTimeline(c, "verified", `${v.name} confirmed the case and estimate`);
      return send(res, 200, c);
    }
    if (action === "live") {
      if (c.status !== "VERIFIED") return badState(res, c, "VERIFIED");
      c.status = "LIVE"; pushTimeline(c, "live", "Campaign opened for donations");
      return send(res, 200, c);
    }
    if (action === "donate") {
      if (!["LIVE", "FUNDED"].includes(c.status)) return badState(res, c, "LIVE");
      if (!Number.isFinite(Number(body.amountPaise)) || Number(body.amountPaise) <= 0) return send(res, 400, { error: "amountPaise must be positive" });
      const key = body.idempotencyKey || `${c.id}:${body.amountPaise}:${body.donorUpi || "anon"}`;
      if (store.processedDonations.has(key)) return send(res, 200, { duplicate: true, campaign: c });
      store.processedDonations.add(key);
      const paymentRef = "UPI-" + crypto.randomBytes(4).toString("hex").toUpperCase();
      c.raisedPaise += Math.round(Number(body.amountPaise));
      pushTimeline(c, "donation", `₹${(body.amountPaise / 100).toLocaleString("en-IN")} via ${paymentRef}`);
      if (c.raisedPaise >= c.amountPaise && c.status === "LIVE") {
        c.status = "FUNDED"; pushTimeline(c, "funded", "Target reached");
      }
      return send(res, 200, { paymentRef, campaign: c });
    }
    if (action === "pay-hospital") {
      if (c.status !== "FUNDED") return badState(res, c, "FUNDED");
      const amount = Number(body.amountPaise);
      if (!Number.isFinite(amount) || amount <= 0 || amount > c.amountPaise - c.paidPaise)
        return send(res, 400, { error: "amountPaise must be positive and not exceed the remaining target" });
      c.paidPaise += amount;
      if (c.paidPaise >= c.amountPaise) { c.status = "PAID"; pushTimeline(c, "paid", "Paid to the hospital"); }
      return send(res, 200, c);
    }
    if (action === "receipt") {
      if (c.status !== "PAID") return badState(res, c, "PAID");
      c.status = "USED"; pushTimeline(c, "used", "Hospital receipt recorded");
      return send(res, 200, c);
    }
    if (action === "close") {
      if (c.status !== "USED") return badState(res, c, "USED");
      c.status = "CLOSED"; pushTimeline(c, "closed", `Closed — surplus rule: ${c.surplusRule.replace(/_/g, " ")}`);
      return send(res, 200, c);
    }
    return send(res, 404, { error: "unknown action" });
  }

  const verifyPath = path.match(/^\/api\/verify\/([a-f0-9]{64})$/);
  if (req.method === "GET" && verifyPath) {
    const match = [...store.campaigns.values()].find((c) => c.fingerprint === verifyPath[1]);
    return send(res, 200, match ? { claimed: true, campaignId: match.id, status: match.status } : { claimed: false });
  }

  return send(res, 404, { error: "not found" });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => send(res, 500, { error: String(e.message || e) }));
});
if (require.main === module) server.listen(PORT, "0.0.0.0", () => console.log(`TrustTrail API on http://localhost:${PORT}`));
module.exports = { server, store };
