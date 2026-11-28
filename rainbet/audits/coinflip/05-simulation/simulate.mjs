// Simulates 20 coins per round and tests the number of heads with chi-squared; writes simulation.json. Usage: node rainbet/audits/coinflip/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { result } from "../../../provably-fair/coinflip.mjs";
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
const rounds = Number(process.argv[2] ?? 1_000_000);
// C(n, k) as an exact integer.
const binom = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };

// Simulation: 20 coins per round from real HMAC streams, a fresh random server seed every 1,000 nonces. Pass or fail
// is one chi-squared test of the count of heads among 20 against the binomial distribution.
const started = Date.now();
const counts = new Float64Array(21);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paidRef = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const sides = result(serverSeed, "fg-simulation", n % 1000, 20);
  counts[sides.filter((s) => s === "heads").length] += 1;
  // Reference setting: classic mode on heads, the first coin, pays 1.96.
  if (sides[0] === "heads") paidRef += 1.96;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paidRef / (n + 1) });
}
let chi2 = 0, df = -1;
for (let h = 0; h <= 20; h++) {
  const expected = (rounds * Number(binom(20, h))) / 2 ** 20;
  if (expected < 5) continue;
  chi2 += (counts[h] - expected) ** 2 / expected;
  df += 1;
}
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, coinsPerRound: 20, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, convergence: { setting: "Classic, heads", exactRtp: 0.98, sigma: 1.96 * Math.sqrt(0.5 * 0.5), sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: 21 }, (_, h) => `${h} heads`), observed: [...counts], expected: Array.from({ length: 21 }, (_, h) => (rounds * Number(binom(20, h))) / 2 ** 20) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds of 20 coins, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
