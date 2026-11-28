// Simulates Limbo rounds with real HMAC draws and tests the first 32 bits in 1,000 equal bins (chi-squared). Run: node duel/audits/limbo/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MAX, enumerate, result } from "../../../provably-fair/limbo.mjs";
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

// A fresh random server seed every 1,000 nonces, client seed "fg-simulation". The first 32 bits go into 1,000 equal
// bins; the return at target 2x is tracked at 40 log-spaced checkpoints.
const BINS = 1000;
const started = Date.now();
const seen = new Float64Array(BINS);
let won2 = 0;
let paidOut = 0;
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39)));
const convergence = [];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const r = result(serverSeed, "fg-simulation", n % 1000);
  seen[Math.floor((r.value * BINS) / MAX)] += 1;
  if (r.after >= 2) { won2 += 1; paidOut += 2; }
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// With 999 degrees of freedom chi-squared is close to normal: z = (chi² - df) / sqrt(2 df), pass when |z| < 3.
let chi2 = 0;
for (let b = 0; b < BINS; b++) chi2 += (seen[b] - rounds / BINS) ** 2 / (rounds / BINS);
const df = BINS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigma = 2 * Math.sqrt(enumerate(2).chance * (1 - enumerate(2).chance));
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, returnAt2: { rtp: (won2 / rounds) * 2, exact: enumerate(2).rtp }, convergence: { setting: "Target 2.00x", exactRtp: enumerate(2).rtp, sigma, sigmaSource: "exact", points: convergence }, counts: { observed: Array.from(seen), expected: Array.from({ length: BINS }, () => rounds / BINS) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
