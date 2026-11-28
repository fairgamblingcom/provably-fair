// Stake Flip, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/flip/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FLIPS, enumerate, multiplier, result } from "../../../provably-fair/flip.mjs";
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

// Simulation: real HMAC rounds with all 20 flips and a fresh random server seed every 1,000 nonces. Pass or fail
// is one chi-squared test: the pattern of the first ten flips and the pattern of the last ten, 1,024 patterns each,
// against their exact chances. The two halves use different floats, so their statistics add up. The return of a
// player who always picks tails is reported for some round lengths, not tested.
const started = Date.now();
const patterns = [new Uint32Array(1024), new Uint32Array(1024)];
const reported = [1, 2, 3, 5, 10];
const cashedOut = reported.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referencePicks = 3;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { flips } = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  const bits = flips.map((f) => (f === "tails" ? 1 : 0));
  patterns[0][parseInt(bits.slice(0, 10).join(""), 2)] += 1;
  patterns[1][parseInt(bits.slice(10).join(""), 2)] += 1;
  const tailsInARow = bits.indexOf(0) === -1 ? FLIPS : bits.indexOf(0);
  reported.forEach((picks, i) => {
    if (tailsInARow >= picks) cashedOut[i] += 1;
  });
  if (tailsInARow >= referencePicks) referencePaid += multiplier(referencePicks);
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const pTails = (2 ** 31 + 1) / 2 ** 32;
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
for (const counts of patterns) {
  counts.forEach((seen, pattern) => {
    const tails = pattern.toString(2).replaceAll("0", "").length;
    const expected = rounds * pTails ** tails * (1 - pTails) ** (10 - tails);
    chi2 += (seen - expected) ** 2 / expected;
    observedCounts.push(seen);
    expectedCounts.push(expected);
  });
}
const df = 2046;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = enumerate(referencePicks).maxRtp;
const referenceSigma = Math.sqrt(referenceExactRtp * (multiplier(referencePicks) - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify(
    { rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, alwaysTails: reported.map((picks, i) => ({ picks, cashedOut: cashedOut[i], rtp: (cashedOut[i] / rounds) * multiplier(picks), exactRtp: enumerate(picks).maxRtp })), convergence: { setting: "Always tails, cash out after 3 flips", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: observedCounts, expected: expectedCounts } },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
