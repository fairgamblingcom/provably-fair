// Simulates Hilo card draws with real HMAC draws and tests every card against 1/52 (chi-squared). Run: node duel/audits/hilo/05-simulation/simulate.mjs [cards]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS, card, factor, guesses, rank, wins } from "../../../provably-fair/hilo.mjs";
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

// Exact return of the upper guess on a random start card: the mean over the 13 ranks of chance × factor.
let upperRtpSum = 0;
for (let r = 1; r <= 13; r++) upperRtpSum += (guesses(r).upper.ranks / 13) * factor(r, "upper");
const exactRtp = upperRtpSum / 13;

// 50 cards per nonce (cursor 0 to 49), a fresh random server seed every 1,000 nonces, client seed "fg-simulation".
// Each pair of cards is one round: start card, then the upper guess on the next card, tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Array(52).fill(0);
const pairs = Math.floor(count / 2);
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (pairs / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let startRank = 0;
let serverSeed = "";
for (let n = 0; n < count; n++) {
  if (n % 50_000 === 0) serverSeed = randomBytes(32).toString("hex");
  const drawnCard = card(serverSeed, "fg-simulation", Math.floor(n / 50) % 1000, n % 50);
  seen[CARDS.indexOf(drawnCard)] += 1;
  if (n % 2 === 0) startRank = rank(drawnCard);
  else {
    if (wins(startRank, "upper", rank(drawnCard))) paidOut += factor(startRank, "upper");
    const pair = (n + 1) / 2;
    while (checkpoints.length && pair === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / pair });
  }
}
// Chi-squared of the 52 cards against count/52 each; 87.97 is the 0.1 % critical value at 51 degrees of freedom.
let chi2 = 0;
const expected = count / 52;
for (const s of seen) chi2 += (s - expected) ** 2 / expected;
const pass = chi2 < 87.97;
let hiloSq = 0;
for (let r = 1; r <= 13; r++) hiloSq += (guesses(r).upper.ranks / 13) * factor(r, "upper") ** 2;
const sigma = Math.sqrt(hiloSq / 13 - exactRtp ** 2);
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ cards: count, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 51, criticalAt0_1Percent: 87.97, pass }, perCard: Object.fromEntries(CARDS.map((c, i) => [c, seen[i]])), convergence: { setting: "One guess, the upper one (Higher or Same, Higher on the ace, Same on the king), on a random start card; rounds are card pairs", exactRtp, sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: CARDS, observed: seen, expected: CARDS.map(() => expected) } }, null, 2) + "\n");
console.log(`simulation        ${count.toLocaleString("en-US")} cards, chi-squared ${chi2.toFixed(1)} on 51 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
