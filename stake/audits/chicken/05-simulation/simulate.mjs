// Stake Chicken, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/chicken/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, POSITIONS, enumerate, inputsPerIndex, multiplier, result } from "../../../provably-fair/chicken.mjs";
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

// Simulation: real HMAC rounds on expert, which uses 10 draws, with a fresh random server seed every 1,000
// nonces. A round at another difficulty uses the first draws of the same round. Pass or fail is one chi-squared
// test: the index of every draw against its exact input counts. The 10 draws of a round use different floats, so
// their statistics add up. The share of rounds that survive some numbers of steps is reported, not tested.
const started = Date.now();
const draws = DIFFICULTIES.expert.deaths;
const seen = Array.from({ length: draws }, (_, j) => new Uint32Array(POSITIONS - j));
const reported = [
  { difficulty: "easy", steps: 1 },
  { difficulty: "medium", steps: 3 },
  { difficulty: "hard", steps: 5 },
  { difficulty: "expert", steps: 2 },
];
const survived = reported.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referenceSettings = { difficulty: "easy" };
const referenceSteps = 5;
const referencePays = multiplier(referenceSettings, referenceSteps);
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { difficulty: "expert" });
  round.draws.forEach((d, j) => (seen[j][d.index] += 1));
  reported.forEach((r, i) => {
    if (Math.min(...round.deathPositions.slice(0, DIFFICULTIES[r.difficulty].deaths)) > r.steps) survived[i] += 1;
  });
  if (round.deathPositions[0] > referenceSteps) referencePaid += referencePays;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
let df = 0;
seen.forEach((counts, j) => {
  const inputs = inputsPerIndex(POSITIONS - j);
  counts.forEach((count, index) => {
    const expected = (rounds * Number(inputs[index])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    observedCounts.push(count);
    expectedCounts.push(expected);
  });
  df += counts.length - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = referencePays * (1 - Number(inputsPerIndex(POSITIONS).slice(0, referenceSteps).reduce((a, b) => a + b, 0n)) / 2 ** 32);
const referenceSigma = Math.sqrt(referenceExactRtp * (referencePays - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify(
    { rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, settings: reported.map((r, i) => ({ ...r, survived: survived[i], rtp: (survived[i] / rounds) * multiplier(r, r.steps), statedChance: enumerate(r, r.steps).statedChance })), convergence: { setting: "Easy, cash out after 5 steps", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: observedCounts, expected: expectedCounts } },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
