// Stake Snakes, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/snakes/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIRST_ROLL, LATER_ROLLS, ROLLS, SIDES, enumerate, inputsPerIndex, result } from "../../../provably-fair/snakes.mjs";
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
// test: the face of each of the ten dice against its exact input counts. The ten dice of a round use different
// floats, so their statistics add up. The return of three plans is reported, not tested.
const started = Date.now();
const seen = Array.from({ length: ROLLS * 2 }, () => new Uint32Array(SIDES));
const reported = [
  { difficulty: "easy", rolls: 1 },
  { difficulty: "easy", rolls: 5 },
  { difficulty: "medium", rolls: 2 },
];
const returned = reported.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { difficulty: "easy" });
  round.dice.forEach((face, position) => (seen[position][face - 1] += 1));
  reported.forEach((plan, i) => {
    let total = 1;
    for (let r = 0; r < plan.rolls && total > 0; r++) total *= (r === 0 ? FIRST_ROLL : LATER_ROLLS)[plan.difficulty][round.rolls[r].sum - 2];
    returned[i] += total;
    if (i === 0) referencePaid += total;
  });
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerIndex(SIDES);
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, face) => {
    const expected = (rounds * Number(inputs[face])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = ROLLS * 2 * (SIDES - 1);
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = enumerate(reported[0]).rtp;
const faceChances = inputsPerIndex(SIDES).map((n) => Number(n) / 2 ** 32);
let secondMoment = 0;
for (let a = 0; a < SIDES; a++) for (let b = 0; b < SIDES; b++) secondMoment += faceChances[a] * faceChances[b] * FIRST_ROLL[reported[0].difficulty][a + b] ** 2;
const referenceSigma = Math.sqrt(secondMoment - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify(
    { rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, plans: reported.map((plan, i) => ({ ...plan, rtp: returned[i] / rounds, exactRtp: enumerate(plan).rtp })), convergence: { setting: "Easy, cash out after 1 roll", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
