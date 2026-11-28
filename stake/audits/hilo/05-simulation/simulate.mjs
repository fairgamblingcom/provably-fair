// Stake Hilo, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/hilo/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RETURN, enumerate, guesses, inputsPerIndex, result } from "../../../provably-fair/hilo.mjs";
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
// test: the card of each of the first eight draws against its exact input counts, 52 cards each. The draws use
// different floats, so their statistics add up. The return of three ways to play is reported, not tested.
const started = Date.now();
const DRAWS = 8;
const seen = Array.from({ length: DRAWS }, () => new Uint32Array(52));
// Always from a 7 as start card, always the guess with the higher chance: one, three and five guesses in a row.
const plans = [
  { name: "one guess on the likelier side", count: 1 },
  { name: "three guesses on the likelier side", count: 3 },
  { name: "five guesses on the likelier side", count: 5 },
];
const returned = plans.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, DRAWS);
  round.indexes.forEach((index, draw) => (seen[draw][index] += 1));
  plans.forEach((plan, i) => {
    let current = 7;
    let multiplier = RETURN;
    for (let step = 0; step < plan.count && multiplier > 0; step++) {
      const options = guesses(current);
      const winning = options.higher.length >= options.lower.length ? options.higher : options.lower;
      multiplier = winning.includes(round.ranks[step]) ? (multiplier * 13) / winning.length : 0;
      current = round.ranks[step];
    }
    returned[i] += multiplier;
    if (i === 0) referencePaid += multiplier;
  });
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerIndex(52);
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, index) => {
    const expected = (rounds * Number(inputs[index])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = DRAWS * 51;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = enumerate({ rank: 7, guess: guesses(7).higher.length >= guesses(7).lower.length ? "higher" : "lower" }).rtp;
const referenceMultiplier = (RETURN * 13) / Math.max(guesses(7).higher.length, guesses(7).lower.length);
const referenceSigma = Math.sqrt(referenceExactRtp * (referenceMultiplier - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, startCard: "7", plans: plans.map((plan, i) => ({ plan: plan.name, rtp: returned[i] / rounds })), convergence: { setting: "Start card 7, one guess on the likelier side", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
