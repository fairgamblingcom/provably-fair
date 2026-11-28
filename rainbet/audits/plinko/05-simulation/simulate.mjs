// Simulates real paths on 16 rows and tests the buckets with chi-squared; writes simulation.json. Usage: node rainbet/audits/plinko/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { plinkoBucket, plinkoPath } from "../../../provably-fair/plinko.mjs";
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
const { tables } = read("04-rtp-payouts/pay-tables.json");
const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const bucketChance = (rows, k) => C(rows, k) / 2 ** rows;

// Simulation on 16 rows: real paths, a fresh random server seed every 1,000 nonces, one chi-squared test of the
// buckets against the binomial chances. Running RTP of Low with 16 rows.
const started = Date.now();
const counts = new Float64Array(17);
const ref = tables.low[16];
const exactRef = ref.reduce((a, m, k) => a + m * bucketChance(16, k), 0);
const sigma = Math.sqrt(ref.reduce((a, m, k) => a + m * m * bucketChance(16, k), 0) - exactRef ** 2);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const k = plinkoBucket(plinkoPath(serverSeed, "fg-simulation", n % 1000, 16));
  counts[k] += 1;
  paid += ref[k];
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = Array.from({ length: 17 }, (_, k) => rounds * bucketChance(16, k));
let chi2 = 0, df = -1;
counts.forEach((c, k) => { if (expected[k] >= 5) { chi2 += (c - expected[k]) ** 2 / expected[k]; df += 1; } });
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, rows: 16, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Low risk, 16 rows", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: 17 }, (_, k) => `bucket ${k}`), observed: [...counts], expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
