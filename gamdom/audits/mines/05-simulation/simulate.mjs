// Simulates real HMAC rounds with 3 mines, tests the first mine with one chi-squared test and tracks the RTP of 3 mines, 1 pick, writes simulation.json. Usage: node gamdom/audits/mines/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD, fairChance, firstMineCounts, multiplier, result } from "../../../provably-fair/mines.mjs";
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

// Real HMAC rounds with 3 mines, a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared test
// of the first mine's position against the exact 16-bit counts.
const counts = firstMineCounts();
const started = Date.now();
const seen = new Array(FIELD).fill(0);
// Reference setting for the convergence curve: 3 mines, 1 pick (tile 0), the payout of every round summed.
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const referencePayout = multiplier(3, 1);
let paid = 0;
let next = 0;
const convergence = [];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { mines } = result(serverSeed, "fg-simulation", (n % 1000) + 1, 3);
  seen[mines[0]] += 1;
  if (!mines.includes(0)) paid += referencePayout;
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
const expectedCounts = [];
let chi2 = 0;
for (let i = 0; i < FIELD; i++) {
  const expected = (rounds * counts[i]) / 65536;
  expectedCounts.push(expected);
  chi2 += (seen[i] - expected) ** 2 / expected;
}
const pass = chi2 < 51.18; // 0.1 % critical value of chi-squared with 24 degrees of freedom
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 24, criticalAt0_1Percent: 51.18, pass }, firstMine: seen, convergence: { setting: "3 mines, 1 pick", exactRtp: fairChance(3, 1) * multiplier(3, 1), sigma: multiplier(3, 1) * Math.sqrt(fairChance(3, 1) * (1 - fairChance(3, 1))), sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: FIELD }, (_, i) => String(i)), observed: seen, expected: expectedCounts } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on 24 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
