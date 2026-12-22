// KAMAI demo UI. Scoring mirrors scoring/model.py exactly:
// ISS = 1000*(0.40*cadence + 0.30*stability + 0.20*recency + 0.10*diversity) * historyFactor
const fmt = new Intl.NumberFormat("en-IN");
const money = (n) => "₹" + fmt.format(Math.round(n));

function mean(a) { return a.reduce((s, x) => s + x, 0) / a.length; }
function pstdev(a) { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); }

function scorePersona(p) {
  const totals = p.monthlyTotals;
  const cv = totals.length > 1 ? pstdev(totals) / mean(totals) : 0;
  const cadence = Math.max(1 - Math.min(p.gapCv, 1), 0);
  const stability = Math.max(1 - Math.min(cv, 1), 0);
  const raw = 1000 * (0.4 * cadence + 0.3 * stability + 0.2 * p.recency + 0.1 * p.diversity);
  const iss = Math.max(0, Math.min(1000, Math.round(raw * p.historyFactor)));
  let multiple = 0, apr = 0;
  if (iss >= 700) { multiple = 2.0; apr = 12; }
  else if (iss >= 500) { multiple = 1.5; apr = 18; }
  else if (iss >= 400) { multiple = 1.0; apr = 24; }
  const cap = multiple ? Math.min(mean(totals) * multiple, 2.5 * Math.min(...totals)) : 0;
  return { iss, cv, avg: mean(totals), multiple, apr, cap };
}

let current = window.PERSONAS[0];
const $ = (id) => document.getElementById(id);

function render() {
  const s = scorePersona(current);
  $("issValue").textContent = s.iss + "/1000";
  $("issBar").style.width = s.iss + "%";
  $("issTier").textContent = s.iss >= 700 ? "Top tier · 2.0× income @ 12% APR"
    : s.iss >= 500 ? "Mid tier · 1.5× income @ 18% APR"
    : s.iss >= 400 ? "Starter tier · 1.0× income @ 24% APR" : "Not eligible";
  $("fIncome").textContent = money(s.avg);
  $("fMonths").textContent = current.monthlyTotals.length;
  $("fCv").textContent = s.cv.toFixed(2);
  $("fCap").textContent = s.cap ? money(s.cap) : "—";
  $("fApr").textContent = s.apr ? s.apr + "%" : "—";
  const max = Math.max(...current.monthlyTotals);
  $("monthlyChart").innerHTML = current.monthlyTotals.map((v) =>
    `<div class="col" style="height:${Math.max(4, (v / max) * 100)}%"><span>${fmt.format(v)}</span></div>`).join("");
  $("loanSlider").max = Math.max(1000, Math.floor(s.cap / 500) * 500);
  updateCalc();
}

function updateCalc() {
  const s = scorePersona(current);
  const loan = +$("loanSlider").value, term = +$("termSlider").value;
  $("loanOut").textContent = money(loan);
  $("termOut").textContent = term + (term === 1 ? " month" : " months");
  const interest = loan * (s.apr / 100) * (term / 12);
  const emi = (loan + interest) / term;
  $("calcOut").textContent = s.iss < 400
    ? "This worker is below the minimum ISS of 400 — no loan. Improve cadence and history, then re-verify."
    : `Principal: ${money(loan)}\nInterest (${s.apr}% APR, ${term} mo): ${money(interest)}\nTotal repayable: ${money(loan + interest)}\nMonthly EMI: ${money(emi)}\nRepayment: auto-settled from escrowed next payout.`;
}

$("personaRow").innerHTML = window.PERSONAS.map((p, i) =>
  `<button data-i="${i}" class="${i === 0 ? "active" : ""}">${p.label}<br><small>${p.sub}</small></button>`).join("");
document.querySelectorAll("#personaRow button").forEach((b) => b.onclick = () => {
  document.querySelectorAll("#personaRow button").forEach((x) => x.classList.remove("active"));
  b.classList.add("active");
  current = window.PERSONAS[+b.dataset.i];
  $("txOut").textContent = "";
  render();
});
$("loanSlider").oninput = updateCalc;
$("termSlider").oninput = updateCalc;

$("applyBtn").onclick = () => {
  const s = scorePersona(current);
  const loan = +$("loanSlider").value;
  if (s.iss < 400) { $("txOut").textContent = "✗ Borrow reverted: ISS too low."; return; }
  if (loan > s.cap) { $("txOut").textContent = `✗ Borrow reverted: exceeds income-based cap (${money(s.cap)}).`; return; }
  const cfg = window.KAMAI_CONFIG || {};
  $("txOut").textContent = cfg.kamaiLendingPool
    ? `→ Would call KamaiLendingPool.borrow(${money(loan)}) on ${cfg.network}…`
    : `✓ Simulated: Borrowed(${money(loan)}) @ ${s.apr}% APR for ${current.label} (ISS ${s.iss}). Cap ${money(s.cap)} respected.`;
};

function updatePool() {
  const pool = +$("poolSlider").value, util = +$("utilSlider").value;
  $("utilOut").textContent = util + "%";
  const borrowed = pool * util / 100, liquid = pool - borrowed;
  const yieldPct = (borrowed * 0.16) / pool * 100; // blended ~16% APR on borrowed capital
  $("poolOut").textContent = `Pool: ${money(pool)} · Borrowed out: ${money(borrowed)} · Liquid: ${money(liquid)}\nBlended lender yield (illustrative, 16% APR on borrowed capital): ${yieldPct.toFixed(1)}% APY\nWithdrawals are capped at the liquid balance — escrowed earnings are never withdrawable.`;
}
$("poolSlider").oninput = updatePool;
$("utilSlider").oninput = updatePool;

const VOICE_TEXT = {
  "en-US": "Welcome to Kamai. Upload your UPI statement. We will score your income stability and show you loans at twelve to twenty four percent interest. No documents. No collateral. Your credit history stays yours.",
  "hi-IN": "Kamai me swagat hai. Apna UPI statement upload karein. Hum aapki aay ki sthirta ka score banayenge aur baarah se chaubis pratishat byaj par loan dikhayenge. Koi kagaz nahi. Koi guarantor nahi.",
  "ta-IN": "Kamai-il valkaten. Unnum UPI statement-ay upload pannunga. Unnum veettum sthirathai maarku seiya vendum. Yezhu solli.",
};
document.querySelectorAll(".voice button").forEach((b) => b.onclick = () => {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(VOICE_TEXT[b.dataset.lang]);
  u.lang = b.dataset.lang;
  speechSynthesis.speak(u);
});

render();
updatePool();
if ((window.KAMAI_CONFIG || {}).kamaiLendingPool) {
  $("modeLine").textContent = "Connected to " + window.KAMAI_CONFIG.network;
  $("contractLine").textContent = "KamaiLendingPool: " + window.KAMAI_CONFIG.kamaiLendingPool;
}
