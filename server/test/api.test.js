const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");

const PORT = 3101;
const BASE = `http://127.0.0.1:${PORT}`;
let proc;

async function api(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, text };
}

before(async () => {
  proc = spawn("node", ["server/index.js"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("API did not start");
});
after(() => proc.kill());

test("health + verifiers", async () => {
  const h = await api("GET", "/api/health");
  assert.equal(h.status, 200);
  const v = await api("GET", "/api/verifiers");
  assert.equal(v.body.length, 2);
});

test("campaign requires consent", async () => {
  const r = await api("POST", "/api/campaigns", { familyName: "X", hospitalId: "HOSP-001", billNumber: "B1", amountPaise: 1000, surplusRule: "REFUND_DONORS" });
  assert.equal(r.status, 400);
});

test("duplicate bill is rejected (409)", async () => {
  const r = await api("POST", "/api/campaigns", { familyName: "Y", hospitalId: "HOSP-001", billNumber: "BILL-100", amountPaise: 4500000, surplusRule: "REFUND_DONORS", consent: true });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.includes("duplicate"), true);
});

test("full lifecycle: draft -> verified -> live -> funded -> paid -> used -> closed", async () => {
  const created = await api("POST", "/api/campaigns", { familyName: "Test Family", hospitalId: "HOSP-001", billNumber: "BILL-TEST-1", amountPaise: 100000, surplusRule: "HOSPITAL_ADJUST", consent: true, hospitalName: "Apollo Hospitals Chennai" });
  assert.equal(created.status, 201);
  const id = created.body.id;

  const early = await api("POST", `/api/campaigns/${id}/live`, {});
  assert.equal(early.status, 422); // must verify first

  const verified = await api("POST", `/api/campaigns/${id}/verify`, { verifierId: "HOSP-001" });
  assert.equal(verified.body.status, "VERIFIED");

  const live = await api("POST", `/api/campaigns/${id}/live`, {});
  assert.equal(live.body.status, "LIVE");

  const d1 = await api("POST", `/api/campaigns/${id}/donate`, { amountPaise: 60000, donorUpi: "donor@okhdfc", idempotencyKey: "k1" });
  assert.equal(d1.body.campaign.status, "LIVE");
  const dup = await api("POST", `/api/campaigns/${id}/donate`, { amountPaise: 60000, donorUpi: "donor@okhdfc", idempotencyKey: "k1" });
  assert.equal(dup.body.duplicate, true);

  const d2 = await api("POST", `/api/campaigns/${id}/donate`, { amountPaise: 40000, donorUpi: "other@okaxis", idempotencyKey: "k2" });
  assert.equal(d2.body.campaign.status, "FUNDED");

  const paid = await api("POST", `/api/campaigns/${id}/pay-hospital`, { amountPaise: 100000 });
  assert.equal(paid.body.status, "PAID");

  const used = await api("POST", `/api/campaigns/${id}/receipt`, {});
  assert.equal(used.body.status, "USED");

  const closed = await api("POST", `/api/campaigns/${id}/close`, {});
  assert.equal(closed.body.status, "CLOSED");
});

test("badge + fingerprint lookup for partners", async () => {
  const dup = await api("POST", "/api/duplicate-check", { hospitalId: "hosp-001", billNumber: "bill-100", amountPaise: 4500000 });
  assert.equal(dup.status, 200);
  assert.equal(dup.body.duplicate, true); // case-insensitive normalisation
  const lookup = await api("GET", `/api/verify/${dup.body.fingerprint}`);
  assert.equal(lookup.body.claimed, true);
  assert.equal(lookup.body.campaignId, 1);
  const badge = await fetch(`${BASE}/api/badge/1.svg`);
  assert.equal(badge.status, 200);
  assert.match(await badge.text(), /TrustTrail verified/);
});

test("document check flags a line-item mismatch", async () => {
  const r = await api("POST", "/api/documents/check", { text: "Bill No: A-12. Consultation ₹5,000. Surgery ₹40,000. Total ₹60,000." });
  assert.equal(r.body.ok, false);
  assert.match(r.body.flags.join(" "), /sum to/);
});
