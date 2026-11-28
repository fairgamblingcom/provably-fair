// Stake Moles, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/moles/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HOLES, inputsPerIndex, moleChanceByHole, multiplier, result, roundsWon } from "../../../provably-fair/moles.mjs";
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

// Simulation: real HMAC rounds with six moles, the setting that uses the most floats, and a fresh random server
// seed every 1,000 nonces. Pass or fail is one chi-squared test: the index of each of the first 18 draws (three
// rounds) against its exact input counts. The draws use different floats, so their statistics add up. The share of
// games that win the first round on the middle hole is reported, not tested.
const started = Date.now();
const TESTED_ROUNDS = 3;
const seen = Array.from({ length: TESTED_ROUNDS * 6 }, (_, k) => new Uint32Array(HOLES - (k % 6)));
let wonFirst = 0;
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referencePlan = { moles: 6, rounds: TESTED_ROUNDS };
const referencePays = multiplier(referencePlan);
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { moles: 6 });
  for (let r = 0; r < TESTED_ROUNDS; r++) {
    // The index of a draw is the position of its hole among the holes still in the pool.
    const pool = [...Array(HOLES).keys()];
    round.rounds[r].forEach((hole, j) => {
      const index = pool.indexOf(hole);
      seen[r * 6 + j][index] += 1;
      pool.splice(index, 1);
    });
  }
  if (round.rounds[0].includes(3)) wonFirst += 1;
  if (roundsWon(round.rounds, Array(TESTED_ROUNDS).fill(3)) === TESTED_ROUNDS) referencePaid += referencePays;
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
  const inputs = inputsPerIndex(HOLES - (k % 6));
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
const referenceExactRtp = referencePays * (() => { const { withMole, scale } = moleChanceByHole(6)[3]; return (Number((withMole * 10n ** 30n) / scale) / 1e30) ** TESTED_ROUNDS; })();
const referenceSigma = Math.sqrt(referenceExactRtp * (referencePays - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, sixMolesFirstRoundOnMiddleHole: { share: wonFirst / rounds, exact: 6 / 7 }, convergence: { setting: "Six moles, middle hole for 3 rounds", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: observedCounts, expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
