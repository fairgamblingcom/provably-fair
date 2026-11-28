// Simulates Dice rolls with real HMAC draws and tests the 10,001 rolls against an even distribution (chi-squared). Run: node duel/audits/dice/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { OUTCOMES, multiplier, result, rtp, wins } from "../../../provably-fair/dice.mjs";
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
const rounds = Number(process.argv[2] ?? 10_000_000);

// Real HMAC rolls with a fresh random server seed every 1,000 nonces, client seed "fg-simulation", the 10,001 rolls in
// 10,001 bins. The return of Roll Under 50.00 is tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Uint32Array(OUTCOMES);
const reference = { direction: "under", target: 50 };
const referencePayout = multiplier(reference);
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const value = result(serverSeed, "fg-simulation", n % 1000).value;
  seen[value] += 1;
  if (wins(value, reference)) paidOut += referencePayout;
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// With 10,000 degrees of freedom chi-squared is close to normal: z = (chi² - df) / sqrt(2 df), pass when |z| < 3.
let chi2 = 0;
const expected = rounds / OUTCOMES;
for (let o = 0; o < OUTCOMES; o++) chi2 += (seen[o] - expected) ** 2 / expected;
const df = OUTCOMES - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const refChance = rtp(reference) / referencePayout;
const sigma = referencePayout * Math.sqrt(refChance * (1 - refChance));
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, convergence: { setting: "Roll Under 50.00", exactRtp: rtp(reference), sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: OUTCOMES }, (_, o) => (o / 100).toFixed(2)), observed: Array.from(seen), expected: Array.from({ length: OUTCOMES }, () => expected) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rolls, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
