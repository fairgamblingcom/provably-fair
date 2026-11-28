// Simulates Video Poker deals with real HMAC draws and tests the card at each of the first 10 deck positions against 1/52 (chi-squared). Run: node duel/audits/video-poker/05-simulation/simulate.mjs [deals]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS } from "../../../provably-fair/cards.mjs";
import { PAYS, category, deck } from "../../../provably-fair/video-poker.mjs";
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
const deals = Number(process.argv[2] ?? 100_000);

// Exact mean and variance of "hold nothing": the five new cards are a uniform five-card hand, so enumerate all C(52, 5).
const started = Date.now();
const seen = Array.from({ length: 10 }, () => new Array(52).fill(0));
let exactHoldNothing = 0;
let exactSquares = 0;
{
  let count5 = 0;
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
    const won = category([CARDS[a], CARDS[b], CARDS[c], CARDS[d], CARDS[e]]);
    if (won) { exactHoldNothing += PAYS[won]; exactSquares += PAYS[won] ** 2; }
    count5 += 1;
  }
  exactHoldNothing /= count5;
  exactSquares /= count5;
}
const sigma = Math.sqrt(exactSquares - exactHoldNothing ** 2);
// A fresh random server seed every 1,000 nonces, client seed "fg-simulation". The return of holding nothing (positions
// 6 to 10 of the deck) is tracked at 40 log-spaced checkpoints.
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (deals / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < deals; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const d = deck(serverSeed, "fg-simulation", n % 1000);
  d.slice(0, 10).forEach((c, pos) => (seen[pos][CARDS.indexOf(c)] += 1));
  const won = category(d.slice(5, 10));
  if (won) paidOut += PAYS[won];
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// 10 positions × 51 degrees of freedom = 510; 609.4 is the 0.1 % critical value.
let chi2 = 0;
for (const row of seen) for (const s of row) chi2 += (s - deals / 52) ** 2 / (deals / 52);
const pass = chi2 < 609.4;
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ deals, seconds: (Date.now() - started) / 1000, test: "card at each of the first 10 positions of the shuffled deck against 1/52", chiSquared: { statistic: chi2, df: 510, criticalAt0_1Percent: 609.4, pass }, convergence: { setting: "Hold nothing, draw five new cards (positions 6 to 10 of the deck)", exactRtp: exactHoldNothing, sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: seen.flatMap((row, pos) => row.map((_, i) => `${pos + 1}:${CARDS[i]}`)), observed: seen.flat(), expected: seen.flat().map(() => deals / 52) } }, null, 2) + "\n");
console.log(`simulation        ${deals.toLocaleString("en-US")} deals, chi-squared ${chi2.toFixed(1)} on 510 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
