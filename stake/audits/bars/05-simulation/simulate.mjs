// Stake Bars, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/bars/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BARS, DIFFICULTIES, TABLES, enumerate, indexOf, inputsPerMultiplier, result, totalMultiplier } from "../../../provably-fair/bars.mjs";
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

const here = fileURLToPath(new URL(".", import.meta.url));
const rounds = Number(process.argv[2] ?? 10_000_000);

// The exact chances of step 2, recomputed here.
const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));

// Simulation: real HMAC rounds on easy and a fresh random server seed every 1,000 nonces. Pass or fail is one
// chi-squared test: the multiplier of each of the 30 bars against the exact input counts. The bars of a round use
// different floats, so their statistics add up. The return of three ways to pick is reported, not tested.
const started = Date.now();
const table = TABLES.easy;
const seen = Array.from({ length: BARS }, () => new Uint32Array(table.length));
const plans = [[1], [7, 15, 22], [1, 2, 3, 4, 5]];
const returned = plans.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { difficulty: "easy" });
  round.floats.forEach((float, bar) => (seen[bar][indexOf(table, float)] += 1));
  plans.forEach((picks, i) => (returned[i] += totalMultiplier(round.multipliers, picks)));
  referencePaid += totalMultiplier(round.multipliers, [1]);
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerMultiplier(table);
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, index) => {
    const expected = (rounds * Number(inputs[index])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = BARS * (table.length - 1);
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exact[0].rtp;
const referenceSigma = Math.sqrt(exact[0].multipliers.reduce((s, m) => s + m.chance * (Math.round(m.multiplier * 100) / 100) ** 2, 0) - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, picks: plans.map((picks, i) => ({ difficulty: "easy", picks, rtp: returned[i] / rounds, exactRtp: exact[0].rtp })), convergence: { setting: "Easy, one bar picked", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
