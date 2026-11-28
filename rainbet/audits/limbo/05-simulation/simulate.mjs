// Simulates real results and tests them in ten ranges with chi-squared; writes simulation.json. Usage: node rainbet/audits/limbo/05-simulation/simulate.mjs [rounds, default 10,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate, result } from "../../../provably-fair/limbo.mjs";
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

// Simulation: real HMAC rounds, a fresh random server seed every 1,000 nonces, one chi-squared test of the results
// in ten ranges against the exact chances.
const started = Date.now();
const EDGES = [1.01, 1.25, 1.5, 2, 3, 5, 10, 100, 1000];
const atLeast = EDGES.map((edge) => enumerate({ target: edge }).chance);
const chances = [1 - atLeast[0], ...EDGES.map((_, i) => atLeast[i] - (atLeast[i + 1] ?? 0))];
const seen = new Float64Array(EDGES.length + 1);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paidRef = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { shown } = result(serverSeed, "fg-simulation", n % 1000);
  let range = 0;
  while (range < EDGES.length && shown >= EDGES[range]) range += 1;
  seen[range] += 1;
  if (shown >= 2) paidRef += 2;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paidRef / (n + 1) });
}
let chi2 = 0;
seen.forEach((count, range) => { const expected = rounds * chances[range]; chi2 += (count - expected) ** 2 / expected; });
const df = EDGES.length;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, ranges: ["below 1.01", ...EDGES.map((edge, i) => `${edge} to ${EDGES[i + 1] ?? "and above"}`)], convergence: { setting: "Target 2.00x", exactRtp: enumerate({ target: 2 }).rtp, sigma: 2 * Math.sqrt(enumerate({ target: 2 }).chance * (1 - enumerate({ target: 2 }).chance)), sigmaSource: "exact", points: convergence }, counts: { outcomes: ["below 1.01", ...EDGES.map((edge, i) => `${edge} to ${EDGES[i + 1] ?? "and above"}`)], observed: [...seen], expected: chances.map((c) => rounds * c) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
