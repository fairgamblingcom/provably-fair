// Simulates real shoes and tests the ranks of the first four cards with chi-squared; writes simulation.json. Usage: node rainbet/audits/blackjack/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { shoe } from "../../../provably-fair/blackjack.mjs";
import { writeSimulationChart } from "../../../../simulation-chart.mjs";

// A run without an argument writes its files and draws the charts. A run with an argument only prints its result,
// so a short test run never replaces the full result on file.
const keep = process.argv.length <= 2;
const save = (file, text) => { if (keep) writeFileSync(file, text); };
process.on("exit", (code) => {
  if (keep) writeSimulationChart(new URL("simulation.json", import.meta.url));
  // The rounds are random, so the test fails in a small share of runs even when everything is right.
  if (code) console.log("A single failed run can be chance. A real fault fails on every run: run it again.");
});

const audit = fileURLToPath(new URL("../", import.meta.url));
const rounds = Number(process.argv[2] ?? 1_000_000);
const value = (card) => (card[0] === "A" ? 1 : "TJQK".includes(card[0]) ? 10 : Number(card[0]));
const total = (cards) => { const t = cards.reduce((a, c) => a + value(c), 0); const soft = cards.some((c) => c[0] === "A") && t + 10 <= 21; return { t: soft ? t + 10 : t, soft }; };
const natural = (cards) => cards.length === 2 && total(cards).t === 21;

// Simulation: real shoes from fresh random server seeds (a new one every 1,000 nonces). Chi-squared of the ranks of
// the first four cards against 1/13 each. Running RTP of the simple strategy played in the session (below), with split
// of aces and eights (aces one card each, no resplit, double after split allowed), insurance never taken.
function decide(cards, up, canDouble, canSplit) {
  const { t, soft } = total(cards);
  const u = up[0] === "A" ? 11 : value(up);
  if (canSplit && cards.length === 2 && cards[0][0] === cards[1][0] && (cards[0][0] === "A" || cards[0][0] === "8")) return "Split";
  let a;
  if (soft) a = t >= 19 || (t === 18 && u <= 8) ? "Stand" : "Hit";
  else if (t >= 17) a = "Stand";
  else if (t >= 13) a = u <= 6 ? "Stand" : "Hit";
  else if (t === 12) a = u >= 4 && u <= 6 ? "Stand" : "Hit";
  else if (t === 11) a = "Double";
  else if (t === 10) a = u <= 9 ? "Double" : "Hit";
  else if (t === 9) a = u >= 3 && u <= 6 ? "Double" : "Hit";
  else a = "Hit";
  return a === "Double" && !canDouble ? "Hit" : a;
}
function round(cards) {
  let k = 4;
  const draw = () => cards[k++];
  const dealer = [cards[1], cards[3]];
  const first = [cards[0], cards[2]];
  if (natural(dealer)) return natural(first) ? 1 : 0;
  if (natural(first)) return 2.5;
  let hands = [{ cards: first, bet: 1, done: false }];
  if (decide(first, dealer[0], true, true) === "Split") {
    const aces = first[0][0] === "A";
    hands = [{ cards: [first[0], draw()], bet: 1, done: aces }, { cards: [first[1], draw()], bet: 1, done: aces }];
  }
  for (const h of hands) {
    while (!h.done && total(h.cards).t < 21) {
      const a = decide(h.cards, dealer[0], h.cards.length === 2, false);
      if (a === "Stand") break;
      h.cards.push(draw());
      if (a === "Double") { h.bet = 2; break; }
    }
  }
  if (hands.some((h) => total(h.cards).t <= 21)) while (total(dealer).t < 17) dealer.push(draw());
  const d = total(dealer).t;
  let paid = 0, staked = 0;
  for (const h of hands) { staked += h.bet; const p = total(h.cards).t; if (p <= 21) paid += d > 21 || p > d ? 2 * h.bet : p === d ? h.bet : 0; }
  return 1 + paid - staked;
}
const started = Date.now();
const counts = new Float64Array(13);
const R = "A23456789TJQK";
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, sq = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const cards = shoe(serverSeed, "fg-simulation", n % 1000, 16);
  for (let i = 0; i < 4; i++) counts[R.indexOf(cards[i][0])] += 1;
  const x = round(cards);
  paid += x; sq += x * x;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const mean = paid / rounds;
const sigma = Math.sqrt(sq / rounds - mean * mean);
const expected = Array.from({ length: 13 }, () => (4 * rounds) / 13);
let chi2 = 0;
counts.forEach((c, k) => { chi2 += (c - expected[k]) ** 2 / expected[k]; });
const df = 12;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass, note: "Ranks of the first four cards of each round; the four cards of one round are drawn without replacement, which makes the test slightly conservative" },
      convergence: { setting: "The simple strategy played in the session: split aces and eights, double 9 against 3 to 6, 10 against 2 to 9, 11 always, hard 12 to 16 stand against a low up card, soft 18 stand against 2 to 8, insurance never", exactRtp: null, exactRtpNote: "No exact value is computed for this strategy; the exact values for basic strategy are in 04-rtp-payouts/rtp-main.json", simulatedRtp: mean, sigma, sigmaSource: "simulation", points: convergence },
      counts: { outcomes: [...R].map((r) => `rank ${r}`), observed: [...counts], expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}; session strategy ${(mean * 100).toFixed(2)}% ± ${((1.96 * sigma) / Math.sqrt(rounds) * 100).toFixed(2)}`);

if (!pass) process.exit(1);
