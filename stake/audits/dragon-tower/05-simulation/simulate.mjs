// Stake Dragon Tower, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/dragon-tower/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, LEVELS, inputsPerIndex, multiplier, result } from "../../../provably-fair/dragon-tower.mjs";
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

// Simulation: real HMAC rounds on easy, the difficulty that uses the most floats, with a fresh random server seed
// every 1,000 nonces. Pass or fail is one chi-squared test: the index of each of the 27 draws against its exact
// input counts. The draws of a round use different floats, so their statistics add up. The share of rounds that
// pass the first level on the leftmost tile is reported, not tested.
const started = Date.now();
const { eggs, tiles } = DIFFICULTIES.easy;
const seen = Array.from({ length: LEVELS * eggs }, (_, k) => new Uint32Array(tiles - (k % eggs)));
let passedFirst = 0;
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referenceSettings = { difficulty: "easy" };
const referencePassed = 3;
const referencePays = multiplier(referenceSettings, referencePassed);
const leftmostLoses = (() => {
  let chance = 0;
  const walk = (pool, draw, probability) => {
    if (draw === eggs) {
      if (pool.includes(0)) chance += probability;
      return;
    }
    const counts = inputsPerIndex(tiles - draw);
    pool.forEach((tile, index) => walk(pool.filter((_, i) => i !== index), draw + 1, probability * (Number(counts[index]) / 2 ** 32)));
  };
  walk(Array.from({ length: tiles }, (_, i) => i), 0, 1);
  return chance;
})();
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { difficulty: "easy" });
  round.floats.forEach((float, k) => (seen[k][Math.floor(float * (tiles - (k % eggs)))] += 1));
  if (round.levels[0].includes(0)) passedFirst += 1;
  if (round.levels.slice(0, referencePassed).every((level) => level.includes(0))) referencePaid += referencePays;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
let df = 0;
seen.forEach((counts, k) => {
  const inputs = inputsPerIndex(tiles - (k % eggs));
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
const referenceExactRtp = referencePays * (1 - leftmostLoses) ** referencePassed;
const referenceSigma = Math.sqrt(referenceExactRtp * (referencePays - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, easyFirstLevelLeftmostTile: { passed: passedFirst, share: passedFirst / rounds, statedChance: 0.75 }, convergence: { setting: "Easy, leftmost tile on 3 levels", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: observedCounts, expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
