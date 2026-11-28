// Stake Drill, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/drill/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DRILLS, enumerate, inputsAtLeast, result } from "../../../provably-fair/drill.mjs";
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

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test: the multiplier of each of the three drills, sorted into nine ranges, against the exact chance of each range.
// The three drills of a round use different floats, so their statistics add up. The return per target is reported,
// not tested.
const started = Date.now();
const EDGES = [1.01, 1.25, 1.5, 2, 3, 5, 10, 100];
const atLeast = EDGES.map((edge) => Number(inputsAtLeast(edge)) / 2 ** 32);
const chances = [1 - atLeast[0], ...EDGES.map((_, i) => atLeast[i] - (atLeast[i + 1] ?? 0))];
const seen = Array.from({ length: DRILLS }, () => new Uint32Array(EDGES.length + 1));
const reported = [1.5, 2, 3.33, 10, 100];
const won = reported.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { multipliers } = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  multipliers.forEach((m, drill) => {
    let range = 0;
    while (range < EDGES.length && m >= EDGES[range]) range += 1;
    seen[drill][range] += 1;
  });
  reported.forEach((target, i) => {
    if (multipliers[n % DRILLS] >= target) won[i] += 1;
  });
  if (multipliers[n % DRILLS] >= 2) referencePaid += 2;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, range) => {
    const expected = rounds * chances[range];
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = DRILLS * EDGES.length;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = enumerate({ target: 2 }).rtp;
const referenceSigma = Math.sqrt(referenceExactRtp * (2 - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify(
    { rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, ranges: ["below 1.01", ...EDGES.map((edge, i) => `${edge} to ${EDGES[i + 1] ?? "2,000,000"}`)], targets: reported.map((target, i) => ({ target, wins: won[i], rtp: (won[i] / rounds) * target, exactRtp: enumerate({ target }).rtp })), convergence: { setting: "Target 2.00x", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: DRILLS }, (_, drill) => ["below 1.01", ...EDGES.map((edge, i) => `${edge} to ${EDGES[i + 1] ?? "2,000,000"}`)].map((range) => `drill ${drill + 1}: ${range}`)).flat(), observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
