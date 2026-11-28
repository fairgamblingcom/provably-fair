// Simulates real rolls and tests them in 100 ranges with chi-squared; writes simulation.json. Usage: node rainbet/audits/dice/05-simulation/simulate.mjs [rounds, default 10,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { result } from "../../../provably-fair/dice.mjs";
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

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test of the rolls in 100 ranges of 100 rolls each against the uniform 1 in 100.
const started = Date.now();
const counts = new Float64Array(100);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paidRef = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { value } = result(serverSeed, "fg-simulation", n % 1000);
  counts[Math.floor(value / 100)] += 1;
  // Reference setting: Roll Under 50.00 wins on the values 0 to 4,999 and pays 1.98.
  if (value < 5000) paidRef += 1.98;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paidRef / (n + 1) });
}
const expected = rounds / 100;
const chi2 = counts.reduce((a, c) => a + (c - expected) ** 2 / expected, 0);
const df = 99;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, ranges: "100 ranges of 100 rolls: 0.00 to 0.99, 1.00 to 1.99, and so on", convergence: { setting: "Roll Under 50.00", exactRtp: 0.99, sigma: 1.98 * Math.sqrt(0.5 * 0.5), sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: 100 }, (_, i) => `${i}.00 to ${i}.99`), observed: [...counts], expected: Array(100).fill(expected) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
