// Simulates real HMAC rolls, tests the 36 pairs of dice with one chi-squared test and tracks the RTP of Over 7, writes simulation.json. Usage: node gamdom/audits/pocket-dice/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate, faceCounts, multiplier, result, wins } from "../../../provably-fair/pocket-dice.mjs";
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

// The 36 pairs of dice against the exact 16-bit counts of the faces; a pair's chance is the product of its faces'.
const counts = faceCounts();
const started = Date.now();
const seen = new Array(36).fill(0);
// Reference setting for the convergence curve: Over 7, the multiplier of every winning roll summed.
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const reference = { direction: "over", target: 7 };
const referenceMultiplier = multiplier(reference);
let paid = 0;
let next = 0;
const convergence = [];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { dice } = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  seen[(dice[0] - 1) * 6 + dice[1] - 1] += 1;
  if (wins(dice[0] + dice[1], reference)) paid += referenceMultiplier;
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
const expectedCounts = [];
let chi2 = 0;
for (let i = 0; i < 36; i++) {
  const expected = (rounds * counts[Math.floor(i / 6)] * counts[i % 6]) / 65536 ** 2;
  expectedCounts.push(expected);
  chi2 += (seen[i] - expected) ** 2 / expected;
}
const pass = chi2 < 66.62; // 0.1 % critical value of chi-squared with 35 degrees of freedom
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 35, criticalAt0_1Percent: 66.62, pass }, pairs: seen, convergence: { setting: "Over 7", exactRtp: enumerate(reference).rtp, sigma: referenceMultiplier * Math.sqrt(enumerate(reference).chance * (1 - enumerate(reference).chance)), sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: 36 }, (_, i) => `${Math.floor(i / 6) + 1}-${(i % 6) + 1}`), observed: seen, expected: expectedCounts } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rolls, chi-squared ${chi2.toFixed(1)} on 35 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
