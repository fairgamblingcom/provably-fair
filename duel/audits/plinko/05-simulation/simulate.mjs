// Simulates Plinko drops on 16 rows with real HMAC draws and tests the buckets against their binomial chances (chi-squared). Run: node duel/audits/plinko/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bucketChance, result, rtp } from "../../../provably-fair/plinko.mjs";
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
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const rounds = Number(process.argv[2] ?? 1_000_000);
const TABLES = read("04-rtp-payouts/payout-tables.json").payout_tables;

// A fresh random server seed every 1,000 nonces, client seed "fg-simulation", 16 rows. The return of the medium-risk
// table is tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Array(17).fill(0);
const REF_TABLE = TABLES["16"].medium;
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { bucket } = result(serverSeed, "fg-simulation", n % 1000, 16);
  seen[bucket] += 1;
  paidOut += Number(REF_TABLE[bucket]);
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
let chi2 = 0;
const merged = [];
for (let k = 0; k <= 16; k++) merged.push([seen[k], rounds * bucketChance(16, k)]);
// The outer buckets have too few drops for the test; the three outermost on each side are merged.
const cells = [merged.slice(0, 3), ...merged.slice(3, 14).map((x) => [x]), merged.slice(14)].map((g) => g.reduce((a, [o, e]) => [a[0] + o, a[1] + e], [0, 0]));
for (const [o, e] of cells) chi2 += (o - e) ** 2 / e;
const df = cells.length - 1;
const pass = chi2 < 32.91; // 0.1 % critical value of chi-squared with 12 degrees of freedom
const sigma = Math.sqrt(REF_TABLE.reduce((s, m, k) => s + bucketChance(16, k) * Number(m) ** 2, 0) - rtp(REF_TABLE, 16) ** 2);
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, rows: 16, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, criticalAt0_1Percent: 32.91, pass }, buckets: seen, convergence: { setting: "16 rows, medium risk", exactRtp: rtp(REF_TABLE, 16), sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: ["0-2", ...Array.from({ length: 11 }, (_, i) => String(i + 3)), "14-16"], observed: cells.map(([o]) => o), expected: cells.map(([, e]) => e) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} drops on 16 rows, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
