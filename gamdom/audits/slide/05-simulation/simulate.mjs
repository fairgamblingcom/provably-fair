// Simulates real HMAC rounds, tests num with one chi-squared test and tracks the RTP of target 2x, writes simulation.json. Usage: node gamdom/audits/slide/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ACCEPTED, HEAVY_BELOW, MODULUS, enumerate, result } from "../../../provably-fair/slide.mjs";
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

// Real HMAC rounds with a fresh random server seed for every 1,000 nonces. Pass or fail is one chi-squared test of
// num in 1,000 equal bins against the exact weights. The return at 2× and 1.01× is reported.
const BINS = 1000;
const started = Date.now();
const seen = new Float64Array(BINS);
let won2 = 0;
let won101 = 0;
// Reference setting for the convergence curve: target 2x, the payout of every round summed.
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
let paid = 0;
let next = 0;
const convergence = [];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const r = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  seen[Math.floor((r.num * BINS) / MODULUS)] += 1;
  if (r.multiplier >= 2) won2 += 1;
  if (r.multiplier >= 1.01) won101 += 1;
  if (r.multiplier >= 2) paid += 2;
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
// The nums below HEAVY_BELOW come from 233 accepted values each, the rest from 232.
const weightBelow = (x) => 233 * Math.min(x, HEAVY_BELOW) + 232 * Math.max(0, x - HEAVY_BELOW);
const expectedCounts = [];
let chi2 = 0;
for (let b = 0; b < BINS; b++) {
  const from = Math.ceil((b * MODULUS) / BINS);
  const to = Math.ceil(((b + 1) * MODULUS) / BINS);
  const expected = (rounds * (weightBelow(to) - weightBelow(from))) / ACCEPTED;
  expectedCounts.push(expected);
  chi2 += (seen[b] - expected) ** 2 / expected;
}
// With 999 degrees of freedom chi-squared is close to normal: z = (chi2 - df) / sqrt(2 df).
const df = BINS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    { rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, returnAt2: { rtp: (won2 / rounds) * 2, exact: enumerate(2).rtp }, returnAt1_01: { rtp: (won101 / rounds) * 1.01, exact: enumerate(1.01).rtp }, convergence: { setting: "Target 2x", exactRtp: enumerate(2).rtp, sigma: 2 * Math.sqrt(enumerate(2).chance * (1 - enumerate(2).chance)), sigmaSource: "exact", points: convergence }, counts: { observed: Array.from(seen), expected: expectedCounts } },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
