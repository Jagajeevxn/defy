import { useEffect, useMemo, useState } from "react";
import { SEED, SURPLUS, TIMELINE_STAGES, checkEstimate, fingerprint, fmtINR, pct } from "./lib.js";

const TABS = ["Campaigns", "Raise a request", "Partner API", "How it works", "Why blockchain?"];

function Timeline({ campaign }) {
  const done = new Set(campaign.timeline.map((t) => t.stage));
  return (
    <ol className="timeline">
      {TIMELINE_STAGES.map((stage) => (
        <li key={stage} className={done.has(stage) ? "done" : ""}>
          <b>{stage}</b>
          <span>{campaign.timeline.find((t) => t.stage === stage)?.note || "pending"}</span>
        </li>
      ))}
    </ol>
  );
}

function CampaignCard({ c, onSelect }) {
  return (
    <article className="card" onClick={() => onSelect(c.id)}>
      <div className="row between">
        <h3>{c.familyName}</h3><span className={`badge ${c.status}`}>{c.status}</span>
      </div>
      <p className="muted">{c.hospitalName} · Bill {c.billNumber}</p>
      <div className="bar"><div style={{ width: `${pct(c.raisedPaise, c.amountPaise)}%` }} /></div>
      <p>{fmtINR(c.raisedPaise)} raised of {fmtINR(c.amountPaise)} · Surplus: {SURPLUS[c.surplusRule]}</p>
      <p className="muted small">Verified by {c.verifierId || "—"} · <code>fingerprint {c.fingerprint ? c.fingerprint.slice(0, 12) + "…" : "…"}</code></p>
    </article>
  );
}

export default function App() {
  const [tab, setTab] = useState("Campaigns");
  const [campaigns, setCampaigns] = useState([]);
  const [selected, setSelected] = useState(null);
  const [msg, setMsg] = useState("");
  const [donation, setDonation] = useState({ amount: "500", upi: "donor@okhdfc" });
  const [form, setForm] = useState({
    familyName: "", hospitalId: "HOSP-001", hospitalName: "Apollo Hospitals Chennai",
    billNumber: "", amount: "55000", surplusRule: "REFUND_DONORS", consent: false, estimate: "",
  });
  const [docCheck, setDocCheck] = useState(null);
  const [dupCheck, setDupCheck] = useState({ hospitalId: "HOSP-001", billNumber: "BILL-100", amount: "45000", result: null });
  const [lastRaised, setLastRaised] = useState(null);

  useEffect(() => {
    (async () => {
      const seeded = [];
      for (const s of SEED) seeded.push({ ...s, fingerprint: await fingerprint(s.hospitalId, s.billNumber, s.amountPaise) });
      setCampaigns(seeded);
    })();
  }, []);

  const current = campaigns.find((c) => c.id === selected);
  const update = (id, patch) => setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  async function raiseRequest(e, asDuplicate = false) {
    e.preventDefault();
    setMsg("");
    if (!form.consent) { setMsg("Consent is required before a request can be raised."); return; }
    const amountPaise = Math.round(Number(form.amount) * 100);
    if (!amountPaise || amountPaise <= 0) { setMsg("Enter a valid amount."); return; }
    const fp = await fingerprint(form.hospitalId, form.billNumber, amountPaise);
    if (campaigns.some((c) => c.fingerprint === fp && c.status !== "CANCELLED")) {
      setMsg(`✗ Rejected: bill ${form.billNumber} (${form.hospitalId}) is already being funded — fingerprint ${fp.slice(0, 16)}… is claimed. This is the cross-platform duplicate check.`);
      return;
    }
    const id = Math.max(0, ...campaigns.map((c) => c.id)) + 1;
    const campaign = {
      id, familyName: form.familyName || "Unnamed family", hospitalId: form.hospitalId,
      hospitalName: form.hospitalName, billNumber: form.billNumber, amountPaise,
      raisedPaise: 0, paidPaise: 0, status: "DRAFT", surplusRule: form.surplusRule,
      verifierId: null, fingerprint: fp,
      timeline: [{ stage: "raised", note: "Family raised the request with consent" }],
    };
    setCampaigns((prev) => [...prev, campaign]);
    setLastRaised(campaign);
    setMsg(asDuplicate
      ? "✓ Submitted (this was the duplicate attempt — it passed only because you changed a field)."
      : `✓ Request raised as campaign #${id} (DRAFT). Next: the hospital signs confirmation.`);
    setTab("Campaigns");
    setSelected(id);
  }

  function donate() {
    if (!current) return;
    const amountPaise = Math.round(Number(donation.amount) * 100);
    if (!amountPaise || amountPaise <= 0) { setMsg("Enter a donation amount."); return; }
    if (!["LIVE", "FUNDED"].includes(current.status)) { setMsg(`Campaign is ${current.status} — donations only while LIVE/FUNDED.`); return; }
    const raisedPaise = current.raisedPaise + amountPaise;
    const patch = {
      raisedPaise,
      timeline: [...current.timeline, { stage: "donation", note: `${fmtINR(amountPaise)} via simulated UPI ${donation.upi}` }],
    };
    if (raisedPaise >= current.amountPaise && current.status === "LIVE") {
      patch.status = "FUNDED";
      patch.timeline.push({ stage: "funded", note: "Target reached" });
    }
    update(current.id, patch);
    setMsg(`✓ Simulated UPI donation of ${fmtINR(amountPaise)} recorded (payment ref UPI-${Math.random().toString(16).slice(2, 10).toUpperCase()}).`);
  }

  const stageAction = {
    verify: () => update(current.id, { status: "VERIFIED", verifierId: current.hospitalId,
      timeline: [...current.timeline, { stage: "verified", note: `${current.hospitalName} confirmed the case and estimate` }] }),
    live: () => update(current.id, { status: "LIVE",
      timeline: [...current.timeline, { stage: "live", note: "Campaign opened for donations" }] }),
    "pay-hospital": () => update(current.id, { status: "PAID", paidPaise: current.amountPaise,
      timeline: [...current.timeline, { stage: "paid", note: "Paid to the hospital via UPI partner" }] }),
    receipt: () => update(current.id, { status: "USED",
      timeline: [...current.timeline, { stage: "used", note: "Hospital receipt recorded" }] }),
    close: () => update(current.id, { status: "CLOSED",
      timeline: [...current.timeline, { stage: "closed", note: `Closed — surplus rule: ${SURPLUS[current.surplusRule]}` }] }),
  };

  async function runDupCheck() {
    const fp = await fingerprint(dupCheck.hospitalId, dupCheck.billNumber, Math.round(Number(dupCheck.amount) * 100));
    const hit = campaigns.find((c) => c.fingerprint === fp && c.status !== "CANCELLED");
    setDupCheck((d) => ({ ...d, result: hit ? { duplicate: true, campaign: hit } : { duplicate: false } }));
  }

  const speak = (lang, text) => {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u);
  };

  return (
    <div>
      <header className="topbar">
        <div className="logo">TrustTrail <span>· Defy'27 · Public Goods</span></div>
        <nav>{TABS.map((t) => <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>)}</nav>
      </header>

      <section className="hero">
        <h1>Prove it. Track it.<br />Trust it.</h1>
        <p>Families raising money for medical emergencies post on crowdfunding sites or share UPI codes on WhatsApp — and donors cannot verify the papers, spot the same bill being collected twice, or see how the money was used. <b>TrustTrail</b> is the shared proof layer: a hospital signs the case, the bill fingerprint blocks duplicates across platforms, and every donation, payment and receipt lands on a donor-visible timeline.</p>
        <div className="stats">
          <div><b>1</b><span>Shared registry, not per-platform checks</span></div>
          <div><b>0</b><span>Patient data on-chain (hashes only)</span></div>
          <div><b>₹0</b><span>Cost to families</span></div>
          <div><b>UPI</b><span>Money in rupees; chain holds proof</span></div>
        </div>
      </section>

      {msg && <p className="msg" role="status">{msg}</p>}

      {tab === "Campaigns" && (
        <section className="panel">
          <h2>Campaigns</h2>
          {!current && <div className="grid">{campaigns.map((c) => <CampaignCard key={c.id} c={c} onSelect={setSelected} />)}</div>}
          {current && (
            <div className="panel">
              <button className="ghost" onClick={() => setSelected(null)}>← All campaigns</button>
              <div className="row between"><h3>Campaign #{current.id} — {current.familyName}</h3><span className={`badge ${current.status}`}>{current.status}</span></div>
              <p className="muted">{current.hospitalName} · Bill {current.billNumber} · Surplus rule: <b>{SURPLUS[current.surplusRule]}</b></p>
              <p className="muted small">Fingerprint: <code>{current.fingerprint}</code></p>
              <p>{fmtINR(current.raisedPaise)} raised of {fmtINR(current.amountPaise)} ({pct(current.raisedPaise, current.amountPaise)}%) · Paid to hospital: {fmtINR(current.paidPaise)}</p>
              <Timeline campaign={current} />
              <div className="actions">
                {current.status === "DRAFT" && <button onClick={() => stageAction.verify()}>Hospital signs confirmation</button>}
                {current.status === "VERIFIED" && <button onClick={() => stageAction.live()}>Go live</button>}
                {(current.status === "LIVE" || current.status === "FUNDED") && (
                  <span className="donate">
                    <input value={donation.amount} onChange={(e) => setDonation({ ...donation, amount: e.target.value })} inputMode="numeric" aria-label="Donation amount in rupees" />
                    <input value={donation.upi} onChange={(e) => setDonation({ ...donation, upi: e.target.value })} aria-label="UPI id" />
                    <button onClick={donate}>Donate (simulated UPI)</button>
                  </span>
                )}
                {current.status === "FUNDED" && <button onClick={() => stageAction["pay-hospital"]()}>Pay hospital</button>}
                {current.status === "PAID" && <button onClick={() => stageAction.receipt()}>Record hospital receipt</button>}
                {current.status === "USED" && <button onClick={() => stageAction.close()}>Close campaign</button>}
              </div>
              <p className="muted small">Demo buttons stand in for the hospital, NGO and payment-partner signatures enforced by <code>TrustTrailRegistry.sol</code>.</p>
            </div>
          )}
        </section>
      )}

      {tab === "Raise a request" && (
        <section className="panel">
          <h2>Raise a request</h2>
          <p className="muted">Consent first. The document check flags inconsistencies — a human verifier makes the final decision.</p>
          <form onSubmit={(e) => raiseRequest(e)}>
            <label>Family name <input value={form.familyName} onChange={(e) => setForm({ ...form, familyName: e.target.value })} required /></label>
            <label>Hospital / NGO
              <select value={form.hospitalId} onChange={(e) => setForm({ ...form, hospitalId: e.target.value, hospitalName: e.target.value === "NGO-014" ? "Seva Foundation" : "Apollo Hospitals Chennai" })}>
                <option value="HOSP-001">Apollo Hospitals Chennai (HOSP-001)</option>
                <option value="NGO-014">Seva Foundation (NGO-014)</option>
              </select>
            </label>
            <label>Bill number <input value={form.billNumber} onChange={(e) => setForm({ ...form, billNumber: e.target.value })} required placeholder="e.g. BILL-100" /></label>
            <label>Amount needed (₹) <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="numeric" required /></label>
            <label>Surplus rule (shown before donating)
              <select value={form.surplusRule} onChange={(e) => setForm({ ...form, surplusRule: e.target.value })}>
                {Object.entries(SURPLUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="check"><input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> I consent to verification of this case by the hospital / NGO.</label>
            <div className="voice">
              <h3>Consent explanation (voice-first)</h3>
              <button type="button" onClick={() => speak("en-US", "Your hospital will sign to confirm this case. We will only show a fingerprint of the bill, never your medical records. If money is left over, it will follow the rule shown before anyone donates.")}>▶ English</button>
              <button type="button" onClick={() => speak("ta-IN", "Unnum asupathri indha vizhavai urutchae seyyum. Unnum medical records on-chain eduthukkuvendam. Muthalaiyum meedhu, kashu surplus vilaiyin mukkiyam vazhi seyyum.")}>▶ தமிழ்</button>
            </div>
            <label>Hospital estimate (paste to run the document check)
              <textarea rows={5} value={form.estimate} onChange={(e) => setForm({ ...form, estimate: e.target.value })} placeholder={"Hospital: Apollo Hospitals Chennai\nBill No: BILL-100\nConsultation: ₹5,000\nSurgery: ₹40,000\nTotal: ₹45,000"} />
            </label>
            <button type="button" onClick={() => setDocCheck(checkEstimate(form.estimate))}>Check estimate</button>
            {docCheck && <p className={docCheck.ok ? "ok" : "warn"}>{docCheck.ok ? "✓ No inconsistencies found." : "⚠ Flags: " + docCheck.flags.join("; ")}</p>}
            <div className="actions">
              <button type="submit">Submit request</button>
              {lastRaised && <button type="button" onClick={(e) => { e.preventDefault(); setForm((f) => ({ ...f, hospitalId: lastRaised.hospitalId, billNumber: lastRaised.billNumber, amount: String(lastRaised.amountPaise / 100) })); setMsg("Now submit the same bill again — the duplicate check should reject it."); }}>Submit same bill on “Platform B”</button>}
            </div>
          </form>
        </section>
      )}

      {tab === "Partner API" && (
        <section className="panel">
          <h2>Partner API</h2>
          <p>Any crowdfunding site calls <code>POST /api/duplicate-check</code> before listing a campaign, and embeds the verified badge. Run it locally with <code>npm run api</code>.</p>
          <div className="grid2">
            <div className="card">
              <h3>Duplicate-check playground</h3>
              <label>Hospital ID <input value={dupCheck.hospitalId} onChange={(e) => setDupCheck({ ...dupCheck, hospitalId: e.target.value })} /></label>
              <label>Bill number <input value={dupCheck.billNumber} onChange={(e) => setDupCheck({ ...dupCheck, billNumber: e.target.value })} /></label>
              <label>Amount (₹) <input value={dupCheck.amount} onChange={(e) => setDupCheck({ ...dupCheck, amount: e.target.value })} /></label>
              <button onClick={runDupCheck}>Check</button>
              {dupCheck.result && <p className={dupCheck.result.duplicate ? "warn" : "ok"}>{dupCheck.result.duplicate ? `✗ Duplicate — already campaign #${dupCheck.result.campaign.id} (${dupCheck.result.campaign.status})` : "✓ Not claimed — safe to list."}</p>}
            </div>
            <div className="card">
              <h3>“TrustTrail verified” badge</h3>
              <div className="badge-preview">✓ TrustTrail verified · #1 · LIVE</div>
              <pre>{`<img src="https://api.trusttrail.example/api/badge/1.svg" alt="TrustTrail verified">`}</pre>
              <p className="muted small">The badge links to the on-chain record, not to a platform page.</p>
            </div>
          </div>
          <h3>Endpoints</h3>
          <pre>{`POST /api/campaigns                    raise (consent required)
POST /api/campaigns/:id/verify        hospital / NGO signs
POST /api/campaigns/:id/live          open for donations
POST /api/campaigns/:id/donate        simulated UPI donation
POST /api/campaigns/:id/pay-hospital  FUNDED -> PAID
POST /api/campaigns/:id/receipt       PAID -> USED
POST /api/campaigns/:id/close         USED -> CLOSED
POST /api/duplicate-check             fingerprint + claimed?
GET  /api/verify/:fingerprint         partner lookup
GET  /api/badge/:id.svg               embeddable badge`}</pre>
        </section>
      )}

      {tab === "How it works" && (
        <section className="panel">
          <h2>How it works</h2>
          <ol className="steps">
            <li><b>Family raises a request with consent.</b> Only a hash of the consent record goes on-chain.</li>
            <li><b>Hospital or verified NGO signs.</b> Role-based signatures confirm the case and estimate.</li>
            <li><b>Duplicate check.</b> The keyed bill fingerprint blocks a second claim on the same bill across platforms.</li>
            <li><b>Donors pay by UPI</b> through a regulated partner — preferably straight to the hospital.</li>
            <li><b>Proof is recorded.</b> Each payment and hospital receipt is anchored on-chain.</li>
            <li><b>Donor timeline:</b> verified → funded → paid → used → closed. Surplus follows the rule shown before donating.</li>
          </ol>
          <p>Stack: React web app · Node partner API · Solidity on Polygon Amoy · signed attestations · encrypted file storage. Demo payments are simulated; money never moves on-chain.</p>
        </section>
      )}

      {tab === "Why blockchain?" && (
        <section className="panel">
          <h2>Why blockchain? What breaks without it?</h2>
          <table>
            <tr><th>On-chain</th><th>What breaks without it</th></tr>
            <tr><td>Verifier identities &amp; signed confirmations</td><td>Checks stay inside one platform's database — trust does not travel.</td></tr>
            <tr><td>Bill fingerprints</td><td>The same bill can be collected for on several platforms at once.</td></tr>
            <tr><td>Payment &amp; receipt proofs, campaign status, revocations</td><td>One company controls the shared registry and could change history.</td></tr>
          </table>
          <p>Off-chain: names, medical records and documents. Honest limits: a blockchain cannot prove a hospital is telling the truth — it shows <i>who signed</i>, so a bad verifier can be traced and revoked. Privacy is reviewed against India's data protection law before real use.</p>
          <h3>Business</h3>
          <ul>
            <li><b>Free for families.</b></li>
            <li><b>Platforms</b> pay a small fee per verification — shared fraud checks lower their risk.</li>
            <li><b>CSR teams &amp; insurers</b> pay for audit reports.</li>
            <li><b>Grants</b> support the start; begin with medical cases at a few hospitals, then disaster relief.</li>
          </ul>
        </section>
      )}

      <footer>
        <p><b>TrustTrail</b> · Defy'27, VIT Chennai · Public Goods · <code>contracts/TrustTrailRegistry.sol</code> · <code>server/</code> · <code>scoring/</code></p>
        <p>Run <code>npm test</code>, <code>npm run api:test</code> and <code>python3 -m unittest discover -s scoring</code>. Contracts are demo code — no real money or patient data.</p>
      </footer>
    </div>
  );
}
