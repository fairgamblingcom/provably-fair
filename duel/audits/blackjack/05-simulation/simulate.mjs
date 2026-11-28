// Simulates Blackjack card draws with real HMAC draws and tests every card against 1/52 (chi-squared). Run: node duel/audits/blackjack/05-simulation/simulate.mjs [cards]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS, card } from "../../../provably-fair/cards.mjs";
import { perfectPairs } from "../../../provably-fair/blackjack.mjs";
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
const count = Number(process.argv[2] ?? 1_000_000);
const pp = (27 * 1 + 11 * 1 + 7 * 2) / 52;

// 50 cards per nonce (cursor 0 to 49), a fresh random server seed every 1,000 nonces, client seed "fg-simulation".
// Each 50-card draw is one hand: its first and third card settle a Perfect Pairs bet, tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Array(52).fill(0);
const hands = Math.floor(count / 50);
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (hands / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let firstCard = null;
let serverSeed = "";
for (let n = 0; n < count; n++) {
  if (n % 50_000 === 0) serverSeed = randomBytes(32).toString("hex");
  const drawnCard = card(serverSeed, "fg-simulation", Math.floor(n / 50) % 1000, n % 50);
  seen[CARDS.indexOf(drawnCard)] += 1;
  if (n % 50 === 0) firstCard = drawnCard;
  if (n % 50 === 2) {
    paidOut += perfectPairs(firstCard, drawnCard).multiplier;
    const hand = Math.floor(n / 50) + 1;
    while (checkpoints.length && hand === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / hand });
  }
}
// Chi-squared of the 52 cards against count/52 each; 87.97 is the 0.1 % critical value at 51 degrees of freedom.
let chi2 = 0;
for (const s of seen) chi2 += (s - count / 52) ** 2 / (count / 52);
const pass = chi2 < 87.97;
const sigma = Math.sqrt((27 ** 2 * 1 + 11 ** 2 * 1 + 7 ** 2 * 2) / 52 - pp ** 2);
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ cards: count, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 51, criticalAt0_1Percent: 87.97, pass }, perCard: Object.fromEntries(CARDS.map((c, i) => [c, seen[i]])), convergence: { setting: "Perfect Pairs side bet, rounds are hands (the first and third card of each 50-card draw)", exactRtp: pp, sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: CARDS, observed: seen, expected: CARDS.map(() => count / 52) } }, null, 2) + "\n");
console.log(`simulation        ${count.toLocaleString("en-US")} cards, chi-squared ${chi2.toFixed(1)} on 51 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
