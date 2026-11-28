// Simulates real HMAC drops on 16 rows, tests the 17 buckets with one chi-squared test and tracks the RTP of High risk, writes simulation.json. Usage: node gamdom/audits/plinko/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TABLES, bucketChances, enumerate, result } from "../../../provably-fair/plinko.mjs";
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

// Real HMAC drops on 16 rows, a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared test of
// the 17 buckets against the exact chances.
const started = Date.now();
const seen = new Array(17).fill(0);
// Reference setting for the convergence curve: the table that is simulated, High risk on 16 rows, the multiplier of every drop summed.
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
let paid = 0;
let next = 0;
const convergence = [];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const r = result(serverSeed, "fg-simulation", (n % 1000) + 1, { risk: "high", rows: 16 });
  seen[r.bucket] += 1;
  paid += r.multiplier;
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
const p = bucketChances(16);
let chi2 = 0;
for (let k = 0; k < 17; k++) chi2 += (seen[k] - rounds * p[k]) ** 2 / (rounds * p[k]);
const df = 16;
const pValueOk = chi2 < 39.25; // 0.1 % critical value of chi-squared with 16 degrees of freedom
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, rows: 16, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, criticalAt0_1Percent: 39.25, pass: pValueOk }, buckets: seen, convergence: { setting: "High risk, 16 rows", exactRtp: enumerate("high", 16).rtp, sigma: Math.sqrt(p.reduce((sum, x, k) => sum + x * TABLES.high[16][k] ** 2, 0) - enumerate("high", 16).rtp ** 2), sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: 17 }, (_, i) => String(i)), observed: seen, expected: p.map((x) => rounds * x) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} drops on 16 rows, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom ${pValueOk ? "PASS" : "FAIL"}`);
process.exit(pValueOk ? 0 : 1);
